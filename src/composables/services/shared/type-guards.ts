/** Guard canónico de objeto plano para validar respuestas en los mappers. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
