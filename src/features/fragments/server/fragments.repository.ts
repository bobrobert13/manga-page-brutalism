/**
 * Repositorio de fragmentos sobre SQLite. No conoce HTTP ni Clerk: devuelve
 * tipos de dominio y guarda un snapshot canónico del autor y del capítulo.
 */
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FragmentLayout, FragmentVisibility } from '@/config/index.config';
import type {
  Fragment,
  FragmentAuthor,
  FragmentCrop,
  FragmentSource,
  PublicProfile,
} from '@/types/fragments';

interface FragmentRow {
  id: string;
  author_id: string;
  author_handle: string;
  author_name: string;
  author_avatar: string | null;
  manga_slug: string;
  manga_title: string;
  chapter_number: number;
  chapter_title: string;
  cover_color: string;
  cover_pattern: string;
  acronym: string;
  page_count: number;
  layout: FragmentLayout;
  thought: string | null;
  visibility: FragmentVisibility;
  crops_json: string;
  created_at: number;
  updated_at: number;
}

interface AuthorRow {
  author_handle: string;
  author_name: string;
  author_avatar: string | null;
}

export interface CreateFragmentInput {
  actor: FragmentAuthor;
  source: FragmentSource;
  layout: FragmentLayout;
  thought: string | null;
  visibility: FragmentVisibility;
  crops: FragmentCrop[];
  now: number;
}

export interface UpdateFragmentInput {
  id: string;
  authorId: string;
  thought?: string | null;
  visibility?: FragmentVisibility;
  now: number;
}

function parseCrops(raw: string): FragmentCrop[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FragmentCrop[]) : [];
  } catch {
    return [];
  }
}

function toFragment(row: FragmentRow): Fragment {
  return {
    id: row.id,
    author: {
      id: row.author_id,
      handle: row.author_handle,
      name: row.author_name,
      avatarUrl: row.author_avatar,
    },
    source: {
      mangaSlug: row.manga_slug,
      mangaTitle: row.manga_title,
      chapterNumber: row.chapter_number,
      chapterTitle: row.chapter_title,
      coverColor: row.cover_color,
      coverPattern: row.cover_pattern as FragmentSource['coverPattern'],
      acronym: row.acronym,
      pageCount: row.page_count,
    },
    layout: row.layout,
    thought: row.thought,
    visibility: row.visibility,
    crops: parseCrops(row.crops_json),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export interface FragmentsRepository {
  createFragment: (input: CreateFragmentInput) => Fragment;
  listByAuthor: (authorId: string) => Fragment[];
  getProfile: (handle: string) => PublicProfile | null;
  getPublicFragment: (id: string) => Fragment | null;
  updateFragment: (input: UpdateFragmentInput) => Fragment | null;
  deleteFragment: (input: { id: string; authorId: string }) => boolean;
}

export function createFragmentsRepository(db: DatabaseSync): FragmentsRepository {
  const insert = db.prepare(`
    INSERT INTO fragments (
      id, author_id, author_handle, author_name, author_avatar,
      manga_slug, manga_title, chapter_number, chapter_title,
      cover_color, cover_pattern, acronym, page_count,
      layout, thought, visibility, crops_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const selectById = db.prepare('SELECT * FROM fragments WHERE id = ?');
  const selectPublicById = db.prepare(
    "SELECT * FROM fragments WHERE id = ? AND visibility = 'public'"
  );
  const selectByAuthor = db.prepare(
    'SELECT * FROM fragments WHERE author_id = ? ORDER BY created_at DESC, rowid DESC'
  );
  const selectAuthor = db.prepare(`
    SELECT author_handle, author_name, author_avatar
    FROM fragments
    WHERE author_handle = ?
    ORDER BY created_at DESC, rowid DESC
    LIMIT 1
  `);
  const selectPublicByHandle = db.prepare(`
    SELECT * FROM fragments
    WHERE author_handle = ? AND visibility = 'public'
    ORDER BY created_at DESC, rowid DESC
  `);
  const deleteOwned = db.prepare('DELETE FROM fragments WHERE id = ? AND author_id = ?');

  function createFragment(input: CreateFragmentInput): Fragment {
    const id = randomUUID();
    const { actor, source } = input;
    insert.run(
      id,
      actor.id,
      actor.handle,
      actor.name,
      actor.avatarUrl,
      source.mangaSlug,
      source.mangaTitle,
      source.chapterNumber,
      source.chapterTitle,
      source.coverColor,
      source.coverPattern,
      source.acronym,
      source.pageCount,
      input.layout,
      input.thought,
      input.visibility,
      JSON.stringify(input.crops),
      input.now,
      input.now
    );
    return toFragment(selectById.get(id) as unknown as FragmentRow);
  }

  function listByAuthor(authorId: string): Fragment[] {
    return (selectByAuthor.all(authorId) as unknown as FragmentRow[]).map(toFragment);
  }

  function getProfile(handle: string): PublicProfile | null {
    const author = selectAuthor.get(handle) as unknown as AuthorRow | undefined;
    if (!author) return null;
    const fragments = (selectPublicByHandle.all(handle) as unknown as FragmentRow[]).map(
      toFragment
    );
    return {
      author: {
        handle: author.author_handle,
        name: author.author_name,
        avatarUrl: author.author_avatar,
      },
      fragments,
    };
  }

  function getPublicFragment(id: string): Fragment | null {
    const row = selectPublicById.get(id) as unknown as FragmentRow | undefined;
    return row ? toFragment(row) : null;
  }

  function updateFragment(input: UpdateFragmentInput): Fragment | null {
    const existing = selectById.get(input.id) as unknown as FragmentRow | undefined;
    if (!existing || existing.author_id !== input.authorId) return null;

    const thought = input.thought === undefined ? existing.thought : input.thought;
    const visibility = input.visibility ?? existing.visibility;
    db.prepare(
      'UPDATE fragments SET thought = ?, visibility = ?, updated_at = ? WHERE id = ? AND author_id = ?'
    ).run(thought, visibility, input.now, input.id, input.authorId);

    return toFragment(selectById.get(input.id) as unknown as FragmentRow);
  }

  function deleteFragment(input: { id: string; authorId: string }): boolean {
    const result = deleteOwned.run(input.id, input.authorId);
    return Number(result.changes) > 0;
  }

  return {
    createFragment,
    listByAuthor,
    getProfile,
    getPublicFragment,
    updateFragment,
    deleteFragment,
  };
}
