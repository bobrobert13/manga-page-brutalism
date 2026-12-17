import type { AccountProfile } from './account.types';

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

export function isAccountProfile(value: unknown): value is AccountProfile {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    isNullableString(record.username) &&
    isNullableString(record.firstName) &&
    isNullableString(record.lastName) &&
    isNullableString(record.primaryEmail) &&
    typeof record.imageUrl === 'string' &&
    typeof record.createdAt === 'number'
  );
}

export function isAccountProfileResponse(value: unknown): value is { profile: AccountProfile } {
  if (typeof value !== 'object' || value === null) return false;
  return isAccountProfile((value as { profile?: unknown }).profile);
}
