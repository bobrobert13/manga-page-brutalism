import type { AccountProfile } from '@/composables/services/account/account.types';
import type { CommentActor } from './comments.repository';

const FALLBACK_NAME = 'Lector';

/** Convierte el perfil de Clerk en el autor que se guarda con el comentario. */
export function actorFromProfile(profile: AccountProfile): CommentActor {
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
  const image = profile.imageUrl.trim();

  return {
    id: profile.id,
    name: fullName.length > 0 ? fullName : FALLBACK_NAME,
    avatarUrl: image.length > 0 ? image : null,
  };
}

/** Perfil mínimo cuando Clerk no responde: el comentario sigue siendo válido. */
export function fallbackProfile(userId: string): AccountProfile {
  return {
    id: userId,
    username: null,
    firstName: null,
    lastName: null,
    primaryEmail: null,
    imageUrl: '',
    createdAt: 0,
  };
}
