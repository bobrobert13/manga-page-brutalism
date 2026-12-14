/**
 * Runtime server de comentarios: una sola conexión SQLite por proceso y el
 * publicador de Centrifugo configurado por entorno. Los tests de rutas lo
 * reemplazan; el runtime real se prueba con base en memoria.
 */
import { CENTRIFUGO_API_KEY, CENTRIFUGO_API_URL, COMMENTS_DB_PATH } from 'astro:env/server';
import type { DatabaseSync } from 'node:sqlite';
import { openCommentsDatabase } from './comments-db';
import { createCommentsRepository, type CommentsRepository } from './comments.repository';
import { createNotificationPublisher, type NotificationPublisher } from './notification-publisher';

export interface CommentsRuntime {
  db: DatabaseSync;
  repository: CommentsRepository;
  publisher: NotificationPublisher;
}

interface RuntimeGlobals {
  __inkpxlCommentsRuntime?: CommentsRuntime;
}

export function createCommentsRuntime(options: {
  dbPath: string;
  apiUrl: string;
  apiKey: string;
}): CommentsRuntime {
  const db = openCommentsDatabase(options.dbPath || ':memory:');
  return {
    db,
    repository: createCommentsRepository(db),
    publisher: createNotificationPublisher({
      apiUrl: options.apiUrl,
      apiKey: options.apiKey,
    }),
  };
}

export function getCommentsRuntime(): CommentsRuntime {
  const globals = globalThis as unknown as RuntimeGlobals;
  if (!globals.__inkpxlCommentsRuntime) {
    globals.__inkpxlCommentsRuntime = createCommentsRuntime({
      dbPath: COMMENTS_DB_PATH || 'data/comments.sqlite',
      apiUrl: CENTRIFUGO_API_URL || '',
      apiKey: CENTRIFUGO_API_KEY || '',
    });
  }
  return globals.__inkpxlCommentsRuntime;
}

/** Solo tests: descarta el singleton para aislar cada caso. */
export function resetCommentsRuntime(): void {
  const globals = globalThis as unknown as RuntimeGlobals;
  globals.__inkpxlCommentsRuntime?.db.close();
  delete globals.__inkpxlCommentsRuntime;
}
