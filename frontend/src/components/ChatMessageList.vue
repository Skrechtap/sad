<template>
  <div
    ref="scroller"
    class="h-full overflow-y-auto px-0 scrollbar-thin"
    role="log"
    aria-live="polite"
    aria-relevant="additions"
    aria-label="Chat messages"
  >
    <TransitionGroup name="msg" tag="div" class="px-4 py-6 sm:px-6">
      <ChatMessageItem
        v-for="m in messages"
        :key="m.id"
        :message="m"
        :is-typing="isTypingMessage(m)"
      />
    </TransitionGroup>

    <div ref="bottom" class="h-4" />
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from "vue";
import ChatMessageItem from "@/components/ChatMessageItem.vue";

import type { ChatMessageDto } from "@/services/chatApi";

type Msg = ChatMessageDto & { isError?: boolean };

const props = defineProps<{
  messages: Msg[];
  isSending: boolean;
}>();

const scroller = ref<HTMLElement | null>(null);
const bottom = ref<HTMLElement | null>(null);

function isNearBottom(): boolean {
  const el = scroller.value;
  if (!el) return true;
  const threshold = 160;
  return el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
}

async function scrollToBottom(force = false) {
  if (!bottom.value) return;
  if (!force && !isNearBottom()) return;
  await nextTick();
  bottom.value.scrollIntoView({ block: "end", behavior: "smooth" });
}

function isTypingMessage(m: Msg) {
  return props.isSending && m.role === "assistant" && !m.content;
}

watch(
  () => props.messages.length,
  async () => {
    await scrollToBottom();
  },
);

watch(
  () => props.isSending,
  async () => {
    await scrollToBottom(true);
  },
);

onMounted(async () => {
  await scrollToBottom(true);
});
</script>

<style scoped>
.msg-enter-active {
  transition:
    transform 180ms ease,
    opacity 180ms ease;
}
.msg-enter-from {
  transform: translateY(6px);
  opacity: 0;
}
</style>

