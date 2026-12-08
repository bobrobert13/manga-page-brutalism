<script setup lang="ts">
/**
 * SaveToListButton — toggles the title in the local reading list.
 *
 * La biblioteca personal vive en `/cuenta`, que exige sesión. Para un invitado
 * guardar no tendría dónde leerse, así que el botón lo manda a ingresar y
 * vuelve al título.
 */
import { computed, ref } from 'vue';
import { ROUTES } from '@/config/index.config';
import { readingList } from '@/features/catalog/composables/useReadingList';

const props = withDefaults(defineProps<{ scope: string; slug: string; signedIn?: boolean }>(), {
  signedIn: true,
});

const saved = ref(props.signedIn ? readingList.isSaved(props.scope, props.slug) : false);
const loginHref = computed(() => ROUTES.withRedirect(ROUTES.login, ROUTES.title(props.slug)));
const buttonClass =
  'flex-1 brutal-border py-3 font-mono text-xs uppercase tracking-[0.15em] bg-paper btn-invert';

function toggle(): void {
  saved.value = readingList.toggle(props.scope, props.slug);
}
</script>

<template>
  <a v-if="!signedIn" :href="loginHref" :class="buttonClass"> Ingresar para guardar </a>

  <button v-else type="button" :aria-pressed="saved" :class="buttonClass" @click="toggle">
    {{ saved ? 'Guardado' : 'Añadir' }}
  </button>
</template>
