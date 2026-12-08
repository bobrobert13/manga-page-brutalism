/**
 * Opciones comunes de una operación de servicio.
 *
 * Vive en `shared` para que cada contrato dependa de la infraestructura y no
 * de otro servicio.
 */
export interface ServiceRequestOptions {
  signal?: AbortSignal;
}
