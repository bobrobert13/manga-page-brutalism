import { describe, expect, it } from 'vitest';
import type { CommentNotification } from '@/types/comments';
import {
  buildCommentShareText,
  buildShareTargets,
  commentPermalink,
  describeNotification,
  notificationTargetPath,
} from './share';

function notification(overrides: Partial<CommentNotification> = {}): CommentNotification {
  return {
    id: 'n1',
    type: 'reply',
    actorName: 'Casca',
    actorAvatarUrl: null,
    mangaSlug: 'berserk',
    commentId: 'c9',
    reaction: null,
    excerpt: 'respuesta',
    createdAt: '2026-01-01T00:00:00.000Z',
    read: false,
    ...overrides,
  };
}

describe('share helpers', () => {
  it('builds the manga permalink with an encoded comment id', () => {
    expect(commentPermalink('berserk', 'c 1')).toBe('/titulo/berserk?comment=c%201');
  });

  it('builds encoded targets for the three social networks', () => {
    const targets = buildShareTargets({
      url: 'https://ink.test/titulo/berserk?comment=c1',
      title: 'Berserk',
      text: 'gran capítulo',
    });

    expect(targets.map((target) => target.id)).toEqual(['x', 'whatsapp', 'telegram']);
    expect(targets[0].href).toContain('twitter.com/intent/tweet');
    expect(targets[1].href).toContain('wa.me/?text=');
    expect(targets[2].href).toContain('t.me/share/url');
    expect(targets[0].href).not.toContain(' ');
  });

  it('truncates long share text', () => {
    const targets = buildShareTargets({
      url: 'https://ink.test',
      title: 'X',
      text: 'a'.repeat(400),
    });
    expect(decodeURIComponent(targets[0].href).length).toBeLessThan(300);
  });

  it('describes replies and reactions with their reaction name', () => {
    expect(describeNotification(notification())).toBe('Casca respondió a tu comentario');
    expect(describeNotification(notification({ type: 'reaction', reaction: 'heart' }))).toContain(
      'reaccionó con corazón'
    );
    expect(describeNotification(notification({ type: 'reaction', reaction: 'like' }))).toContain(
      'reaccionó con me gusta'
    );
    expect(describeNotification(notification({ type: 'reaction', reaction: null }))).toContain(
      'me gusta'
    );
  });

  it('points notifications at the replied comment', () => {
    expect(notificationTargetPath(notification())).toBe('/titulo/berserk?comment=c9');
  });

  it('builds a quoted share text with author and manga', () => {
    expect(buildCommentShareText('Berserk', 'Guts', 'buen arco')).toBe(
      '"buen arco" — Guts en Berserk'
    );
  });
});
