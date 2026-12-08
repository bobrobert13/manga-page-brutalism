/**
 * Contrato HTTP de la biblioteca personal.
 *
 * `GET /library` responde el resumen de la sesión actual:
 *
 * ```json
 * {
 *   "reading": [{ "manga": { … }, "shelf": "En curso", "lastChapter": 374,
 *                 "progress": { "page": 11, "total": 18 },
 *                 "updatedAt": "2026-12-07T10:00:00.000Z" }],
 *   "saved":   [{ "manga": { … }, "shelf": "Guardados",
 *                 "updatedAt": "2026-12-01T10:00:00.000Z" }],
 *   "source":  "api"
 * }
 * ```
 *
 * La identidad sale del token de Clerk, nunca de un query param.
 */
export const LIBRARY_ENDPOINTS = {
  summary: '/library',
} as const;
