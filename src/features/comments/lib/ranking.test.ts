import { describe, expect, it } from 'vitest';
import { applyRankingVote, rankingVoteCount } from './ranking';

describe('ranking helpers', () => {
  it('adds a new chapter and recalculates percentages', () => {
    const ranking = applyRankingVote([{ chapter: '1', count: 1, percentage: 100 }], '2', 1);
    expect(ranking).toEqual([
      { chapter: '1', count: 1, percentage: 50 },
      { chapter: '2', count: 1, percentage: 50 },
    ]);
  });

  it('increments, decrements, removes empty entries and ignores underflow', () => {
    const base = [
      { chapter: '1', count: 2, percentage: 67 },
      { chapter: '3', count: 1, percentage: 33 },
    ];
    expect(applyRankingVote(base, '1', 1)[0]).toEqual({ chapter: '1', count: 3, percentage: 75 });
    expect(applyRankingVote(base, '3', -1)).toEqual([{ chapter: '1', count: 2, percentage: 100 }]);
    expect(applyRankingVote(base, 'missing', -1)).toEqual(base);
    expect(applyRankingVote([], '1', -1)).toEqual([]);
  });

  it('counts total votes', () => {
    expect(rankingVoteCount([{ chapter: '1', count: 2, percentage: 100 }])).toBe(2);
    expect(rankingVoteCount([])).toBe(0);
  });
});
