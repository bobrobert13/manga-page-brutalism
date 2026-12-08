import { ACCOUNT_CONFIG } from '@/config/index.config';

export interface AvatarConstraints {
  acceptedTypes: readonly string[];
  maxBytes: number;
}

export type AvatarValidation = { ok: true; file: File } | { ok: false; message: string };

/** Peso legible para mensajes ("3,2 MB"). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';

  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1).replace('.', ',')} MB`;

  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Tipos aceptados, listos para el atributo `accept` del input. */
export function avatarAcceptAttribute(
  constraints: AvatarConstraints = ACCOUNT_CONFIG.avatar
): string {
  return constraints.acceptedTypes.join(',');
}

/**
 * Valida un archivo antes de subirlo. Devuelve un mensaje pensado para la
 * persona, no un código: el mismo texto se muestra junto al input.
 */
export function validateAvatarFile(
  file: File | null | undefined,
  constraints: AvatarConstraints = ACCOUNT_CONFIG.avatar
): AvatarValidation {
  if (!file) {
    return { ok: false, message: 'Elegí una imagen para tu foto.' };
  }

  if (!constraints.acceptedTypes.includes(file.type)) {
    return { ok: false, message: 'Usá una imagen PNG, JPG o WebP.' };
  }

  if (file.size <= 0) {
    return { ok: false, message: 'La imagen está vacía.' };
  }

  if (file.size > constraints.maxBytes) {
    return {
      ok: false,
      message: `La imagen pesa ${formatBytes(file.size)} y el máximo es ${formatBytes(constraints.maxBytes)}.`,
    };
  }

  return { ok: true, file };
}
