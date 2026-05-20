<template>
  <span class="inline-flex items-center gap-1">
    <span class="dot" />
    <span class="dot [animation-delay:160ms]" />
    <span class="dot [animation-delay:320ms]" />
  </span>
</template>

<script setup lang="ts"></script>

<style scoped>
.dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: currentColor;
  opacity: 0.25;
  animation: pulse 1s infinite ease-in-out;
}
@keyframes pulse {
  0%,
  100% {
    transform: translateY(0);
    opacity: 0.25;
  }
  50% {
    transform: translateY(-2px);
    opacity: 0.65;
  }
}
</style>

