<template>
  <div class="flex h-full min-h-0 flex-col">
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow-soft-md dark:focus:bg-slate-950"
    >
      Skip to content
    </a>

    <header class="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70">
      <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <div class="flex items-center gap-3">
          <IconButton class="lg:hidden" aria-label="Open sidebar" @click="sidebarOpen = true">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </IconButton>

          <div class="grid h-9 w-9 place-items-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
            <span class="text-sm font-semibold">AI</span>
          </div>
          <div class="leading-tight">
            <div class="text-sm font-semibold tracking-tight">Corporate Assistant</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">Internal knowledge · Secure</div>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div
            v-if="displayName"
            class="hidden max-w-[200px] truncate text-xs text-slate-500 dark:text-slate-400 sm:block"
            :title="displayName"
          >
            {{ displayName }}
          </div>
          <select
            class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 shadow-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            :value="theme"
            @change="onThemeChange"
            aria-label="Theme"
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
      </div>
    </header>

    <div class="min-h-0 flex-1">
      <div class="mx-auto grid h-full max-w-7xl grid-cols-1 lg:grid-cols-[320px_1fr]">
        <div class="hidden lg:block">
          <SidebarNav />
        </div>

        <main id="main" class="min-h-0">
          <slot />
        </main>
      </div>
    </div>

    <transition name="fade">
      <div
        v-if="sidebarOpen"
        class="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm lg:hidden"
        @click="sidebarOpen = false"
        aria-hidden="true"
      />
    </transition>
    <transition name="slide">
      <div v-if="sidebarOpen" class="fixed inset-y-0 left-0 z-50 w-[320px] lg:hidden">
        <div class="h-full shadow-soft-md">
          <SidebarNav />
        </div>
        <div class="absolute right-3 top-3">
          <IconButton aria-label="Close sidebar" @click="sidebarOpen = false">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </IconButton>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useAuthStore } from "@/stores/auth";
import { useUiStore } from "@/stores/ui";
import SidebarNav from "@/components/SidebarNav.vue";
import IconButton from "@/components/IconButton.vue";
import { ref, watch } from "vue";

const ui = useUiStore();
const auth = useAuthStore();
const { theme } = storeToRefs(ui);
const { displayName } = storeToRefs(auth);
const sidebarOpen = ref(false);

function onThemeChange(e: Event) {
  const value = (e.target as HTMLSelectElement).value as "light" | "dark" | "system";
  ui.setTheme(value);
}

watch(
  () => theme.value,
  () => {
    // сброс фокуса при смене темы на мобильном drawer
    if (sidebarOpen.value) sidebarOpen.value = false;
  },
);
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 180ms ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-enter-active,
.slide-leave-active {
  transition: transform 220ms ease;
}
.slide-enter-from,
.slide-leave-to {
  transform: translateX(-8px);
}
</style>

