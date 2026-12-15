import { ROUTES } from '@/config/index.config';
import type { CommentNotification } from '@/types/comments';
import { truncateText } from './comment-validation';

/** Ruta pública de un comentario: la página del manga enfocada en su hilo. */
export function commentPermalink(slug: string, commentId: string): string {
  const base = ROUTES.title(slug);
  return `${base}?comment=${encodeURIComponent(commentId)}`;
}

export interface ShareTarget {
  id: 'x' | 'whatsapp' | 'telegram';
  label: string;
  href: string;
}

export interface ShareContent {
  url: string;
  title: string;
  text: string;
}

/** Redes soportadas además de Web Share nativo y copiar enlace. */
export function buildShareTargets(content: ShareContent): ShareTarget[] {
  const text = truncateText(content.text, 200);
  const encodedUrl = encodeURIComponent(content.url);
  const encodedText = encodeURIComponent(text);

  return [
    {
      id: 'x',
      label: 'X',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${text} ${content.url}`)}`,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    },
  ];
}

/** Texto de compartir de un comentario, con cita y manga. */
export function buildCommentShareText(
  mangaTitle: string,
  authorName: string,
  body: string
): string {
  return `"${truncateText(body, 140)}" — ${authorName} en ${mangaTitle}`;
}

/** Texto visible de una notificación. */
export function describeNotification(notification: CommentNotification): string {
  if (notification.type === 'reply') {
    return `${notification.actorName} respondió a tu comentario`;
  }
  const reaction = notification.reaction ?? 'like';
  return `${notification.actorName} reaccionó con ${reaction === 'heart' ? 'corazón' : 'me gusta'} a tu comentario`;
}

/** Destino al hacer click en una notificación. */
export function notificationTargetPath(notification: CommentNotification): string {
  return commentPermalink(notification.mangaSlug, notification.commentId);
}
