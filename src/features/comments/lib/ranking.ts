import type { CommentRankingEntry } from '@/types/comments';

/**
 * Aplica un voto (±1) al ranking de capítulos favoritos sin reconsultar.
 * Recalcula porcentajes y mantiene el orden por conteo descendente.
 */
export function applyRankingVote(
  ranking: readonly CommentRankingEntry[],
  chapter: string,
  delta: 1 | -1
): CommentRankingEntry[] {
  const counts = new Map(ranking.map((entry) => [entry.chapter, entry.count]));
  const current = counts.get(chapter) ?? 0;
  const nextCount = Math.max(0, current + delta);
  if (nextCount === 0) counts.delete(chapter);
  else counts.set(chapter, nextCount);

  const total = Array.from(counts.values()).reduce((sum, count) => sum + count, 0);
  if (total === 0) return [];

  return Array.from(counts.entries())
    .map(([entryChapter, count]) => ({
      chapter: entryChapter,
      count,
      percentage: Math.round((count / total) * 100),
    }))
    .sort(
      (a, b) =>
        b.count - a.count || a.chapter.localeCompare(b.chapter, undefined, { numeric: true })
    );
}

/** Cantidad total de votos emitidos en el ranking. */
export function rankingVoteCount(ranking: readonly CommentRankingEntry[]): number {
  return ranking.reduce((sum, entry) => sum + entry.count, 0);
}
