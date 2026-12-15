<script setup lang="ts">
/**
 * Íconos de trazo del sistema de comentarios. Un solo set consistente evita
 * glifos Unicode o emojis haciendo de ícono.
 */
export type CommentIconName =
  | 'bell'
  | 'heart'
  | 'like'
  | 'reply'
  | 'share'
  | 'copy'
  | 'trash'
  | 'close'
  | 'smile'
  | 'send'
  | 'chevron';

defineProps<{ name: CommentIconName; size?: number }>();

const PATHS: Record<CommentIconName, string[]> = {
  bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9', 'M13.7 21a2 2 0 0 1-3.4 0'],
  heart: [
    'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  ],
  like: [
    'M7 10v10H4V10h3',
    'M7 10l4-7a1.5 1.5 0 0 1 2.6 1.4L12 9h5.4a2 2 0 0 1 2 2.4l-1.2 6.2a2 2 0 0 1-2 1.4H7',
  ],
  reply: ['M9 14 4 9l5-5', 'M20 20v-7a4 4 0 0 0-4-4H4'],
  share: ['M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7', 'M16 6l-4-4-4 4', 'M12 2v13'],
  copy: [
    'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z',
    'M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  ],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'],
  close: ['M18 6 6 18', 'M6 6l12 12'],
  smile: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2',
    'M9 9.5h.01',
    'M15 9.5h.01',
  ],
  send: ['M21 3 10 14', 'M21 3l-7 18-4-7-7-4 18-7z'],
  chevron: ['m6 9 6 6 6-6'],
};
</script>

<template>
  <svg
    :width="size ?? 18"
    :height="size ?? 18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="square"
    stroke-linejoin="miter"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(path, index) in PATHS[name]" :key="index" :d="path" />
  </svg>
</template>
