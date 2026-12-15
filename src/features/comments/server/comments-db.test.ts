import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openCommentsDatabase } from './comments-db';

let tempDir = '';

afterEach(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = '';
});

describe('openCommentsDatabase', () => {
  it('creates parent directories, enables WAL and initializes the schema', () => {
    tempDir = mkdtempSync(join(tmpdir(), 'inkpxl-comments-'));
    const dbPath = join(tempDir, 'nested', 'comments.sqlite');

    const db = openCommentsDatabase(dbPath);
    const journal = db.prepare('PRAGMA journal_mode').get() as { journal_mode: string };
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[];

    expect(journal.journal_mode).toBe('wal');
    expect(tables.map((table) => table.name)).toEqual(
      expect.arrayContaining(['comments', 'notifications', 'reactions'])
    );
    db.close();

    const reopened = openCommentsDatabase(dbPath);
    expect(reopened.prepare('SELECT COUNT(*) AS count FROM comments').get()).toEqual({ count: 0 });
    reopened.close();
  });
});
