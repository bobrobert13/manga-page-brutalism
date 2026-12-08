/**
 * Validación del archivo de foto de perfil.
 *
 * Es un composable porque el formulario necesita estado reactivo (archivo
 * elegido, vista previa, error) y la misma validación debe correr en el cliente
 * antes de subir y en el servidor antes de reenviar a Clerk. La parte pura vive
 * en `account-avatar.ts` y se prueba sin DOM.
 */
import { computed, ref, shallowRef, type ComputedRef, type Ref, type ShallowRef } from 'vue';
import { ACCOUNT_CONFIG } from '@/config/index.config';
import { validateAvatarFile, type AvatarValidation } from '@/features/account/lib/account-avatar';

export interface UseAvatarUpload {
  /** Archivo aceptado y listo para subir; `null` mientras no haya uno válido. */
  file: ShallowRef<File | null>;
  /** Objeto URL de la vista previa; `null` si no hay imagen elegida. */
  previewUrl: Ref<string | null>;
  /** Mensaje de error del último intento, o `null` si el archivo es válido. */
  error: Ref<string | null>;
  /** `true` cuando hay un archivo válido esperando subirse. */
  hasFile: ComputedRef<boolean>;
  /** Valida y acepta (o rechaza) un archivo elegido por la persona. */
  select: (file: File | null | undefined) => AvatarValidation;
  /** Vuelve al estado inicial y libera la vista previa. */
  reset: () => void;
}

/** Libera la URL de objeto previa para no retener memoria. */
function release(url: string | null): void {
  if (url !== null) URL.revokeObjectURL(url);
}

export function useAvatarUpload(createObjectUrl?: (file: File) => string): UseAvatarUpload {
  // `shallowRef` a propósito: un `ref` profundo envuelve el `File` en un proxy
  // reactivo y `FormData.append` deja de reconocerlo como archivo.
  const file = shallowRef<File | null>(null);
  const previewUrl = ref<string | null>(null);
  const error = ref<string | null>(null);

  const toObjectUrl =
    createObjectUrl ??
    ((selected: File) => {
      // En SSR no existe `URL.createObjectURL`; el composable solo se usa en islas.
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return '';
      return URL.createObjectURL(selected);
    });

  function reset(): void {
    release(previewUrl.value);
    file.value = null;
    previewUrl.value = null;
    error.value = null;
  }

  function select(next: File | null | undefined): AvatarValidation {
    const validation = validateAvatarFile(next, ACCOUNT_CONFIG.avatar);
    release(previewUrl.value);
    previewUrl.value = null;

    if (!validation.ok) {
      file.value = null;
      error.value = validation.message;
      return validation;
    }

    file.value = validation.file;
    error.value = null;
    previewUrl.value = toObjectUrl(validation.file) || null;
    return validation;
  }

  return {
    file,
    previewUrl,
    error,
    hasFile: computed(() => file.value !== null),
    select,
    reset,
  };
}
