<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRef } from 'vue';
import {
  FRAGMENTS_CONFIG,
  ROUTES,
  USERNAME_HINT,
  USERNAME_MAX_LENGTH,
  type FragmentLayout,
} from '@/config/index.config';
import { useFocusTrap } from '@/composables/shared/useFocusTrap';
import { useAccountHttpService } from '@/composables/services/account/useAccountHttpService';
import { useFragmentsService } from '@/composables/services/fragments/useFragmentsService';
import { croppedPageSvg } from '../lib/fragment-crops';
import { useFragmentStudio } from '../composables/useFragmentStudio';
import type { ViewerPage } from '@/types/viewer';
import FragmentShareActions from './FragmentShareActions.vue';
import FragmentTiles from './FragmentTiles.vue';

const props = defineProps<{
  pages: readonly ViewerPage[];
  initialPageIndex: number;
  mangaSlug: string;
  mangaTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  initialUsername?: string | null;
}>();

const emit = defineEmits<{ close: [] }>();

const panelRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const usernameInputRef = ref<HTMLInputElement | null>(null);
const active = ref(false);
useFocusTrap(panelRef, active);
let previousBodyOverflow = '';

const service = useFragmentsService();
const accountService = useAccountHttpService();
const studio = useFragmentStudio({
  pages: toRef(props, 'pages'),
  initialPageIndex: props.initialPageIndex,
  context: { mangaSlug: props.mangaSlug, chapterNumber: props.chapterNumber },
  createFragment: (draft) => service.createFragment(draft),
  initialUsername: props.initialUsername ?? null,
  setUsername: (username) => accountService.setUsername(username),
});

const isDragging = ref(false);
const pageContent = computed(() => studio.currentPage.value?.svgContent ?? '');
const selectionStyle = computed(() => {
  const selected = studio.selected.value;
  if (!selected) return null;
  return {
    left: `${selected.x * 100}%`,
    top: `${selected.y * 100}%`,
    width: `${selected.width * 100}%`,
    height: `${selected.height * 100}%`,
  };
});
const trayItems = computed(() =>
  studio.crops.value.map((crop, index) => {
    const page = props.pages.find((item) => item.number === crop.page);
    return {
      index,
      crop,
      svg: page ? croppedPageSvg(page.svgContent, crop) : '',
    };
  })
);

function normalizedPoint(event: PointerEvent): { x: number; y: number } {
  const rect = stageRef.value?.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
  return { x, y };
}

function onPointerDown(event: PointerEvent): void {
  if (studio.savedFragment.value) return;
  event.preventDefault();
  const point = normalizedPoint(event);
  studio.beginDrag(point.x, point.y);
  isDragging.value = true;
  stageRef.value?.setPointerCapture?.(event.pointerId);
}

function onPointerMove(event: PointerEvent): void {
  if (!isDragging.value) return;
  const point = normalizedPoint(event);
  studio.updateDrag(point.x, point.y);
}

function onPointerUp(event: PointerEvent): void {
  if (!isDragging.value) return;
  const point = normalizedPoint(event);
  studio.updateDrag(point.x, point.y);
  studio.endDrag();
  isDragging.value = false;
  stageRef.value?.releasePointerCapture?.(event.pointerId);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') requestClose();
}

function requestClose(): void {
  if (studio.isSaving.value || studio.isSettingUsername.value) return;
  emit('close');
}

function onUsernameInput(event: Event): void {
  const target = event.target as HTMLInputElement | null;
  studio.setUsernameDraft(target?.value ?? '');
}

async function onSubmitUsername(): Promise<void> {
  await studio.submitUsername();
  await nextTick();
  if (studio.usernameError.value) usernameInputRef.value?.focus();
}

async function onSave(): Promise<void> {
  await studio.save();
  await nextTick();
  if (studio.needsUsername.value) {
    usernameInputRef.value?.focus();
    usernameInputRef.value?.scrollIntoView?.({ block: 'nearest' });
  }
}

function onLayoutChange(next: FragmentLayout, event: Event): void {
  const target = event.target as HTMLInputElement | null;
  if (target?.checked) studio.setLayout(next);
}

const thoughtValue = computed({
  get: () => studio.thought.value,
  set: (value: string) => studio.setThought(value),
});

