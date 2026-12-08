/**
 * Edición del perfil desde `/cuenta`. Los límites replican las reglas por
 * defecto de Clerk para `username`: así el error llega al campo antes de que el
 * backend lo rechace.
 */
export const ACCOUNT_CONFIG = {
  limits: {
    name: 50,
    username: {
      min: 4,
      max: 64,
    },
  },
  /** Foto de perfil: los tipos que muestra el navegador y el peso aceptado. */
  avatar: {
    acceptedTypes: ['image/png', 'image/jpeg', 'image/webp'],
    maxBytes: 4 * 1024 * 1024,
  },
} as const;
