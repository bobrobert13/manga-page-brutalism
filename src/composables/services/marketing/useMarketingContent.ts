import { HERO_STATS } from '@/data/marketing/stats.fixture';

export function useMarketingContent() {
  return {
    heroStats: HERO_STATS,
  } as const;
}
