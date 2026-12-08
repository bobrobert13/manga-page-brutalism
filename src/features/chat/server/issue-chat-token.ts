/**
 * Emisión del token de conexión a Centrifugo.
 *
 * Vive en `server/` porque usa `jose` y el perfil de Clerk: es inyectable para
 * poder probarse en Node sin levantar `astro dev`, y el secreto nunca sale de
 * acá (se firma, no se devuelve).
 */
import { SignJWT } from 'jose';
import { CHAT_CONFIG } from '@/config/index.config';
import type { AccountProfile } from '@/composables/services/account/account.types';
import { createServiceError } from '@/composables/services/shared/service-error';
import { failure, success, type ServiceResult } from '@/composables/services/shared/service-result';

/** Nombre visible cuando el perfil no trae nombre ni apellido. */
const FALLBACK_NAME = 'Lector';

export interface ChatTokenClaims {
  sub: string;
  info: { name: string; avatar?: string };
  exp: number;
}

export interface IssueChatTokenOptions {
  profile: AccountProfile;
  secret: string;
  /** Segundos Unix; inyectable para que las pruebas sean deterministas. */
  now: number;
}

export interface IssuedChatToken {
  token: string;
  /** Segundos Unix en que expira; el SDK lo usa para refrescar. */
  expiresAt: number;
}

function displayName(profile: AccountProfile): string {
  const full = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
  return full.length > 0 ? full : FALLBACK_NAME;
}

/**
 * Claims del token. `info` viaja al servidor y de ahí a la presencia y al
 * `info` de cada publicación, así que el autor del mensaje es el que consta en
 * el JWT y no lo que el cliente diga en el payload.
 */
export function buildChatClaims(profile: AccountProfile, now: number): ChatTokenClaims {
  const name = displayName(profile);
  const avatar = profile.imageUrl.length > 0 ? profile.imageUrl : undefined;

  return {
    sub: profile.id,
    info: avatar ? { name, avatar } : { name },
    exp: now + CHAT_CONFIG.tokenTtlMinutes * 60,
  };
}

/**
 * Firma el token de conexión. Un secreto vacío es un error de configuración,
 * no una razón para firmar con una cadena vacía: se falla y no se filtra nada.
 */
export async function issueConnectionToken(
  options: IssueChatTokenOptions
): Promise<ServiceResult<IssuedChatToken>> {
  const secret = options.secret.trim();
  if (secret.length === 0) {
    return failure(
      createServiceError('unavailable', 'El chat no está configurado en este servidor.')
    );
  }

  const claims = buildChatClaims(options.profile, options.now);

  try {
    const token = await new SignJWT({ info: claims.info })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.sub)
      .setExpirationTime(claims.exp)
      .sign(new TextEncoder().encode(secret));

    return success({ token, expiresAt: claims.exp });
  } catch {
    return failure(
      createServiceError('unavailable', 'No pudimos firmar la sesión del chat.', {
        retryable: true,
      })
    );
  }
}
