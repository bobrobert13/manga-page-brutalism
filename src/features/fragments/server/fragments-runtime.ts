/**
 * Runtime server de fragmentos: una conexión SQLite por proceso sobre el
 * volumen compartido con comentarios. Los tests reemplazan el singleton.
 */
import { FRAGMENTS_DB_PATH } from 'astro:env/server';
import type { DatabaseSync } from 'node:sqlite';
import { openFragmentsDatabase } from './fragments-db';
import { createFragmentsRepository, type FragmentsRepository } from './fragments.repository';

export interface FragmentsRuntime {
  db: DatabaseSync;
  repository: FragmentsRepository;
}

interface RuntimeGlobals {
  __inkpxlFragmentsRuntime?: FragmentsRuntime;
}

export function createFragmentsRuntime(options: { dbPath: string }): FragmentsRuntime {
  const db = openFragmentsDatabase(options.dbPath || ':memory:');
  return {
    db,
    repository: createFragmentsRepository(db),
  };
}

export function getFragmentsRuntime(): FragmentsRuntime {
  const globals = globalThis as unknown as RuntimeGlobals;
  if (!globals.__inkpxlFragmentsRuntime) {
    globals.__inkpxlFragmentsRuntime = createFragmentsRuntime({
      dbPath: FRAGMENTS_DB_PATH || 'data/fragments.sqlite',
    });
  }
  return globals.__inkpxlFragmentsRuntime;
}

/** Solo tests: descarta el singleton para aislar cada caso. */
export function resetFragmentsRuntime(): void {
  const globals = globalThis as unknown as RuntimeGlobals;
  globals.__inkpxlFragmentsRuntime?.db.close();
  delete globals.__inkpxlFragmentsRuntime;
}
