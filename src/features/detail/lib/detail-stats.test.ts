import { describe, expect, it } from 'vitest';
import type { Chapter, Manga } from '@/types/manga';
import { buildDetailStats } from './detail-stats';

const MANGA: Manga = {
  slug: 'berserk',
  title: 'BERSERK',
  acronym: 'BS',
  author: 'Kentaro Miura',
  type: 'Manga',
  status: 'En curso',
  genres: ['Seinen'],
  coverColor: '#1A0A0A',
  coverPattern: 'cross',
  volumeCount: 'Vol. 41+',
  rating: '9.6',
  format: 'manga',
  synopsis: 'Sinopsis.',
};

const CHAPTERS: readonly Chapter[] = [
  { number: '374', title: 'El fin de un viaje', publishedAt: 'hace 3 días' },
  { number: '373', title: 'El horizonte sangriento', publishedAt: 'hace 2 semanas' },
];

describe('buildDetailStats', () => {
  it('derives chapter count and rating from the actual title', () => {
    const stats = buildDetailStats(MANGA, CHAPTERS);
    const byLabel = Object.fromEntries(stats.map((stat) => [stat.label, stat.value]));

    expect(byLabel.Capítulos).toBe('2');
    expect(byLabel.Volúmenes).toBe('Vol. 41+');
    expect(byLabel.Calificación).toBe('★ 9.6');
  });

  it('does not repeat Berserk-specific numbers for another title', () => {
    const other: Manga = {
      ...MANGA,
      slug: 'watchmen',
      title: 'WATCHMEN',
      volumeCount: 'Completo',
      rating: '9.4',
    };
    const stats = buildDetailStats(other, [{ number: '1', title: 'Uno', publishedAt: 'ayer' }]);
    const values = stats.map((stat) => stat.value);

    expect(values).not.toContain('374+');
    expect(values).toContain('1');
    expect(values).toContain('Completo');
  });

  it('leaves the reader count empty instead of inventing one', () => {
    const stats = buildDetailStats(MANGA, CHAPTERS);
    const readers = stats.find((stat) => stat.label === 'Lectores');

    expect(readers?.value).toBe('—');
    expect(readers?.hint).toMatch(/cuenta/i);
  });
});
