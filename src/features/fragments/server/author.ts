import type { AccountProfile } from '@/composables/services/account/account.types';
import { normalizeHandle } from '@/config/index.config';
import type { FragmentAuthor } from '@/types/fragments';

/**
 * Convierte el perfil de Clerk en el autor que se guarda con el fragmento.
 * Sin username válido no hay perfil público posible: devuelve null para que la
 * ruta explique qué falta en vez de inventar un handle.
 */
export function authorFromProfile(profile: AccountProfile): FragmentAuthor | null {
  const handle = normalizeHandle(profile.username);
  if (!handle) return null;

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
  const avatar = profile.imageUrl.trim();

  return {
    id: profile.id,
    handle,
    name: fullName.length > 0 ? fullName : handle,
    avatarUrl: avatar.length > 0 ? avatar : null,
  };
}
