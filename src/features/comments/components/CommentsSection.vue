<script setup lang="ts">
/**
 * Sección social del manga: contador, propuesta de primer comentario, ranking
 * de capítulos favoritos, orden, composer con emojis y hilos con respuestas,
 * reacciones, compartir y borrado propio.
 */
import { computed, onMounted, ref } from 'vue';
import type { CommentReactionType, CommentSort, CommentsPage } from '@/types/comments';
import { useComments } from '../composables/useComments';
import { prefersReducedMotion } from '../lib/format';
import CommentCard from './CommentCard.vue';
import CommentComposer from './CommentComposer.vue';

const props = defineProps<{
  slug: string;
  mangaTitle: string;
  chapterNumbers: readonly string[];
  viewerId: string | null;
  loginUrl: string;
  shareOrigin: string;
  initialPage: CommentsPage;
  focusCommentId: string | null;
}>();

const {
  comments,
  total,
  ranking,
  sort,
  hasMore,
  loading,
  loadingMore,
  submitting,
  error,
  actionError,
  pendingIds,
  changeSort,
  loadMore,
  refresh,
  submitDraft,
  deleteComment,
  toggleReaction,
} = useComments({
  slug: props.slug,
  chapterNumbers: props.chapterNumbers,
  viewerId: props.viewerId,
  focusCommentId: props.focusCommentId,
  initialPage: props.initialPage,
});

const replyToId = ref<string | null>(null);
const replySubmitting = ref(false);
const replyError = ref('');
const replyResetKey = ref(0);
const rootError = ref('');
const rootResetKey = ref(0);

const countLabel = computed(() =>
  total.value === 1 ? '1 comentario' : `${total.value} comentarios`
);

onMounted(() => {
  if (!props.focusCommentId) return;
  const target = document.getElementById(`comment-${props.focusCommentId}`);
  if (!target) return;
  target.classList.add('comment-highlight');
  target.focus({ preventScroll: true });
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'center',
    });
  }
});

async function onRootSubmit(payload: {
  body: string;
  favoriteChapter: string | null;
}): Promise<void> {
  rootError.value = '';
  const result = await submitDraft(payload);
  if (result.ok) rootResetKey.value += 1;
  else rootError.value = result.message;
}

function openReply(id: string): void {
  replyError.value = '';
  replyToId.value = id;
}

function closeReply(): void {
  replyToId.value = null;
  replyError.value = '';
}

async function onSubmitReply(payload: { parentId: string; body: string }): Promise<void> {
  replyError.value = '';
  replySubmitting.value = true;
  const result = await submitDraft({ body: payload.body, parentId: payload.parentId });
  replySubmitting.value = false;
  if (result.ok) {
    replyToId.value = null;
    replyResetKey.value += 1;
  } else {
    replyError.value = result.message;
  }
}

async function onReact(payload: { id: string; type: CommentReactionType }): Promise<void> {
  await toggleReaction(payload.id, payload.type);
}

async function onDelete(id: string): Promise<void> {
  const result = await deleteComment(id);
  if (result.ok && replyToId.value === id) closeReply();
}

function onSort(next: CommentSort): void {
  void changeSort(next);
}

function clearActionError(): void {
  actionError.value = '';
}
</script>

