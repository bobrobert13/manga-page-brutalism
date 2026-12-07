import { describe, expect, it } from 'vitest';
import { HERO_STATS } from '@/data/marketing/stats.fixture';
import { useMarketingContent } from './useMarketingContent';

describe('useMarketingContent', () => {
  it('returns hero stats from the fixture', () => {
    const content = useMarketingContent();

    expect(content.heroStats).toBe(HERO_STATS);
  });

  it('no longer exposes the Berserk-specific detail stats', () => {
    const content = useMarketingContent();

    expect(content).not.toHaveProperty('detailStats');
  });

  it('returns fresh objects that share the same fixture arrays', () => {
    const a = useMarketingContent();
    const b = useMarketingContent();

    expect(a.heroStats).toBe(b.heroStats);
  });
});
