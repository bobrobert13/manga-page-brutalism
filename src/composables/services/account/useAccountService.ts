import { clerkClient } from '@clerk/astro/server';
import type { APIContext } from 'astro';
import { createServiceError } from '@/composables/services/shared/service-error';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import type { AccountProfile, AccountProfileUpdate } from './account.types';

interface AccountUserRecord {
  id: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  primaryEmailAddressId: string | null;
  emailAddresses: readonly { id: string; emailAddress: string }[];
  imageUrl: string;
  hasImage: boolean;
  createdAt: number;
}

type AccountUserLoader = (userId: string) => Promise<AccountUserRecord>;
type AccountUserUpdater = (
  userId: string,
  params: AccountProfileUpdate
) => Promise<AccountUserRecord>;
type AccountImageUpdater = (userId: string, file: File) => Promise<AccountUserRecord>;

export interface AccountServiceOptions {
  getUser?: AccountUserLoader;
  updateUser?: AccountUserUpdater;
  updateUserProfileImage?: AccountImageUpdater;
}

/**
 * Lo único que el servicio necesita del request: `clerkClient` lee las claves
 * desde `locals`. Así sirve tanto en una página SSR como en una Action, que solo
 * expone un subconjunto del `APIContext`.
 */
export type AccountServiceContext = Pick<APIContext, 'locals'>;

/** `clerkClient` declara `APIContext` completo pero solo consume `locals`. */
function clerkFor(context: AccountServiceContext) {
  return clerkClient(context as APIContext);
}

/** Códigos de Clerk que el formulario puede explicar en su propio campo. */
const USERNAME_TAKEN = 'form_identifier_exists';

function readClerkErrorCodes(error: unknown): string[] {
  const codes = (error as { errors?: { code?: unknown }[] } | null)?.errors;
  if (!Array.isArray(codes)) return [];

  return codes.map((entry) => (typeof entry?.code === 'string' ? entry.code : '')).filter(Boolean);
}

function toProfile(user: AccountUserRecord): AccountProfile {
  const primaryEmail =
    user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId)?.emailAddress ??
    user.emailAddresses[0]?.emailAddress ??
    null;

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    primaryEmail,
    imageUrl: user.imageUrl,
    hasImage: user.hasImage,
    createdAt: user.createdAt,
  };
}

export function useAccountService(
  context: AccountServiceContext,
  options: AccountServiceOptions = {}
) {
  const getUser: AccountUserLoader =
    options.getUser ?? ((userId) => clerkFor(context).users.getUser(userId));
  const updateUser: AccountUserUpdater =
    options.updateUser ?? ((userId, params) => clerkFor(context).users.updateUser(userId, params));
  const updateUserProfileImage: AccountImageUpdater =
    options.updateUserProfileImage ??
    ((userId, file) => clerkFor(context).users.updateUserProfileImage(userId, { file }));

  async function getProfile(userId: string): Promise<ServiceResult<AccountProfile>> {
    try {
      return success(toProfile(await getUser(userId)));
    } catch {
      return failure(
        createServiceError('unavailable', 'No pudimos cargar tu perfil.', {
          retryable: true,
        })
      );
    }
  }

  /**
   * Aplica los cambios que sobrevivieron a la validación local. Un usuario
   * puede no tener `username` habilitado en la instancia: Clerk lo rechaza y el
   * error se traduce a algo que la persona pueda corregir.
   */
  async function updateProfile(
    userId: string,
    update: AccountProfileUpdate
  ): Promise<ServiceResult<AccountProfile>> {
    try {
      return success(toProfile(await updateUser(userId, update)));
    } catch (error) {
      const codes = readClerkErrorCodes(error);

      if (codes.includes(USERNAME_TAKEN)) {
        return failure(
          createServiceError('validation', 'Ese nombre de usuario ya está en uso.', {
            status: 422,
          })
        );
      }

      if (update.username !== undefined && codes.length > 0) {
        return failure(
          createServiceError('validation', 'Clerk rechazó ese nombre de usuario.', {
            status: 422,
          })
        );
      }

      return failure(
        createServiceError('unavailable', 'No pudimos guardar los cambios.', {
          retryable: true,
        })
      );
    }
  }

  /**
   * Reemplaza la foto de perfil. Funciona igual con cualquier método de login:
   * Clerk guarda la imagen como recurso del usuario, no del proveedor.
   */
  async function updateAvatar(userId: string, file: File): Promise<ServiceResult<AccountProfile>> {
    try {
      return success(toProfile(await updateUserProfileImage(userId, file)));
    } catch {
      return failure(
        createServiceError('unavailable', 'No pudimos cambiar tu foto de perfil.', {
          retryable: true,
        })
      );
    }
  }

  return { getProfile, updateProfile, updateAvatar };
}
