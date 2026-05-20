import { defineStore } from "pinia";
import { computed, ref, watchEffect } from "vue";

type Theme = "light" | "dark" | "system";

export const useUiStore = defineStore("ui", () => {
  const theme = ref<Theme>("system");

  const isDark = computed(() => {
    if (theme.value === "dark") return true;
    if (theme.value === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;
  });

  function setTheme(next: Theme) {
    theme.value = next;
  }

  watchEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark.value);
  });

  return { theme, isDark, setTheme };
});

