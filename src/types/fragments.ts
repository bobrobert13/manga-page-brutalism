import type { FragmentLayout, FragmentVisibility } from '@/config/index.config';
import type { PatternKey } from '@/types/manga';

/** Recorte normalizado (0..1) sobre una página de 300×400. */
export interface FragmentCrop {
  /** Número de página 1-based dentro del capítulo. */
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FragmentAuthor {
  id: string;
  handle: string;
  name: string;
  avatarUrl: string | null;
}

/** Metadatos canónicos del capítulo, tomados del catálogo al guardar. */
export interface FragmentSource {
  mangaSlug: string;
  mangaTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  coverColor: string;
  coverPattern: PatternKey;
  acronym: string;
  pageCount: number;
}

export interface Fragment {
  id: string;
  author: FragmentAuthor;
  source: FragmentSource;
  layout: FragmentLayout;
  thought: string | null;
  visibility: FragmentVisibility;
  crops: FragmentCrop[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfile {
  author: Pick<FragmentAuthor, 'handle' | 'name' | 'avatarUrl'>;
  fragments: Fragment[];
}

/** Borrador que envía el visor al crear un fragmento. */
export interface FragmentDraft {
  mangaSlug: string;
  chapterNumber: number;
  layout: FragmentLayout;
  thought?: string | null;
  visibility?: FragmentVisibility;
  crops: FragmentCrop[];
}

export interface FragmentUpdate {
  thought?: string | null;
  visibility?: FragmentVisibility;
}
