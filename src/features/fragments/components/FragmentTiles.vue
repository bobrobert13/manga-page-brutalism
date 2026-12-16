<script setup lang="ts">
import { computed } from 'vue';
import type { Fragment } from '@/types/fragments';
import { croppedFragmentPageSvg } from '../lib/fragment-crops';

const props = defineProps<{
  fragment: Fragment;
  compact?: boolean;
}>();

const tiles = computed(() =>
  props.fragment.crops.map((crop) => ({
    crop,
    svg: croppedFragmentPageSvg(props.fragment, crop),
  }))
);
</script>

<template>
  <div
    class="fragment-tiles"
    :class="[
      `fragment-tiles--${props.fragment.layout}`,
      { 'fragment-tiles--compact': props.compact },
    ]"
  >
    <figure
      v-for="tile in tiles"
      :key="`${tile.crop.page}-${tile.crop.x}-${tile.crop.y}`"
      class="fragment-tiles__tile"
      role="img"
      :aria-label="`Recorte de la página ${tile.crop.page} de ${props.fragment.source.mangaTitle}`"
    >
      <div class="fragment-tiles__frame" v-html="tile.svg" />
    </figure>
  </div>
</template>

<style scoped>
.fragment-tiles {
  display: flex;
  gap: 12px;
  width: 100%;
  align-items: center;
  justify-content: center;
}

.fragment-tiles--vertical {
  flex-direction: column;
}

.fragment-tiles--horizontal {
  flex-direction: row;
  justify-content: flex-start;
  overflow-x: auto;
  padding-bottom: 6px;
}

.fragment-tiles__tile {
  margin: 0;
  flex: 0 0 auto;
  max-width: 100%;
  border: 3px solid var(--color-ink);
  box-shadow: 5px 5px 0 0 var(--color-ink);
  background: var(--color-paper);
  overflow: hidden;
}

.fragment-tiles__frame {
  line-height: 0;
}

.fragment-tiles__frame :deep(svg) {
  display: block;
}

.fragment-tiles--vertical .fragment-tiles__tile {
  width: 100%;
}

.fragment-tiles--vertical .fragment-tiles__frame :deep(svg) {
  width: 100%;
  height: auto;
}

.fragment-tiles--horizontal .fragment-tiles__tile {
  height: 180px;
}

.fragment-tiles--horizontal .fragment-tiles__frame {
  height: 100%;
}

.fragment-tiles--horizontal .fragment-tiles__frame :deep(svg) {
  width: auto;
  height: 100%;
  max-width: none;
}

.fragment-tiles--compact.fragment-tiles--vertical {
  max-height: 320px;
  overflow: hidden;
  justify-content: flex-start;
}

.fragment-tiles--compact.fragment-tiles--vertical .fragment-tiles__tile {
  box-shadow: 3px 3px 0 0 var(--color-ink);
}

.fragment-tiles--compact.fragment-tiles--horizontal .fragment-tiles__tile {
  height: 180px;
  box-shadow: 3px 3px 0 0 var(--color-ink);
}
</style>
