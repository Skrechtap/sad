<template>
  <div class="mx-auto flex w-full max-w-5xl gap-3 sm:gap-4" :class="isUser ? 'justify-end' : 'justify-start'">
    <div v-if="!isUser" class="mt-0.5 hidden h-9 w-9 flex-none sm:grid place-items-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
      <span class="text-sm font-semibold">A</span>
    </div>

    <div class="min-w-0" :class="isUser ? 'max-w-[92%] sm:max-w-[78%]' : 'max-w-[92%] sm:max-w-[78%]'">
      <div class="mb-1 flex items-center gap-2" :class="isUser ? 'justify-end' : 'justify-start'">
        <div class="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {{ isUser ? 'You' : 'Assistant' }}
        </div>
        <div class="text-[11px] text-slate-400 dark:text-slate-500">·</div>
        <div class="text-[11px] text-slate-400 dark:text-slate-500">{{ timeLabel }}</div>
      </div>

      <div
        v-if="isTyping"
        class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
        aria-label="Assistant is typing"
      >
        <TypingDots />
        <span class="text-xs">Generating</span>
      </div>

      <div
        v-else
        class="bubble overflow-hidden shadow-sm ring-1 ring-inset"
        :class="bubbleClass"
      >
        <div v-if="isUser" class="whitespace-pre-wrap px-4 py-3 text-[15px] leading-relaxed text-white">
          {{ message.content }}
        </div>
        <div v-else class="px-4 py-3 text-[15px] leading-relaxed">
          <div class="md" v-html="rendered" />
          <SourcesPanel
            v-if="message.sources?.length || message.grounding"
            :sources="message.sources"
            :grounding="message.grounding"
          />
        </div>
      </div>
    </div>

    <div v-if="isUser" class="mt-0.5 hidden h-9 w-9 flex-none sm:grid place-items-center rounded-xl bg-indigo-600 text-white">
      <span class="text-sm font-semibold">U</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import TypingDots from "@/components/TypingDots.vue";
import SourcesPanel from "@/components/SourcesPanel.vue";
import type { ChatMessageDto } from "@/services/chatApi";
import { renderMarkdown } from "@/services/markdown";

const props = defineProps<{
  message: ChatMessageDto & { isError?: boolean };
  isTyping?: boolean;
}>();

const rendered = computed(() => renderMarkdown(props.message.content || ""));
const isUser = computed(() => props.message.role === "user");

const bubbleClass = computed(() => {
  if (isUser.value) return "bg-indigo-600 ring-indigo-600/30 rounded-[22px] rounded-br-[10px]";
  if (props.message.isError) return "bg-rose-600 text-white ring-rose-600/30 rounded-[22px] rounded-bl-[10px]";
  return "bg-white text-slate-900 ring-slate-200 rounded-[22px] rounded-bl-[10px] dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-800";
});

const timeLabel = computed(() => {
  const d = new Date(props.message.createdAt);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
});
</script>

