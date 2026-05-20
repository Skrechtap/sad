<template>
  <AppLayout>
    <div class="flex h-full min-h-0 flex-col bg-slate-50 dark:bg-slate-950">
      <section class="min-h-0 flex-1">
        <div class="h-full">
          <div v-if="messages.length === 0" class="grid h-full place-items-center px-6">
            <div class="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-soft-md dark:border-slate-800 dark:bg-slate-950">
              <div class="text-sm font-semibold">Welcome</div>
              <div class="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Ask questions about your internal documentation. Answers can use your Obsidian knowledge base (RAG).
              </div>
              <div class="mt-4 grid gap-2 sm:grid-cols-2">
                <button class="sample" @click="seed('Summarize our onboarding process.')">Summarize onboarding</button>
                <button class="sample" @click="seed('Where is the incident runbook?')">Find incident runbook</button>
                <button class="sample" @click="seed('Draft a customer email for the outage.')">Draft an email</button>
                <button class="sample" @click="seed('Explain the new pricing changes.')">Explain pricing</button>
              </div>
            </div>
          </div>

          <div v-else class="h-full">
            <ChatMessageList :messages="messages" :is-sending="isSending" />
          </div>
        </div>
      </section>

      <ChatInput :disabled="!canSend" @send="onSend" />
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { storeToRefs } from "pinia";
import AppLayout from "@/layouts/AppLayout.vue";
import ChatInput from "@/components/ChatInput.vue";
import ChatMessageList from "@/components/ChatMessageList.vue";
import { useChatStore } from "@/stores/chat";

const chat = useChatStore();
const { messages, isSending, canSend } = storeToRefs(chat);

function onSend(content: string) {
  void chat.sendUserMessage(content);
}

function seed(text: string) {
  void chat.sendUserMessage(text);
}
</script>

<style scoped>
.sample {
  @apply rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900;
}
</style>

