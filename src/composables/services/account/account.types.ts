export interface AccountProfile {
  id: string;
  firstName: string | null;
  /** Solo lectura: viene de Clerk (por ejemplo de un login con Google). */
  lastName: string | null;
  username: string | null;
  primaryEmail: string | null;
  imageUrl: string;
  /**
   * `false` cuando Clerk está mostrando su avatar generado. Solo en ese caso
   * conviene caer a iniciales: una foto real (subida o copiada de Google) gana.
   */
  hasImage: boolean;
  createdAt: number;
}

/** Campos del perfil que la persona puede editar desde `/cuenta`. */
export type AccountField = 'firstName' | 'username';

/** Texto ya normalizado de cada campo editable; vacío significa "sin valor". */
export type AccountValues = Record<AccountField, string>;

export type AccountFieldErrors = Partial<Record<AccountField, string>>;

/**
 * Cambios parciales sobre el perfil. Solo viajan los campos con contenido: un
 * campo ausente conserva el valor que ya vive en Clerk.
 */
export type AccountProfileUpdate = Partial<Record<AccountField, string>>;

export type AccountUpdateStatus = 'saved' | 'unchanged' | 'invalid' | 'failed';

/**
 * Lo que devuelve el guardado. `values` vuelve siempre para repintar el
 * formulario con lo que la persona escribió, incluso cuando hubo un error.
 */
export interface AccountUpdateResult {
  status: AccountUpdateStatus;
  message: string;
  values: AccountValues;
  errors?: AccountFieldErrors;
}
