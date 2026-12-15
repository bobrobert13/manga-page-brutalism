<script setup lang="ts">
/**
 * Tarjeta de comentario (raíz o respuesta anidada). Presenta autor, capítulo
 * favorito, reacciones fijas, respuestas de un nivel, compartir con tarjeta OG
 * y borrado propio con confirmación en línea.
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { REACTION_LABELS } from '@/config/index.config';
import type { Comment, CommentReactionType } from '@/types/comments';
import { formatRelativeTime } from '../lib/format';
import { buildCommentShareText, buildShareTargets, commentPermalink } from '../lib/share';
import CommentComposer from './CommentComposer.vue';
import CommentIcon from './CommentIcon.vue';

defineOptions({ name: 'CommentCard' });

const props = withDefaults(
  defineProps<{
    comment: Comment;
    variant?: 'root' | 'reply';
    viewerId: string | null;
    loginUrl: string;
    mangaTitle: string;
    shareOrigin: string;
    pendingIds?: readonly string[];
    replyToId?: string | null;
    replySubmitting?: boolean;
    replyError?: string;
    replyResetKey?: number;
  }>(),
  {
    variant: 'root',
    pendingIds: () => [],
    replyToId: null,
    replySubmitting: false,
    replyError: '',
    replyResetKey: 0,
  }
);

const emit = defineEmits<{
  react: [payload: { id: string; type: CommentReactionType }];
  delete: [id: string];
  'open-reply': [id: string];
  'close-reply': [];
  'submit-reply': [payload: { parentId: string; body: string }];
}>();

const REACTION_OPTIONS = [
  { type: 'like' as const, label: REACTION_LABELS.like, icon: 'like' as const },
  { type: 'heart' as const, label: REACTION_LABELS.heart, icon: 'heart' as const },
];

const shareOpen = ref(false);
const confirmDelete = ref(false);
const canNativeShare = ref(false);
const shareFeedback = ref('');
let feedbackTimer: ReturnType<typeof setTimeout> | null = null;

const pending = computed(() => props.pendingIds.includes(props.comment.id));
const deleted = computed(() => props.comment.deleted);
const authorName = computed(() => props.comment.author?.name ?? 'Lector');
const initials = computed(() =>
  authorName.value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
);
const isOwn = computed(() =>
  Boolean(props.viewerId && props.comment.author?.id === props.viewerId)
);
const replyOpen = computed(() => !deleted.value && props.replyToId === props.comment.id);
const shareUrl = computed(
  () =>
    `${props.shareOrigin.replace(/\/+$/, '')}${commentPermalink(props.comment.mangaSlug, props.comment.id)}`
);
const shareText = computed(() =>
  buildCommentShareText(
    props.mangaTitle,
    authorName.value,
    props.comment.body || 'Comentario eliminado'
  )
);
const shareTargets = computed(() =>
  buildShareTargets({
    url: shareUrl.value,
    title: `${props.mangaTitle} — ${authorName.value}`,
    text: shareText.value,
  })
);

function reactionCount(type: CommentReactionType): number {
  return props.comment.reactions.find((entry) => entry.type === type)?.count ?? 0;
}

function reactionLabel(type: CommentReactionType, label: string): string {
  const count = reactionCount(type);
  const state = props.comment.myReaction === type ? 'activa' : 'inactiva';
  return `${label} (${count}) — ${state}`;
}

function toggleShare(): void {
  shareOpen.value = !shareOpen.value;
  shareFeedback.value = '';
}

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard?.writeText(shareUrl.value);
    shareFeedback.value = 'Enlace copiado';
  } catch {
    shareFeedback.value = 'No se pudo copiar';
  }
  if (feedbackTimer) clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    shareFeedback.value = '';
  }, 2000);
}

async function nativeShare(): Promise<void> {
  try {
    await navigator.share?.({
      title: `${props.mangaTitle} — ${authorName.value}`,
      text: shareText.value,
      url: shareUrl.value,
    });
  } catch {
    // El usuario cerró la hoja nativa: no hay error que mostrar.
  }
}

function onReplySubmit(payload: { body: string; favoriteChapter: string | null }): void {
  emit('submit-reply', { parentId: props.comment.id, body: payload.body });
}

onMounted(() => {
  canNativeShare.value = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
});

onUnmounted(() => {
  if (feedbackTimer) clearTimeout(feedbackTimer);
});
</script>

<template>
  <article
    :id="`comment-${comment.id}`"
    :data-comment-id="comment.id"
    :data-comment-variant="variant"
    tabindex="-1"
    class="scroll-mt-28"
    :class="variant === 'root' ? 'brutal-border brutal-shadow bg-paper' : 'bg-paper'"
  >
    <div class="p-4 md:p-5 flex flex-col gap-3" data-comment-content>
      <header class="flex items-center gap-3 flex-wrap">
        <template v-if="comment.author">
          <img
            v-if="comment.author.avatarUrl"
            :src="comment.author.avatarUrl"
            alt=""
            width="40"
            height="40"
            class="w-10 h-10 object-cover brutal-border bg-paper shrink-0"
          />
          <span
            v-else
            class="w-10 h-10 brutal-border bg-yellow text-brand-ink font-display text-sm grid place-items-center shrink-0"
            aria-hidden="true"
          >
            {{ initials || 'L' }}
          </span>
          <span class="font-bold">{{ authorName }}</span>
        </template>
        <span v-else class="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-on-paper">
          Comentario eliminado
        </span>

        <time
          v-if="!deleted"
          :datetime="comment.createdAt"
          class="font-mono text-[11px] text-muted-on-paper"
        >
          {{ formatRelativeTime(comment.createdAt) }}
        </time>

        <span
          v-if="!deleted && comment.favoriteChapter"
          class="brutal-border bg-yellow text-brand-ink font-mono text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 ml-auto"
          data-favorite-chapter
        >
          Cap. {{ comment.favoriteChapter }}
        </span>
      </header>

      <p v-if="deleted" class="text-sm italic text-muted-on-paper" data-deleted-placeholder>
        [comentario eliminado]
      </p>
      <p v-else class="text-base leading-relaxed whitespace-pre-wrap break-words" data-comment-body>
        {{ comment.body }}
      </p>

      <div v-if="!deleted" class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-1.5" role="group" aria-label="Reacciones">
          <template v-for="option in REACTION_OPTIONS" :key="option.type">
            <button
              v-if="viewerId"
              type="button"
              class="brutal-border px-2.5 py-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] disabled:opacity-60 disabled:cursor-wait"
              :class="
                comment.myReaction === option.type
                  ? 'bg-red text-brand-ink'
                  : 'bg-paper hover:bg-ink hover:text-paper'
              "
              :disabled="pending"
              :aria-pressed="comment.myReaction === option.type"
              :aria-label="reactionLabel(option.type, option.label)"
              :data-reaction="option.type"
              @click="emit('react', { id: comment.id, type: option.type })"
            >
              <CommentIcon :name="option.icon" :size="15" />
              <span class="tabular-nums">{{ reactionCount(option.type) }}</span>
            </button>
            <a
              v-else
              :href="loginUrl"
              class="brutal-border bg-paper px-2.5 py-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] hover:bg-ink hover:text-paper"
              :aria-label="`${option.label} (${reactionCount(option.type)}) — Iniciá sesión para reaccionar`"
              :title="`Iniciá sesión para reaccionar`"
              :data-reaction="option.type"
            >
              <CommentIcon :name="option.icon" :size="15" />
              <span class="tabular-nums">{{ reactionCount(option.type) }}</span>
            </a>
          </template>
        </div>

        <button
          v-if="variant === 'root'"
          type="button"
          class="brutal-border bg-paper px-2.5 py-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] hover:bg-ink hover:text-paper"
          :aria-expanded="replyOpen"
          :aria-controls="`reply-${comment.id}`"
          data-reply-toggle
          @click="replyOpen ? emit('close-reply') : emit('open-reply', comment.id)"
        >
          <CommentIcon name="reply" :size="15" />
          <span>Responder</span>
        </button>

        <button
          type="button"
          class="brutal-border bg-paper px-2.5 py-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] hover:bg-ink hover:text-paper"
          :aria-expanded="shareOpen"
          :aria-controls="`share-${comment.id}`"
          data-share-toggle
          @click="toggleShare"
        >
          <CommentIcon name="share" :size="15" />
          <span>Compartir</span>
        </button>

        <button
          v-if="isOwn && !confirmDelete"
          type="button"
          class="brutal-border bg-paper px-2.5 py-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] hover:bg-ink hover:text-paper ml-auto"
          data-delete-toggle
          @click="confirmDelete = true"
        >
          <CommentIcon name="trash" :size="15" />
          <span>Borrar</span>
        </button>

        <div
          v-if="isOwn && confirmDelete"
          class="flex items-center gap-2 ml-auto"
          role="group"
          aria-label="Confirmar borrado"
          data-delete-confirm
        >
          <span class="font-mono text-[11px]">¿Borrar comentario?</span>
          <button
            type="button"
            class="brutal-border bg-red text-brand-ink px-2.5 py-1.5 font-mono text-[11px]"
            data-delete-confirm-yes
            @click="
              emit('delete', comment.id);
              confirmDelete = false;
            "
          >
            Sí, borrar
          </button>
          <button
            type="button"
            class="brutal-border bg-paper px-2.5 py-1.5 font-mono text-[11px]"
            data-delete-confirm-no
            @click="confirmDelete = false"
          >
            Cancelar
          </button>
        </div>
      </div>

      <div
        v-if="shareOpen && !deleted"
        :id="`share-${comment.id}`"
        class="brutal-border bg-paper p-3 flex flex-wrap items-center gap-2"
        role="region"
        aria-label="Compartir comentario"
        data-share-panel
      >
        <button
          v-if="canNativeShare"
          type="button"
          class="brutal-border bg-ink text-paper px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em]"
          data-native-share
          @click="nativeShare"
        >
          Compartir…
        </button>
        <a
          v-for="target in shareTargets"
          :key="target.id"
          :href="target.href"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-invert px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] no-underline"
          :data-share-target="target.id"
        >
          {{ target.label }}
        </a>
        <button
          type="button"
          class="brutal-border bg-paper px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] inline-flex items-center gap-1.5 hover:bg-ink hover:text-paper"
          data-copy-link
          @click="copyLink"
        >
          <CommentIcon name="copy" :size="14" />
          <span>Copiar enlace</span>
        </button>
        <span class="font-mono text-[11px]" role="status" aria-live="polite" data-share-feedback>
          {{ shareFeedback }}
        </span>
      </div>

      <div v-if="replyOpen" :id="`reply-${comment.id}`" data-reply-form>
        <CommentComposer
          minimal
          :viewer-id="viewerId"
          :login-url="loginUrl"
          :submitting="replySubmitting"
          :error="replyError"
          :show-cancel="true"
          :auto-focus="true"
          :reset-key="replyResetKey"
          submit-label="Responder"
          placeholder="Escribí tu respuesta…"
          @submit="onReplySubmit"
          @cancel="emit('close-reply')"
        />
      </div>
    </div>

    <div v-if="variant === 'root' && comment.replies.length > 0" class="border-t-[3px] border-ink">
      <ul class="comment-tree" aria-label="Respuestas" data-replies>
        <li v-for="reply in comment.replies" :key="reply.id" class="comment-tree-item">
          <CommentCard
            :comment="reply"
            variant="reply"
            :viewer-id="viewerId"
            :login-url="loginUrl"
            :manga-title="mangaTitle"
            :share-origin="shareOrigin"
            :pending-ids="pendingIds"
            :reply-to-id="replyToId"
            :reply-submitting="replySubmitting"
            :reply-error="replyError"
            :reply-reset-key="replyResetKey"
            @react="emit('react', $event)"
            @delete="emit('delete', $event)"
            @open-reply="emit('open-reply', $event)"
            @close-reply="emit('close-reply')"
            @submit-reply="emit('submit-reply', $event)"
          />
        </li>
      </ul>
    </div>
  </article>
</template>
