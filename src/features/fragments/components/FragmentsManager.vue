<script setup lang="ts">
import { computed, ref } from 'vue';
import { FRAGMENTS_CONFIG, ROUTES } from '@/config/index.config';
import { useFragmentsService } from '@/composables/services/fragments/useFragmentsService';
import type { Fragment } from '@/types/fragments';
import FragmentTiles from './FragmentTiles.vue';

const props = defineProps<{ fragments: readonly Fragment[] }>();

const service = useFragmentsService();
const items = ref<Fragment[]>([...props.fragments]);
const pendingId = ref<string | null>(null);
const editingId = ref<string | null>(null);
const thoughtDraft = ref('');
const confirmDeleteId = ref<string | null>(null);
const notice = ref<string | null>(null);
const error = ref<string | null>(null);

const draftLength = computed(() => thoughtDraft.value.length);

function clearMessages(): void {
  notice.value = null;
  error.value = null;
}

function replaceItem(updated: Fragment): void {
  items.value = items.value.map((item) => (item.id === updated.id ? updated : item));
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function startEdit(fragment: Fragment): void {
  clearMessages();
  editingId.value = fragment.id;
  thoughtDraft.value = fragment.thought ?? '';
  confirmDeleteId.value = null;
}

function cancelEdit(): void {
  editingId.value = null;
  thoughtDraft.value = '';
}

async function saveThought(fragment: Fragment): Promise<void> {
  const trimmed = thoughtDraft.value.trim();
  if (trimmed.length > FRAGMENTS_CONFIG.maxThoughtLength) {
    error.value = `El pensamiento puede tener hasta ${FRAGMENTS_CONFIG.maxThoughtLength} caracteres.`;
    return;
  }
  clearMessages();
  pendingId.value = fragment.id;
  const result = await service.updateFragment(fragment.id, { thought: trimmed || null });
  pendingId.value = null;
  if (!result.ok) {
    error.value = result.error.message;
    return;
  }
  replaceItem(result.data);
  editingId.value = null;
  thoughtDraft.value = '';
  notice.value = trimmed ? 'Pensamiento actualizado.' : 'Pensamiento eliminado.';
}

async function toggleVisibility(fragment: Fragment): Promise<void> {
  clearMessages();
  const visibility = fragment.visibility === 'public' ? 'private' : 'public';
  pendingId.value = fragment.id;
  const result = await service.updateFragment(fragment.id, { visibility });
  pendingId.value = null;
  if (!result.ok) {
    error.value = result.error.message;
    return;
  }
  replaceItem(result.data);
  notice.value =
    visibility === 'public' ? 'El fragmento ahora es público.' : 'El fragmento ahora es privado.';
}

function askDelete(fragment: Fragment): void {
  clearMessages();
  confirmDeleteId.value = fragment.id;
  editingId.value = null;
}

function cancelDelete(): void {
  confirmDeleteId.value = null;
}

async function confirmDelete(fragment: Fragment): Promise<void> {
  clearMessages();
  pendingId.value = fragment.id;
  const result = await service.deleteFragment(fragment.id);
  pendingId.value = null;
  if (!result.ok) {
    error.value = result.error.message;
    return;
  }
  items.value = items.value.filter((item) => item.id !== fragment.id);
  confirmDeleteId.value = null;
  notice.value = 'Fragmento borrado.';
}
</script>

<template>
  <div class="fragments-manager">
    <p v-if="notice" class="fragments-manager__notice" role="status" aria-live="polite">
      {{ notice }}
    </p>
    <p v-if="error" class="fragments-manager__error" role="alert">
      {{ error }}
    </p>

    <div v-if="items.length === 0" class="fragments-manager__empty brutal-border p-6">
      <p class="font-display text-xl tracking-tight">Todavía no guardaste fragmentos.</p>
      <p class="font-mono text-xs mt-2 opacity-70">
        Abrí un capítulo en el visor y tocá «Fragmento» para recortar una página.
      </p>
      <a
        :href="ROUTES.catalog"
        class="cta-primary px-5 py-3 font-display text-sm inline-flex items-center gap-2 mt-4"
      >
        Explorar catálogo <span aria-hidden="true">→</span>
      </a>
    </div>

    <ul v-else class="fragments-manager__list">
      <li
        v-for="fragment in items"
        :key="fragment.id"
        class="fragments-manager__item brutal-border bg-paper"
        :aria-busy="pendingId === fragment.id"
      >
        <div class="fragments-manager__preview">
          <FragmentTiles :fragment="fragment" compact />
        </div>

        <div class="fragments-manager__content">
          <div class="fragments-manager__head">
            <div class="min-w-0">
              <p class="fragments-manager__meta">
                {{ fragment.source.mangaTitle }} · Cap. {{ fragment.source.chapterNumber }}
              </p>
              <p class="fragments-manager__date">Guardado {{ formatDate(fragment.createdAt) }}</p>
            </div>
            <span
              class="fragments-manager__badge"
              :class="{
                'fragments-manager__badge--private': fragment.visibility === 'private',
              }"
            >
              {{ fragment.visibility === 'public' ? 'Público' : 'Privado' }}
            </span>
          </div>

          <form
            v-if="editingId === fragment.id"
            class="fragments-manager__edit"
            @submit.prevent="saveThought(fragment)"
          >
            <label :for="`thought-${fragment.id}`" class="fragments-manager__label">
              Pensamiento
              <span>{{ draftLength }}/{{ FRAGMENTS_CONFIG.maxThoughtLength }}</span>
            </label>
            <textarea
              :id="`thought-${fragment.id}`"
              v-model="thoughtDraft"
              class="fragments-manager__textarea"
              rows="3"
              :maxlength="FRAGMENTS_CONFIG.maxThoughtLength"
              placeholder="Sin pensamiento"
            />
            <div class="fragments-manager__actions">
              <button
                type="submit"
                class="fragments-manager__btn fragments-manager__btn--primary"
                :disabled="pendingId === fragment.id"
              >
                {{ pendingId === fragment.id ? 'Guardando…' : 'Guardar pensamiento' }}
              </button>
              <button type="button" class="fragments-manager__btn" @click="cancelEdit">
                Cancelar
              </button>
            </div>
          </form>

          <p v-else-if="fragment.thought" class="fragments-manager__thought">
            “{{ fragment.thought }}”
          </p>
          <p v-else class="fragments-manager__no-thought">Sin pensamiento.</p>

          <div v-if="confirmDeleteId === fragment.id" class="fragments-manager__confirm">
            <p>¿Borrar este fragmento?</p>
            <div class="fragments-manager__actions">
              <button
                type="button"
                class="fragments-manager__btn fragments-manager__btn--danger"
                :disabled="pendingId === fragment.id"
                @click="confirmDelete(fragment)"
              >
                {{ pendingId === fragment.id ? 'Borrando…' : 'Sí, borrar' }}
              </button>
              <button type="button" class="fragments-manager__btn" @click="cancelDelete">
                Cancelar
              </button>
            </div>
          </div>

          <div v-else class="fragments-manager__actions">
            <button
              v-if="editingId !== fragment.id"
              type="button"
              class="fragments-manager__btn"
              :disabled="pendingId === fragment.id"
              @click="startEdit(fragment)"
            >
              Editar pensamiento
            </button>
            <button
              type="button"
              class="fragments-manager__btn"
              :disabled="pendingId === fragment.id"
              @click="toggleVisibility(fragment)"
            >
              {{ fragment.visibility === 'public' ? 'Hacer privado' : 'Hacer público' }}
            </button>
            <a
              v-if="fragment.visibility === 'public'"
              :href="ROUTES.fragment(fragment.id)"
              class="fragments-manager__btn"
            >
              Ver público
            </a>
            <button
              type="button"
              class="fragments-manager__btn fragments-manager__btn--danger"
              :disabled="pendingId === fragment.id"
              @click="askDelete(fragment)"
            >
              Borrar
            </button>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.fragments-manager {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.fragments-manager__notice,
.fragments-manager__error {
  margin: 0;
  padding: 8px 12px;
  border: 2px solid var(--color-ink);
  font-family: var(--font-mono);
  font-size: 11px;
}

.fragments-manager__notice {
  background: var(--color-yellow);
  color: var(--color-brand-ink);
}

.fragments-manager__error {
  border-color: var(--color-red);
  color: var(--color-red-text);
}

.fragments-manager__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.fragments-manager__item {
  display: grid;
  grid-template-columns: minmax(0, 220px) minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
}

.fragments-manager__preview {
  min-width: 0;
}

.fragments-manager__preview :deep(.fragment-tiles--horizontal) {
  gap: 8px;
  overflow-x: visible;
}

.fragments-manager__preview :deep(.fragment-tiles--horizontal .fragment-tiles__tile) {
  height: 92px;
}

.fragments-manager__content {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.fragments-manager__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.fragments-manager__meta {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  letter-spacing: -0.01em;
}

.fragments-manager__date {
  margin: 2px 0 0;
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-muted);
}

.fragments-manager__badge {
  flex: 0 0 auto;
  padding: 4px 8px;
  border: 2px solid var(--color-ink);
  background: var(--color-yellow);
  color: var(--color-brand-ink);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.fragments-manager__badge--private {
  background: var(--color-ink);
  color: var(--color-paper);
}

.fragments-manager__thought {
  margin: 0;
  font-family: var(--font-body);
  font-size: 15px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.fragments-manager__no-thought {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-muted);
}

.fragments-manager__edit {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.fragments-manager__label {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.fragments-manager__label span {
  font-weight: 400;
  color: var(--color-muted);
}

.fragments-manager__textarea {
  width: 100%;
  min-height: 76px;
  padding: 8px 10px;
  border: 2px solid var(--color-ink);
  background: var(--color-paper);
  color: var(--color-ink);
  font-family: var(--font-body);
  font-size: 14px;
  resize: vertical;
}

.fragments-manager__confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 2px solid var(--color-red);
  font-family: var(--font-mono);
  font-size: 11px;
}

.fragments-manager__confirm p {
  margin: 0;
}

.fragments-manager__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fragments-manager__btn {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  border: 2px solid var(--color-ink);
  background: var(--color-paper);
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  text-decoration: none;
  cursor: pointer;
}

.fragments-manager__btn--primary {
  background: var(--color-yellow);
  color: var(--color-brand-ink);
}

.fragments-manager__btn--danger {
  border-color: var(--color-red);
  color: var(--color-red-text);
}

.fragments-manager__btn:disabled {
  opacity: 0.5;
  cursor: wait;
}

@media (max-width: 639px) {
  .fragments-manager__item {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
