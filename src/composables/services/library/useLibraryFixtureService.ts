import type { CatalogService } from '../catalog/catalog-service.contract';
import type { ServiceRequestOptions } from '../shared/service-request';
import type { ServiceResult } from '../shared/service-result';
import { success } from '../shared/service-result';
import { buildSyntheticLibrary } from './library.fixture';
import type { LibraryService } from './library-service.contract';
import type { LibraryEntry, LibrarySummary } from '@/types/library';

export interface LibraryFixtureServiceOptions {
  /** Identidad de la sesión; solo se usa para sembrar el ejemplo. */
  userId: string;
  catalog: CatalogService;
  /** Inyectable para tests y capturas deterministas. */
  now?: () => number;
}

/**
 * Reemplaza el capítulo de ejemplo por uno que exista de verdad en el
 * catálogo. Sin capítulo válido el título no se puede retomar, así que se cae
 * de la fila en lugar de ofrecer un enlace roto.
 */
async function resumeEntry(
  catalog: CatalogService,
  entry: LibraryEntry,
  request: ServiceRequestOptions
): Promise<LibraryEntry | null> {
  const chapters = await catalog.getChapters(entry.manga.slug, request);
  if (!chapters.ok) return null;

  const chapter = chapters.data[0];
  if (!chapter) return null;

  const lastChapter = Number.parseInt(chapter.number, 10);
  if (!Number.isInteger(lastChapter) || lastChapter < 1) return null;

  const pageCount = await catalog.getChapterPageCount(entry.manga.slug, lastChapter, request);
  if (!pageCount.ok || pageCount.data < 1) return null;

  const ratio = entry.progress ? entry.progress.page / entry.progress.total : 0;
  const page = Math.min(pageCount.data, Math.max(1, Math.round(ratio * pageCount.data)));

  return { ...entry, lastChapter, progress: { page, total: pageCount.data } };
}

/**
 * Adapter de ejemplo del contrato `LibraryService`.
 *
 * Reutiliza el catálogo configurado para que los títulos, las portadas, los
 * slugs y los capítulos coincidan con el sitio real. Cuando exista el endpoint,
 * este archivo se retira y el selector pasa a `useLibraryService`.
 */
export function useLibraryFixtureService(options: LibraryFixtureServiceOptions): LibraryService {
  async function getSummary(
    request: ServiceRequestOptions = {}
  ): Promise<ServiceResult<LibrarySummary>> {
    const catalog = await options.catalog.getAll(request);
    if (!catalog.ok) return catalog;

    const summary = buildSyntheticLibrary(
      options.userId,
      catalog.data,
      options.now?.() ?? Date.now()
    );
    const reading = await Promise.all(
      summary.reading.map((entry) => resumeEntry(options.catalog, entry, request))
    );

    return success({
      ...summary,
      reading: reading.filter((entry): entry is LibraryEntry => entry !== null),
    });
  }

  return { getSummary };
}
