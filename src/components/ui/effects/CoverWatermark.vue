<script setup lang="ts">
/**
 * CoverWatermark (Vue) — the island twin of CoverWatermark.astro.
 *
 * Vue islands cannot render an Astro component, so the same decorative SVG
 * lives here. It stays out of the accessibility tree and out of contrast
 * checks because it is illustration, not text.
 */
withDefaults(defineProps<{ text: string; opacity?: number }>(), { opacity: 0.22 });
</script>

<template>
  <svg
    class="absolute inset-0 w-full h-full pointer-events-none"
    viewBox="0 0 100 100"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
    focusable="false"
  >
    <text
      x="50"
      y="58"
      text-anchor="middle"
      font-family="Archivo Black, system-ui, sans-serif"
      font-size="40"
      letter-spacing="-2"
      :fill="`rgba(255, 255, 255, ${opacity})`"
    >
      {{ text }}
    </text>
  </svg>
</template>