onMounted(() => {
  document.addEventListener('keydown', onKeydown);
  active.value = true;
  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  void nextTick(() => panelRef.value?.focus());
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
  document.body.style.overflow = previousBodyOverflow;
});
</script>

<template>
  <Teleport to="body">
    <div class="fragment-studio" role="presentation" @click.self="requestClose">
      <div
        ref="panelRef"
        class="fragment-studio__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fragment-studio-title"
        tabindex="-1"
      >
        <header class="fragment-studio__header">
          <div>
            <p class="fragment-studio__kicker">
              Fragmento · {{ studio.savedFragment.value ? 'guardado' : 'recorte' }}
            </p>
            <h2 id="fragment-studio-title" class="fragment-studio__title">
              {{ studio.savedFragment.value ? 'Tu fragmento está listo' : 'Armá tu fragmento' }}
            </h2>
            <p class="fragment-studio__subtitle">
              {{ mangaTitle }} · Cap. {{ chapterNumber }}
              <span v-if="chapterTitle"> — {{ chapterTitle }}</span>
            </p>
          </div>
          <button
            type="button"
            class="fragment-studio__close"
            aria-label="Cerrar fragmento"
            @click="requestClose"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div v-if="studio.savedFragment.value" class="fragment-studio__success">
          <FragmentTiles :fragment="studio.savedFragment.value" compact />
          <p class="fragment-studio__notice" role="status">
            {{
              studio.savedFragment.value.thought
                ? `“${studio.savedFragment.value.thought}”`
                : 'Fragmento guardado sin pensamiento.'
            }}
          </p>
          <FragmentShareActions :fragment="studio.savedFragment.value" />
          <div class="fragment-studio__success-links">
            <a :href="ROUTES.fragment(studio.savedFragment.value.id)" class="fragment-studio__link">
              Ver fragmento <span aria-hidden="true">→</span>
            </a>
            <a
              :href="ROUTES.profile(studio.savedFragment.value.author.handle)"
              class="fragment-studio__link"
            >
              Ver perfil público <span aria-hidden="true">→</span>
            </a>
            <button type="button" class="fragment-studio__btn" @click="requestClose">
              Seguir leyendo
            </button>
          </div>
        </div>

        <div v-else class="fragment-studio__body">
          <section class="fragment-studio__capture" aria-label="Recorte de página">
            <div class="fragment-studio__pagebar">
              <button
                type="button"
                class="fragment-studio__nav"
                :disabled="!studio.canPrev.value"
                @click="studio.goPrev"
              >
                ← Anterior
              </button>
              <span class="fragment-studio__readout" aria-live="polite">
                Página {{ studio.currentPageNumber.value }} / {{ studio.totalPages.value }}
              </span>
              <button
                type="button"
                class="fragment-studio__nav"
                :disabled="!studio.canNext.value"
                @click="studio.goNext"
              >
                Siguiente →
              </button>
            </div>

            <div
              ref="stageRef"
              class="fragment-studio__stage"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerUp"
            >
              <div class="fragment-studio__page" v-html="pageContent" />
              <div
                v-if="selectionStyle"
                class="fragment-studio__selection"
                :style="selectionStyle"
                aria-hidden="true"
              />
            </div>

            <p class="fragment-studio__hint">
              Arrastrá sobre la página para elegir el recorte, o usá «Página completa».
            </p>

            <div class="fragment-studio__capture-actions">
              <button type="button" class="fragment-studio__btn" @click="studio.selectFullPage">
                Página completa
              </button>
              <button
                type="button"
                class="fragment-studio__btn fragment-studio__btn--primary"
                :disabled="!studio.canAddCrop.value"
                @click="studio.addCrop"
              >
                Agregar recorte
              </button>
            </div>
          </section>

          <aside class="fragment-studio__side">
            <section aria-labelledby="fragment-studio-tray-title">
              <h3 id="fragment-studio-tray-title" class="fragment-studio__section-title">
                Collage ({{ studio.crops.value.length }}/{{ studio.maxTiles }})
              </h3>
              <p v-if="trayItems.length === 0" class="fragment-studio__empty">
                Todavía no agregaste recortes.
              </p>
              <ul v-else class="fragment-studio__tray">
                <li
                  v-for="item in trayItems"
                  :key="`${item.index}-${item.crop.page}`"
                  class="fragment-studio__tray-item"
                >
                  <div class="fragment-studio__thumb" v-html="item.svg" />
                  <span class="fragment-studio__tray-label">Pág. {{ item.crop.page }}</span>
                  <button
                    type="button"
                    class="fragment-studio__remove"
                    :aria-label="`Quitar recorte de la página ${item.crop.page}`"
                    @click="studio.removeCrop(item.index)"
                  >
                    ×
                  </button>
                </li>
              </ul>
            </section>

            <fieldset class="fragment-studio__fieldset">
              <legend class="fragment-studio__section-title">Dirección del collage</legend>
              <div class="fragment-studio__segments">
                <label
                  class="fragment-studio__segment"
                  :class="{
                    'fragment-studio__segment--active': studio.layout.value === 'vertical',
                  }"
                >
                  <input
                    type="radio"
                    name="fragment-layout"
                    value="vertical"
                    :checked="studio.layout.value === 'vertical'"
                    @change="onLayoutChange('vertical', $event)"
                  />
                  Vertical
                </label>
                <label
                  class="fragment-studio__segment"
                  :class="{
                    'fragment-studio__segment--active': studio.layout.value === 'horizontal',
                  }"
                >
                  <input
                    type="radio"
                    name="fragment-layout"
                    value="horizontal"
                    :checked="studio.layout.value === 'horizontal'"
                    @change="onLayoutChange('horizontal', $event)"
                  />
                  Horizontal
                </label>
              </div>
            </fieldset>

            <section
              v-if="studio.needsUsername.value"
              class="fragment-studio__username"
              aria-label="Nombre de usuario"
            >
              <label class="fragment-studio__thought" for="fragment-studio-username">
                <span class="fragment-studio__section-title">Tu usuario</span>
                <span class="fragment-studio__username-field">
                  <span class="fragment-studio__username-at" aria-hidden="true">@</span>
                  <input
                    id="fragment-studio-username"
                    ref="usernameInputRef"
                    class="fragment-studio__username-input"
                    type="text"
                    name="username"
                    autocomplete="username"
                    autocapitalize="none"
                    spellcheck="false"
                    :value="studio.usernameDraft.value"
                    :maxlength="USERNAME_MAX_LENGTH"
                    :aria-invalid="studio.usernameError.value ? 'true' : undefined"
                    aria-describedby="fragment-studio-username-hint"
                    placeholder="tu-usuario"
                    @input="onUsernameInput"
                    @keydown.enter.prevent="onSubmitUsername"
                  />
                </span>
              </label>
              <p id="fragment-studio-username-hint" class="fragment-studio__hint">
                {{ USERNAME_HINT }}
              </p>
              <p v-if="studio.usernameError.value" class="fragment-studio__error" role="alert">
                {{ studio.usernameError.value }}
              </p>
              <button
                type="button"
                class="fragment-studio__btn"
                :disabled="studio.isSettingUsername.value"
                @click="onSubmitUsername"
              >
                {{ studio.isSettingUsername.value ? 'Guardando usuario…' : 'Usar este usuario' }}
              </button>
            </section>

            <label class="fragment-studio__thought">
              <span class="fragment-studio__section-title">
                Pensamiento (opcional)
                <span class="fragment-studio__counter">
                  {{ studio.thoughtLength.value }}/{{ FRAGMENTS_CONFIG.maxThoughtLength }}
                </span>
              </span>
              <textarea
                v-model="thoughtValue"
                class="fragment-studio__textarea"
                rows="3"
                :maxlength="FRAGMENTS_CONFIG.maxThoughtLength"
                placeholder="Qué te dice este fragmento…"
              />
            </label>

            <p v-if="studio.error.value" class="fragment-studio__error" role="alert">
              {{ studio.error.value }}
            </p>

            <div class="fragment-studio__footer">
              <button type="button" class="fragment-studio__btn" @click="requestClose">
                Cancelar
              </button>
              <button
                type="button"
                class="fragment-studio__btn fragment-studio__btn--primary"
                :disabled="studio.crops.value.length === 0 || studio.isSaving.value"
                @click="onSave"
              >
                {{ studio.isSaving.value ? 'Guardando…' : 'Guardar fragmento' }}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped src="./fragment-studio.css"></style>
