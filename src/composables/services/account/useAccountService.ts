import { clerkClient } from '@clerk/astro/server';
import type { APIContext } from 'astro';
import {
  USERNAME_EMPTY_ERROR,
  USERNAME_FORMAT_ERROR,
  normalizeHandle,
} from '@/config/index.config';
import { createServiceError, type ServiceError } from '@/composables/services/shared/service-error';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';
import type { AccountProfile } from './account.types';

interface AccountUserRecord {
  id: string;
  username?: string | null;
  firstName: string | null;
  lastName: string | null;
  primaryEmailAddressId: string | null;
  emailAddresses: readonly { id: string; emailAddress: string }[];
  imageUrl: string;
  createdAt: number;
}

type AccountUserLoader = (userId: string) => Promise<AccountUserRecord>;
type AccountUserUpdater = (
  userId: string,
  params: { username: string }
) => Promise<AccountUserRecord>;

export interface AccountServiceOptions {
  getUser?: AccountUserLoader;
  updateUser?: AccountUserUpdater;
}

function mapProfile(user: AccountUserRecord): AccountProfile {
  const primaryEmail =
    user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId)?.emailAddress ??
    user.emailAddresses[0]?.emailAddress ??
    null;

  return {
    id: user.id,
    username: user.username ?? null,
    firstName: user.firstName,
    lastName: user.lastName,
    primaryEmail,
    imageUrl: user.imageUrl,
    createdAt: user.createdAt,
  };
}

function clerkErrorCodes(error: unknown): string[] {
  if (typeof error !== 'object' || error === null) return [];
  const record = error as { code?: unknown; errors?: unknown };
  const codes: string[] = [];
  if (typeof record.code === 'string') codes.push(record.code);
  if (Array.isArray(record.errors)) {
    for (const item of record.errors) {
      if (
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { code?: unknown }).code === 'string'
      ) {
        codes.push((item as { code: string }).code);
      }
    }
  }
  return codes;
}

function clerkErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : undefined;
}

function isUsernameTaken(codes: readonly string[]): boolean {
  return codes.some((code) => code.includes('identifier_exists') || code === 'username_exists');
}

function isUsernameInvalid(codes: readonly string[]): boolean {
  return codes.some(
    (code) =>
      (code.includes('username') && (code.includes('invalid') || code.includes('reserved'))) ||
      code === 'form_param_format_invalid' ||
      code === 'form_param_value_invalid'
  );
}

function mapUsernameFailure(error: unknown): ServiceError {
  const codes = clerkErrorCodes(error);
  const status = clerkErrorStatus(error);

  if (isUsernameTaken(codes)) {
    return createServiceError('username_taken', 'Ese nombre de usuario ya está en uso.', {
      status: 409,
    });
  }
  if (isUsernameInvalid(codes)) {
    return createServiceError('invalid_username', USERNAME_FORMAT_ERROR, { status: 400 });
  }
  if (status === 429) {
    return createServiceError('unavailable', 'Demasiados intentos. Probá de nuevo en un momento.', {
      status: 429,
      retryable: true,
    });
  }
  return createServiceError('unavailable', 'No pudimos guardar tu nombre de usuario.', {
    status,
    retryable: true,
  });
}

export function useAccountService(context: APIContext, options: AccountServiceOptions = {}) {
  const getUser: AccountUserLoader =
    options.getUser ?? ((userId) => clerkClient(context).users.getUser(userId));
  const updateUser: AccountUserUpdater =
    options.updateUser ??
    ((userId, params) => clerkClient(context).users.updateUser(userId, params));

  async function getProfile(userId: string): Promise<ServiceResult<AccountProfile>> {
    try {
      const user = await getUser(userId);
      return success(mapProfile(user));
    } catch {
      return failure(
        createServiceError('unavailable', 'No pudimos cargar tu perfil.', {
          retryable: true,
        })
      );
    }
  }

  async function setUsername(
    userId: string,
    rawUsername: unknown
  ): Promise<ServiceResult<AccountProfile>> {
    if (typeof rawUsername !== 'string' || rawUsername.trim().length === 0) {
      return failure(createServiceError('invalid_username', USERNAME_EMPTY_ERROR, { status: 400 }));
    }
    const username = normalizeHandle(rawUsername);
    if (!username) {
      return failure(
        createServiceError('invalid_username', USERNAME_FORMAT_ERROR, { status: 400 })
      );
    }
    try {
      const user = await updateUser(userId, { username });
      return success(mapProfile(user));
    } catch (error) {
      return failure(mapUsernameFailure(error));
    }
  }

  return { getProfile, setUsername };
}
