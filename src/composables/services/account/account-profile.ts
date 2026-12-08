import { ACCOUNT_CONFIG } from '@/config/index.config';
import type {
  AccountField,
  AccountFieldErrors,
  AccountProfile,
  AccountProfileUpdate,
  AccountValues,
} from './account.types';

const USERNAME_PATTERN = /^[A-Za-z0-9_-]+$/;

/** Texto de un campo del perfil, sin espacios sobrantes ni `null`s. */
export function toAccountValue(value: string | null | undefined): string {
  return (value ?? '').trim();
}

/** Los valores actuales del perfil, listos para rellenar los inputs. */
export function profileValues(profile: Pick<AccountProfile, AccountField>): AccountValues {
  return {
    firstName: toAccountValue(profile.firstName),
    username: toAccountValue(profile.username),
  };
}

/**
 * Parte local de un email (`guts.slayer@mail.com` → `guts.slayer`).
 * Devuelve `''` cuando no hay nada usable.
 */
export function emailLocalPart(email: string | null | undefined): string {
  const value = toAccountValue(email);
  const at = value.indexOf('@');

  return at > 0 ? value.slice(0, at) : '';
}

/**
 * Sugerencia de nombre a partir del email: la parte local, capitalizada y con
 * los separadores habituales convertidos en espacios (`guts.slayer` → `Guts Slayer`).
 */
export function suggestNameFromEmail(email: string | null | undefined): string {
  const local = emailLocalPart(email);
  if (local === '') return '';

  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
    .slice(0, ACCOUNT_CONFIG.limits.name);
}

/**
 * Sugerencia de nombre de usuario a partir del email. Quita lo que la regla de
 * Clerk no acepta y recorta al máximo permitido; si queda demasiado corto
 * devuelve `''` para no ofrecer algo que va a fallar.
 */
export function suggestUsernameFromEmail(email: string | null | undefined): string {
  const local = emailLocalPart(email).replace(/[^A-Za-z0-9_-]/g, '');

  if (local.length < ACCOUNT_CONFIG.limits.username.min) return '';

  return local.slice(0, ACCOUNT_CONFIG.limits.username.max);
}

/**
 * Valores iniciales del formulario. Cuando Clerk todavía no tiene nombre ni
 * usuario (cuentas creadas por email o por Google), se derivan del correo para
 * que la persona no vea campos vacíos.
 */
export function defaultProfileValues(
  profile: Pick<AccountProfile, 'firstName' | 'username' | 'primaryEmail'>
): AccountValues {
  return {
    firstName: toAccountValue(profile.firstName) || suggestNameFromEmail(profile.primaryEmail),
    username: toAccountValue(profile.username) || suggestUsernameFromEmail(profile.primaryEmail),
  };
}

/**
 * Diferencia entre lo enviado y lo guardado. Los campos vacíos e idénticos
 * desaparecen: nunca se manda a Clerk lo que ya está igual.
 */
export function buildProfileUpdate(
  next: AccountValues,
  current: AccountValues
): AccountProfileUpdate {
  const update: AccountProfileUpdate = {};

  for (const field of Object.keys(next) as AccountField[]) {
    const value = toAccountValue(next[field]);
    if (value !== '' && value !== current[field]) update[field] = value;
  }

  return update;
}

/** Errores por campo de los valores enviados; `{}` cuando todo es válido. */
export function validateProfileUpdate(update: AccountProfileUpdate): AccountFieldErrors {
  const errors: AccountFieldErrors = {};
  const { limits } = ACCOUNT_CONFIG;

  if (update.firstName !== undefined && update.firstName.length > limits.name) {
    errors.firstName = `Máximo ${limits.name} caracteres.`;
  }

  if (update.username !== undefined) {
    const username = update.username;
    if (username.length < limits.username.min || username.length > limits.username.max) {
      errors.username = `Entre ${limits.username.min} y ${limits.username.max} caracteres.`;
    } else if (!USERNAME_PATTERN.test(username)) {
      errors.username = 'Solo letras, números, guion y guion bajo.';
    }
  }

  return errors;
}
