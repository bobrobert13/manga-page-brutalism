import { describe, expect, it } from 'vitest';
import {
  COMMENTS_CONFIG,
  COMMENT_REACTIONS,
  COMMENT_SORTS,
  NOTIFICATIONS_NAMESPACE,
  REACTION_LABELS,
  commentOgImagePath,
  notificationChannel,
} from './comments.config';

describe('comments config', () => {
  it('keeps the agreed limits and pagination', () => {
    expect(COMMENTS_CONFIG.maxLength).toBe(500);
    expect(COMMENTS_CONFIG.pageSize).toBe(10);
    expect(COMMENTS_CONFIG.rateLimitMax).toBe(10);
    expect(COMMENTS_CONFIG.notificationLimit).toBe(20);
  });

  it('exposes exactly the fixed reaction set and sorts', () => {
    expect(COMMENT_REACTIONS).toEqual(['like', 'heart']);
    expect(COMMENT_SORTS).toEqual(['top', 'recent']);
    expect(REACTION_LABELS.like).toBe('Me gusta');
    expect(REACTION_LABELS.heart).toBe('Corazón');
  });

  it('builds a private channel per user', () => {
    expect(NOTIFICATIONS_NAMESPACE).toBe('notifications');
    expect(notificationChannel('user_42')).toBe('notifications:user_42');
  });

  it('builds the comment OG route with an encoded id', () => {
    expect(commentOgImagePath('c 1')).toBe('/api/og/comment/c%201');
  });
});
