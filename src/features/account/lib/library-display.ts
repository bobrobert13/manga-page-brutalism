import { SITE } from '@/config/index.config';
import type { AccountProfile } from '@/composables/services/account/account.types';
import type { LibraryEntry, LibrarySummary } from '@/types/library';
import type { Stat } from '@/types/manga';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

function pad(value: number): string {
  return String(Math.max(0, value)).padStart(2, '0');
}

/** Porcentaje entero del capítulo abierto, o `null` si no hay progreso. */
export function progressPercent(entry: LibraryEntry): number | null {
  const progress = entry.progress;
  if (!progress || progress.total <= 0) return null;

  return Math.min(100, Math.max(0, Math.round((progress.page / progress.total) * 100)));
}

/** Etiqueta corta de avance: páginas cuando se conocen, capítulo si no. */
export function progressLabel(entry: LibraryEntry): string | null {
  if (entry.progress) return `Pág. ${entry.progress.page} / ${entry.progress.total}`;
  if (entry.lastChapter !== undefined) return `Cap. ${entry.lastChapter}`;
  return null;
}

/** Valor relativo corto para la tira de métricas ("2 h", "ayer", "3 sem"). */
export function relativeReadingValue(iso: string, now: number = Date.now()): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '—';

  const elapsed = Math.max(0, now - parsed);
  if (elapsed < HOUR_MS) return 'ahora';
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)} h`;
  if (elapsed < 2 * DAY_MS) return 'ayer';
  if (elapsed < WEEK_MS) return `${Math.floor(elapsed / DAY_MS)} d`;

  return `${Math.floor(elapsed / WEEK_MS)} sem`;
}

/** Fecha larga y estable para el bloque de perfil. */
export function formatMemberSince(createdAt: number, locale: string = SITE.locale): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

/**
 * Cuatro métricas honestas: solo lo que el resumen y el perfil pueden probar.
 * Nada de "plan" ni "completados" mientras el endpoint no los devuelva.
 */
export function buildLibraryStats(
  summary: LibrarySummary,
  profile: Pick<AccountProfile, 'createdAt'>,
  now: number = Date.now()
): readonly Stat[] {
  const latest = summary.reading[0];
  const memberSince = new Date(profile.createdAt);
  const memberMonth = Number.isNaN(memberSince.getTime())
    ? ''
    : new Intl.DateTimeFormat(SITE.locale, { month: 'long' }).format(memberSince);

  return [
    { label: 'En curso', value: pad(summary.reading.length), tone: 'paper' },
    { label: 'Guardados', value: pad(summary.saved.length), tone: 'yellow' },
    latest
      ? {
          label: 'Última lectura',
          value: relativeReadingValue(latest.updatedAt, now),
          tone: 'ink',
          hint: latest.manga.title,
        }
      : { label: 'Última lectura', value: '—', tone: 'ink' },
    {
      label: 'Miembro desde',
      value: Number.isNaN(memberSince.getTime()) ? '—' : String(memberSince.getFullYear()),
      tone: 'paper',
      hint: memberMonth,
    },
  ];
}
