<template>
  <aside class="flex h-full min-h-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
    <div class="px-4 py-4">
      <button
        class="w-full rounded-xl bg-indigo-600 px-3 py-2 text-left text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        @click="onNewChat"
      >
        New chat
      </button>
      <div class="mt-3 text-xs text-slate-500 dark:text-slate-400">
        Recent chats (placeholder)
      </div>
    </div>

    <nav class="min-h-0 flex-1 overflow-y-auto px-2 pb-3 scrollbar-thin" aria-label="Chat history">
      <ul class="space-y-1">
        <li v-for="item in items" :key="item.id">
          <button
            class="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-200 dark:hover:bg-slate-900"
            type="button"
            :aria-current="item.active ? 'page' : undefined"
          >
            <div class="truncate font-medium">{{ item.title }}</div>
            <div class="truncate text-xs text-slate-500 dark:text-slate-400">{{ item.subtitle }}</div>
          </button>
        </li>
      </ul>
    </nav>

    <div class="border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
      Internal assistant UI
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useChatStore } from "@/stores/chat";

const chat = useChatStore();

const items = computed(() => {
  const lastUser = [...chat.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  return [
    {
      id: "current",
      title: lastUser ? lastUser.slice(0, 40) : "Current chat",
      subtitle: "Today",
      active: true,
    },
    { id: "template-1", title: "Onboarding FAQ", subtitle: "Pinned", active: false },
    { id: "template-2", title: "Incident response", subtitle: "Pinned", active: false },
  ];
});

function onNewChat() {
  chat.reset();
}
</script>

