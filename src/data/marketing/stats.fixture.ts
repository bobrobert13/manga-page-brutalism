import type { Stat } from '@/types/manga';

/**
 * Landing statistics. These are editorial claims, not live metrics; the detail
 * page builds its own stats from the title (`features/detail/lib/detail-stats`).
 */
export const HERO_STATS = [
  { label: 'Títulos en biblioteca', value: '12.4K', tone: 'ink' },
  { label: 'Idiomas disponibles', value: '48', tone: 'paper' },
  { label: 'Lectores activos', value: '2.4M', tone: 'yellow' },
  { label: 'Satisfacción', value: '98%', tone: 'paper' },
] as const satisfies readonly Stat[];
