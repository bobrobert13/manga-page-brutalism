import type { AccountProfile } from '@/composables/services/account/account.types';
import {
  emailLocalPart,
  suggestNameFromEmail,
} from '@/composables/services/account/account-profile';

/**
 * Nombre visible para saludar y firmar el perfil.
 *
 * Prefiere el nombre real de Clerk; si la cuenta es nueva, cae al derivado del
 * correo y por último al usuario.
 */
export function accountDisplayName(
  profile: Pick<AccountProfile, 'firstName' | 'username' | 'primaryEmail'>
): string {
  return (
    profile.firstName ||
    suggestNameFromEmail(profile.primaryEmail) ||
    profile.username ||
    'lector/a'
  );
}

/**
 * Iniciales para el avatar cuando no hay foto ("Guts Reader" → "GR").
 *
 * Solo usa datos reales; si no hay ninguno devuelve el par fijo para no mostrar
 * una letra suelta del saludo genérico.
 */
export function accountInitials(
  profile: Pick<AccountProfile, 'firstName' | 'lastName' | 'username' | 'primaryEmail'>,
  fallback = 'IK'
): string {
  const letters = [
    profile.firstName,
    profile.lastName,
    profile.username,
    emailLocalPart(profile.primaryEmail),
  ]
    .map((part) => part?.trim().charAt(0) ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return letters || fallback;
}
