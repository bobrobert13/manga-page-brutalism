import { http, HttpResponse } from 'msw';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import { LIBRARY_ENDPOINTS } from '@/composables/services/library/library.endpoints';
import { buildSyntheticLibrary } from '@/composables/services/library/library.fixture';

export const LIBRARY_API_URL = 'https://library.test';

/** Fecha fija: el contrato no debe depender del reloj de la máquina. */
export const LIBRARY_FIXED_NOW = Date.UTC(2026, 11, 7, 12);

export const libraryHandlers = [
  http.get(`${LIBRARY_API_URL}${LIBRARY_ENDPOINTS.summary}`, ({ request }) => {
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return new HttpResponse(null, { status: 401 });
    }

    return HttpResponse.json(
      buildSyntheticLibrary(authorization.slice('Bearer '.length), MANGAS, LIBRARY_FIXED_NOW)
    );
  }),
];
