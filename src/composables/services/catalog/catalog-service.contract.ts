import type { Chapter, Genre, Manga } from '@/types/manga';
import type { SitemapEntry } from '@/types/seo';
import type { ServiceRequestOptions } from '@/composables/services/shared/service-request';
import type { ServiceResult } from '@/composables/services/shared/service-result';

export type { ServiceRequestOptions };

export interface CatalogService {
  getAll(options?: ServiceRequestOptions): Promise<ServiceResult<readonly Manga[]>>;
  getBySlug(slug: string, options?: ServiceRequestOptions): Promise<ServiceResult<Manga>>;
  getGenres(options?: ServiceRequestOptions): Promise<ServiceResult<readonly Genre[]>>;
  getChapters(
    slug: string,
    options?: ServiceRequestOptions
  ): Promise<ServiceResult<readonly Chapter[]>>;
  getChapterPageCount(
    slug: string,
    chapter: number,
    options?: ServiceRequestOptions
  ): Promise<ServiceResult<number>>;
  getFeatured(
    limit?: number,
    options?: ServiceRequestOptions
  ): Promise<ServiceResult<readonly Manga[]>>;
  getTrending(
    limit?: number,
    options?: ServiceRequestOptions
  ): Promise<ServiceResult<readonly Manga[]>>;
  getRelated(
    manga: Manga,
    limit?: number,
    options?: ServiceRequestOptions
  ): Promise<ServiceResult<readonly Manga[]>>;
  /** Every indexable catalog URL (home, catalog, titles, published chapters). */
  getSitemapEntries(
    options?: ServiceRequestOptions
  ): Promise<ServiceResult<readonly SitemapEntry[]>>;
}
