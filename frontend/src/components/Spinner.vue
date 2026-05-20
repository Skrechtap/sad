<template>
  <span
    class="inline-flex"
    role="status"
    aria-live="polite"
    :aria-label="ariaLabel"
    :class="sizeClass"
  >
    <span class="h-full w-full animate-spin rounded-full border-2 border-current/20 border-t-current" />
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    size?: "sm" | "md";
    ariaLabel?: string;
  }>(),
  { size: "sm", ariaLabel: "Loading" },
);

const sizeClass = computed(() => (props.size === "md" ? "h-5 w-5" : "h-4 w-4"));
</script>

