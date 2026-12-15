/**
 * SQLite de fragmentos con `node:sqlite` (nativo de Node 24/26). Sigue el
 * patrón de comentarios: el esquema se crea de forma idempotente al abrir.
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS fragments (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_avatar TEXT,
  manga_slug TEXT NOT NULL,
  manga_title TEXT NOT NULL,
  chapter_number INTEGER NOT NULL,
  chapter_title TEXT NOT NULL,
  cover_color TEXT NOT NULL,
  cover_pattern TEXT NOT NULL,
  acronym TEXT NOT NULL,
  page_count INTEGER NOT NULL,
  layout TEXT NOT NULL CHECK (layout IN ('vertical', 'horizontal')),
  thought TEXT,
  visibility TEXT NOT NULL CHECK (visibility IN ('public', 'private')),
  crops_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fragments_author ON fragments(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fragments_handle
  ON fragments(author_handle, visibility, created_at DESC);
`;

export function openFragmentsDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') {
    mkdirSync(dirname(resolve(path)), { recursive: true });
  }

  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  if (path !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec(SCHEMA);
  return db;
}
