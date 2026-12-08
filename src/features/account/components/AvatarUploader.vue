<script setup lang="ts">
/**
 * AvatarUploader — cambia la foto de perfil desde el propio dashboard.
 *
 * La isla solo se hidrata cuando hay JS: sin él, el formulario de texto sigue
 * funcionando y esta tarjeta queda como vista de la foto actual. La validación
 * del archivo vive en `useAvatarUpload`, que reusa la misma regla que el
 * servidor en `account-avatar.ts`.
 */
import { computed, ref } from 'vue';
import { actions } from 'astro:actions';
import { ACCOUNT_CONFIG } from '@/config/index.config';
import { avatarAcceptAttribute, formatBytes } from '@/features/account/lib/account-avatar';
import { useAvatarUpload } from '@/features/account/composables/useAvatarUpload';

const props = defineProps<{
  /** URL actual de la foto; `null` para mostrar las iniciales. */
  imageUrl: string | null;
  /** Iniciales de respaldo cuando todavía no hay foto. */
  initials: string;
}>();

// Se desestructura a propósito: los refs dentro de un objeto no se
// desenvuelven solos en el template.
const { file, previewUrl, error: fileError, hasFile, select, reset } = useAvatarUpload();

const currentUrl = ref<string | null>(props.imageUrl);
const saving = ref(false);
const notice = ref<{ tone: 'ok' | 'warn'; message: string } | null>(null);

const inputAccept = avatarAcceptAttribute();
const maxLabel = computed(() => formatBytes(ACCOUNT_CONFIG.avatar.maxBytes));
/** La vista previa gana sobre la foto guardada mientras hay un archivo elegido. */
const shownUrl = computed(() => previewUrl.value ?? currentUrl.value);
const shownError = computed(
  () => fileError.value ?? (notice.value?.tone === 'warn' ? notice.value.message : null)
);

function onSelect(event: Event): void {
  const input = event.target as HTMLInputElement;
  notice.value = null;
  select(input.files?.[0]);
}

function clearSelection(event: Event): void {
  const input = event.target as HTMLInputElement;
  reset();
  input.value = '';
  notice.value = null;
}

async function save(): Promise<void> {
  if (!file.value || saving.value) return;

  saving.value = true;
  notice.value = null;

  const formData = new FormData();
  formData.append('file', file.value);

  const { data, error: actionError } = await actions.updateAccountAvatar(formData);

  saving.value = false;

  if (actionError || !data?.ok) {
    notice.value = {
      tone: 'warn',
      message: actionError?.message ?? data?.message ?? 'No pudimos cambiar tu foto.',
    };
    return;
  }

  currentUrl.value = data.imageUrl ?? null;
  reset();
  notice.value = { tone: 'ok', message: data.message };
}
</script>

<template>
  <div class="brutal-border bg-paper p-4 md:p-5">
    <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Foto de perfil</p>

    <div class="mt-3 flex flex-wrap items-center gap-4">
      <div
        class="grid h-20 w-20 shrink-0 place-items-center overflow-hidden border-[3px] border-ink bg-red"
      >
        <img
          v-if="shownUrl"
          :src="shownUrl"
          alt="Tu foto de perfil actual"
          class="h-full w-full object-cover"
        />
        <span v-else class="font-display text-2xl text-brand-ink" aria-hidden="true">
          {{ initials }}
        </span>
      </div>

      <div class="min-w-0 flex-1">
        <label
          for="avatar-file"
          class="brutal-border btn-invert inline-block cursor-pointer px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em]"
        >
          {{ hasFile ? 'Elegir otra' : 'Elegir imagen' }}
        </label>
        <input
          id="avatar-file"
          type="file"
          name="file"
          :accept="inputAccept"
          class="sr-only"
          @change="onSelect"
        />
        <p class="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
          PNG, JPG o WebP · hasta {{ maxLabel }}
        </p>
      </div>
    </div>

    <p
      v-if="shownError"
      role="alert"
      class="mt-3 border-[3px] border-red px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-red-text"
    >
      {{ shownError }}
    </p>

    <p
      v-else-if="notice?.tone === 'ok'"
      role="status"
      class="mt-3 border-[3px] border-ink bg-yellow px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-brand-ink"
    >
      {{ notice.message }}
    </p>

    <div v-if="hasFile" class="mt-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="cta-primary font-display px-4 py-2 text-xs uppercase disabled:opacity-60"
        :disabled="saving"
        @click="save"
      >
        {{ saving ? 'Guardando…' : 'Guardar foto' }}
      </button>
      <button
        type="button"
        class="btn-invert font-mono px-3 py-2 text-[10px] uppercase tracking-[0.16em]"
        :disabled="saving"
        @click="clearSelection"
      >
        Cancelar
      </button>
    </div>
  </div>
</template>
