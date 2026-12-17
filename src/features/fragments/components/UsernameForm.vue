<script setup lang="ts">
import { ref } from 'vue';
import {
  USERNAME_EMPTY_ERROR,
  USERNAME_FORMAT_ERROR,
  USERNAME_HINT,
  USERNAME_MAX_LENGTH,
  normalizeHandle,
} from '@/config/index.config';
import { useAccountHttpService } from '@/composables/services/account/useAccountHttpService';

const props = defineProps<{ username: string | null }>();

const service = useAccountHttpService();
const current = ref<string | null>(normalizeHandle(props.username));
const draft = ref('');
const isSaving = ref(false);
const error = ref<string | null>(null);
const notice = ref<string | null>(null);

function clearError(): void {
  error.value = null;
}

async function submit(): Promise<void> {
  if (isSaving.value) return;
  const raw = draft.value;
  if (raw.trim().length === 0) {
    error.value = USERNAME_EMPTY_ERROR;
    return;
  }
  const handle = normalizeHandle(raw);
  if (!handle) {
    error.value = USERNAME_FORMAT_ERROR;
    return;
  }
  isSaving.value = true;
  error.value = null;
  notice.value = null;
  const result = await service.setUsername(handle);
  isSaving.value = false;
  if (!result.ok) {
    error.value = result.error.message;
    return;
  }
  current.value = normalizeHandle(result.data.username) ?? handle;
  draft.value = '';
  notice.value = 'Nombre de usuario guardado.';
}
</script>

<template>
  <div v-if="!current" class="username-form">
    <h3 class="username-form__title">Elegí tu nombre de usuario</h3>
    <p class="username-form__lead">Lo usás para guardar fragmentos y publicar tu perfil público.</p>
    <form class="username-form__form" novalidate @submit.prevent="submit">
      <label class="username-form__label" for="account-username">Nombre de usuario</label>
      <div class="username-form__field">
        <span class="username-form__at" aria-hidden="true">@</span>
        <input
          id="account-username"
          v-model="draft"
          class="username-form__input"
          type="text"
          name="username"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          :maxlength="USERNAME_MAX_LENGTH"
          :aria-invalid="error ? 'true' : undefined"
          aria-describedby="account-username-hint"
          placeholder="tu-usuario"
          @input="clearError"
        />
      </div>
      <p id="account-username-hint" class="username-form__hint">{{ USERNAME_HINT }}</p>
      <p v-if="error" class="username-form__error" role="alert">{{ error }}</p>
      <button type="submit" class="username-form__submit" :disabled="isSaving">
        {{ isSaving ? 'Guardando…' : 'Guardar usuario' }}
      </button>
    </form>
  </div>
  <p v-else-if="notice" class="username-form__notice" role="status">
    @{{ current }} · {{ notice }}
  </p>
</template>

<style scoped>
.username-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 32rem;
  padding: 16px;
  border: 2px solid var(--color-ink);
  background: var(--color-paper);
  box-shadow: 6px 6px 0 0 var(--color-ink);
}

.username-form__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.25rem;
  line-height: 1;
}

.username-form__lead {
  margin: 0;
  font-size: 0.875rem;
}

.username-form__form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.username-form__label {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
}

.username-form__field {
  display: flex;
  border: 2px solid var(--color-ink);
}

.username-form__at {
  display: inline-flex;
  align-items: center;
  padding: 0 10px;
  border-right: 2px solid var(--color-ink);
  background: var(--color-yellow);
  color: var(--color-brand-ink);
  font-family: var(--font-mono);
  font-weight: 700;
}

.username-form__input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  padding: 8px 10px;
  border: 0;
  background: var(--color-paper);
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: 14px;
}

.username-form__input:focus {
  outline: 2px solid var(--color-red);
  outline-offset: -2px;
}

.username-form__hint {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--color-muted);
}

.username-form__error {
  margin: 0;
  padding: 8px 10px;
  border: 2px solid var(--color-red);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-red-text);
}

.username-form__submit {
  align-self: flex-start;
  min-height: 44px;
  padding: 8px 16px;
  border: 2px solid var(--color-ink);
  background: var(--color-yellow);
  color: var(--color-brand-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  cursor: pointer;
  box-shadow: 3px 3px 0 0 var(--color-ink);
}

.username-form__submit:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.username-form__notice {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-ink);
}
</style>
