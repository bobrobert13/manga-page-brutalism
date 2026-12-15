<script setup lang="ts">
/**
 * Formulario de comentario y de respuesta. Valida en cliente con las mismas
 * reglas que el servidor, inserta emojis en la posición del cursor y expone
 * contador visible. El envío real lo resuelve la sección dueña del estado.
 */
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue';
import { COMMENTS_CONFIG } from '@/config/index.config';
import {
  countCharacters,
  normalizeCommentBody,
  validateCommentDraft,
} from '../lib/comment-validation';
import CommentIcon from './CommentIcon.vue';
import EmojiPickerButton from './EmojiPickerButton.vue';

const props = defineProps<{
  viewerId: string | null;
  loginUrl: string;
  chapterNumbers?: readonly string[];
  submitting: boolean;
  error?: string;
  minimal?: boolean;
  submitLabel?: string;
  placeholder?: string;
  showCancel?: boolean;
  autoFocus?: boolean;
  /** Incrementado por el dueño tras un envío exitoso para limpiar el borrador. */
  resetKey?: number;
}>();

const emit = defineEmits<{
  submit: [payload: { body: string; favoriteChapter: string | null }];
  cancel: [];
}>();

const inputId = useId();
const chapterId = useId();
const body = ref('');
const favoriteChapter = ref('');
const localError = ref('');
const textarea = ref<HTMLTextAreaElement | null>(null);

const characters = computed(() => countCharacters(normalizeCommentBody(body.value)));
const overLimit = computed(() => characters.value > COMMENTS_CONFIG.maxLength);
const hasChapters = computed(() => !props.minimal && (props.chapterNumbers?.length ?? 0) > 0);
const effectiveError = computed(() => props.error || localError.value);
const canSubmit = computed(
  () => !props.submitting && !overLimit.value && normalizeCommentBody(body.value).length > 0
);

onMounted(() => {
  if (props.autoFocus) textarea.value?.focus();
});

watch(
  () => props.resetKey,
  () => {
    body.value = '';
    favoriteChapter.value = '';
    localError.value = '';
  }
);

function onInput(): void {
  if (localError.value) localError.value = '';
}

function insertEmoji(unicode: string): void {
  const element = textarea.value;
  const current = body.value;
  if (!element) {
    body.value = `${current}${unicode}`;
    onInput();
    return;
  }

  const start = element.selectionStart ?? current.length;
  const end = element.selectionEnd ?? start;
  body.value = `${current.slice(0, start)}${unicode}${current.slice(end)}`;
  onInput();
  void nextTick(() => {
    const caret = start + unicode.length;
    element.focus();
    element.setSelectionRange(caret, caret);
  });
}

function onSubmit(): void {
  const validation = validateCommentDraft(
    { body: body.value, favoriteChapter: favoriteChapter.value },
    { chapterNumbers: props.chapterNumbers }
  );
  if (!validation.ok) {
    localError.value = validation.message;
    return;
  }

  localError.value = '';
  emit('submit', {
    body: validation.value.body,
    favoriteChapter: props.minimal ? null : validation.value.favoriteChapter,
  });
}
</script>

<template>
  <div v-if="!viewerId" class="brutal-border bg-paper p-4 md:p-5">
    <p class="text-sm">
      <a :href="loginUrl" class="font-bold underline underline-offset-4 hover:text-red-text">
        Iniciá sesión
      </a>
      para dejar tu comentario.
    </p>
  </div>

  <form
    v-else
    :class="
      minimal
        ? 'flex flex-col gap-2'
        : 'brutal-border brutal-shadow bg-paper p-4 md:p-5 flex flex-col gap-3'
    "
    data-comment-composer
    @submit.prevent="onSubmit"
  >
    <label :for="inputId" class="sr-only">
      {{ minimal ? 'Tu respuesta' : 'Tu comentario' }}
    </label>
    <textarea
      :id="inputId"
      ref="textarea"
      v-model="body"
      :rows="minimal ? 2 : 3"
      :placeholder="placeholder ?? 'Contá qué te pareció…'"
      :maxlength="COMMENTS_CONFIG.maxLength * 2"
      class="w-full resize-y bg-paper text-ink brutal-border p-3 text-base leading-relaxed placeholder:text-muted-on-paper"
      @input="onInput"
    ></textarea>

    <div class="flex flex-wrap items-end gap-3">
      <div v-if="hasChapters" class="flex flex-col gap-1 min-w-[200px] flex-1">
        <label
          :for="chapterId"
          class="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-on-paper"
        >
          ¿Qué parte te gustó más? <span class="normal-case tracking-normal">(opcional)</span>
        </label>
        <select
          :id="chapterId"
          v-model="favoriteChapter"
          class="brutal-border bg-paper px-3 py-2 font-mono text-xs"
          data-chapter-select
        >
          <option value="">Sin elegir</option>
          <option v-for="number in chapterNumbers" :key="number" :value="number">
            Cap. {{ number }}
          </option>
        </select>
      </div>

      <div class="flex items-center gap-2 ml-auto flex-wrap">
        <EmojiPickerButton @pick="insertEmoji" />
        <span
          class="font-mono text-[11px] tabular-nums"
          :class="overLimit ? 'text-red-text font-bold' : 'text-muted-on-paper'"
          aria-live="polite"
          data-char-counter
        >
          {{ characters }}/{{ COMMENTS_CONFIG.maxLength }}
        </span>
        <button
          v-if="showCancel"
          type="button"
          class="brutal-border bg-paper px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] hover:bg-ink hover:text-paper"
          @click="emit('cancel')"
        >
          Cancelar
        </button>
        <button
          type="submit"
          class="cta-primary px-4 py-2 font-display text-sm inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-x-0 disabled:shadow-none"
          :disabled="!canSubmit"
          data-comment-submit
        >
          <CommentIcon v-if="!submitting" name="send" :size="15" />
          <span>{{ submitting ? 'Publicando…' : (submitLabel ?? 'Publicar') }}</span>
        </button>
      </div>
    </div>

    <p
      v-if="effectiveError"
      class="text-sm font-bold text-red-text"
      role="alert"
      data-composer-error
    >
      {{ effectiveError }}
    </p>
  </form>
</template>