<template>
  <section id="comentarios" aria-labelledby="comments-heading" class="mt-16" data-comments-section>
    <div class="flex items-end justify-between gap-4 flex-wrap">
      <h2 id="comments-heading" class="font-display text-2xl md:text-3xl tracking-tighter">
        Comentarios
      </h2>
      <p
        class="font-mono text-xs uppercase tracking-[0.14em] text-muted"
        data-comments-count
        aria-live="polite"
      >
        {{ countLabel }}
      </p>
    </div>
    <div class="w-12 h-[3px] bg-red mt-2 mb-6" aria-hidden="true"></div>

    <div
      v-if="total === 0"
      class="brutal-border brutal-shadow bg-yellow text-brand-ink p-6 md:p-8"
      data-empty-state
    >
      <h3 class="font-display text-2xl md:text-3xl tracking-tighter">Sé el primero en comentar</h3>
      <p class="mt-2 max-w-[60ch] text-base leading-relaxed">
        Todavía nadie opinó sobre {{ mangaTitle }}. Contá qué parte te gustó más y abrí la
        conversación.
      </p>
      <a
        v-if="!viewerId"
        :href="loginUrl"
        class="inline-flex items-center gap-2 mt-4 bg-ink text-paper border-[3px] border-brand-ink px-5 py-3 font-display text-base no-underline hover:bg-red hover:text-brand-ink"
        data-first-comment-cta
      >
        Iniciá sesión y comentá <span aria-hidden="true">→</span>
      </a>
    </div>

    <div v-if="viewerId || total > 0" class="mt-6">
      <CommentComposer
        :viewer-id="viewerId"
        :login-url="loginUrl"
        :chapter-numbers="chapterNumbers"
        :submitting="submitting"
        :error="rootError"
        :reset-key="rootResetKey"
        @submit="onRootSubmit"
      />
    </div>

    <section
      v-if="ranking.length > 0"
      class="mt-8"
      aria-labelledby="comments-ranking-heading"
      data-favorite-ranking
    >
      <div class="flex items-baseline gap-3 flex-wrap">
        <h3 id="comments-ranking-heading" class="font-display text-xl tracking-tighter">
          Qué parte gustó más
        </h3>
        <span class="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          Capítulos favoritos de la comunidad
        </span>
      </div>
      <ul class="mt-3 flex flex-col gap-3">
        <li v-for="entry in ranking" :key="entry.chapter" :data-ranking-chapter="entry.chapter">
          <div class="flex items-center justify-between gap-3 font-mono text-xs">
            <span class="font-bold">Cap. {{ entry.chapter }}</span>
            <span class="tabular-nums">{{ entry.count }} votos · {{ entry.percentage }}%</span>
          </div>
          <div class="brutal-border bg-paper h-4 mt-1" aria-hidden="true">
            <div class="h-full bg-red" :style="{ width: `${entry.percentage}%` }"></div>
          </div>
        </li>
      </ul>
    </section>

    <div
      v-if="actionError && !rootError && !replyError"
      class="mt-6 brutal-border bg-paper p-3 flex items-center justify-between gap-3 flex-wrap"
      role="alert"
      data-action-error
    >
      <p class="text-sm font-bold">{{ actionError }}</p>
      <button
        type="button"
        class="brutal-border bg-paper px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em]"
        @click="clearActionError"
      >
        Cerrar
      </button>
    </div>

    <div v-if="comments.length > 0" class="mt-8">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2" role="group" aria-label="Ordenar comentarios">
          <button
            type="button"
            class="chip px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em]"
            :aria-pressed="sort === 'top'"
            data-sort-top
            @click="onSort('top')"
          >
            Más gustados
          </button>
          <button
            type="button"
            class="chip px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em]"
            :aria-pressed="sort === 'recent'"
            data-sort-recent
            @click="onSort('recent')"
          >
            Recientes
          </button>
        </div>
      </div>

      <div
        v-if="error"
        class="mt-4 brutal-border bg-paper p-3 flex items-center justify-between gap-3 flex-wrap"
        role="alert"
      >
        <p class="text-sm font-bold">{{ error }}</p>
        <button
          type="button"
          class="brutal-border bg-paper px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em]"
          @click="refresh"
        >
          Reintentar
        </button>
      </div>

      <ul
        class="mt-4 flex flex-col gap-5 transition-opacity"
        :class="loading ? 'opacity-60' : ''"
        :aria-busy="loading"
        data-comments-list
      >
        <li v-for="comment in comments" :key="comment.id">
          <CommentCard
            :comment="comment"
            :viewer-id="viewerId"
            :login-url="loginUrl"
            :manga-title="mangaTitle"
            :share-origin="shareOrigin"
            :pending-ids="pendingIds"
            :reply-to-id="replyToId"
            :reply-submitting="replySubmitting"
            :reply-error="replyError"
            :reply-reset-key="replyResetKey"
            @react="onReact"
            @delete="onDelete"
            @open-reply="openReply"
            @close-reply="closeReply"
            @submit-reply="onSubmitReply"
          />
        </li>
      </ul>

      <div v-if="hasMore" class="mt-6 flex justify-center">
        <button
          type="button"
          class="brutal-border brutal-shadow bg-paper px-5 py-2.5 font-display text-sm hover:bg-ink hover:text-paper disabled:opacity-50 disabled:cursor-wait"
          :disabled="loadingMore"
          data-load-more
          @click="loadMore"
        >
          {{ loadingMore ? 'Cargando…' : 'Cargar más comentarios' }}
        </button>
      </div>
    </div>
  </section>
</template>
