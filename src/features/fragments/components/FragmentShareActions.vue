<script setup lang="ts">
import { toRef } from 'vue';
import type { Fragment } from '@/types/fragments';
import { useFragmentShare } from '../composables/useFragmentShare';

const props = defineProps<{ fragment: Fragment }>();
const share = useFragmentShare({ fragment: toRef(props, 'fragment') });
</script>

<template>
  <div class="fragment-share">
    <div class="fragment-share__actions">
      <button
        type="button"
        class="fragment-share__btn fragment-share__btn--primary"
        :disabled="share.isSharing.value || share.isDownloading.value"
        @click="share.shareCard"
      >
        {{ share.isSharing.value ? 'Preparando…' : 'Compartir tarjeta' }}
      </button>
      <button
        type="button"
        class="fragment-share__btn"
        :disabled="share.isSharing.value || share.isDownloading.value"
        @click="share.downloadCard"
      >
        Descargar PNG
      </button>
      <button type="button" class="fragment-share__btn" @click="share.copyLink">
        Copiar enlace
      </button>
    </div>
    <p
      v-if="share.feedback.value"
      class="fragment-share__feedback"
      :class="{ 'fragment-share__feedback--error': share.feedbackTone.value === 'error' }"
      role="status"
      aria-live="polite"
    >
      {{ share.feedback.value }}
    </p>
  </div>
</template>

<style scoped>
.fragment-share {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fragment-share__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fragment-share__btn {
  min-height: 44px;
  padding: 8px 16px;
  border: 2px solid var(--color-ink);
  background: var(--color-paper);
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  cursor: pointer;
  box-shadow: 3px 3px 0 0 var(--color-ink);
}

.fragment-share__btn--primary {
  background: var(--color-yellow);
}

.fragment-share__btn:hover:not(:disabled),
.fragment-share__btn:focus-visible {
  transform: translate(2px, 2px);
  box-shadow: 1px 1px 0 0 var(--color-ink);
}

.fragment-share__btn:disabled {
  opacity: 0.55;
  cursor: wait;
}

.fragment-share__feedback {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-muted);
}

.fragment-share__feedback--error {
  color: var(--color-red-text);
}

@media (prefers-reduced-motion: reduce) {
  .fragment-share__btn {
    transition: none;
  }
}
</style>
