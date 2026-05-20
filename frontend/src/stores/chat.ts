import { defineStore } from "pinia";
import { computed, ref } from "vue";
import {
  sendChat,
  type ChatMessageDto,
  type GroundingInfo,
  type SourceCitation,
} from "@/services/chatApi";

type UiMessage = ChatMessageDto & {
  isError?: boolean;
};

function newMessageId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export const useChatStore = defineStore("chat", () => {
  const messages = ref<UiMessage[]>([]);
  const isSending = ref(false);

  const canSend = computed(() => !isSending.value);

  function reset() {
    messages.value = [];
  }

  async function sendUserMessage(content: string) {
    const text = content.trim();
    if (!text || isSending.value) return;

    const userMsg: UiMessage = {
      id: newMessageId(),
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    messages.value.push(userMsg);

    const assistantPlaceholderId = newMessageId();
    messages.value.push({
      id: assistantPlaceholderId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    });

    isSending.value = true;
    try {
      const res = await sendChat({
        messages: messages.value
          .filter((m) => m.role !== "system")
          .filter((m) => m.id !== assistantPlaceholderId)
          .map((m) => ({ role: m.role, content: m.content })),
      });

      const idx = messages.value.findIndex((m) => m.id === assistantPlaceholderId);
      const assistant: UiMessage = {
        ...res.message,
        sources: res.sources ?? res.message.sources,
        grounding: res.grounding ?? res.message.grounding,
      };
      if (idx !== -1) messages.value[idx] = assistant;
      else messages.value.push(assistant);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      const idx = messages.value.findIndex((m) => m.id === assistantPlaceholderId);
      const errAssistant: UiMessage = {
        id: assistantPlaceholderId,
        role: "assistant",
        content: `Ошибка: ${msg}`,
        isError: true,
        createdAt: new Date().toISOString(),
      };
      if (idx !== -1) messages.value[idx] = errAssistant;
      else messages.value.push(errAssistant);
    } finally {
      isSending.value = false;
    }
  }

  return { messages, isSending, canSend, sendUserMessage, reset };
});

export type { SourceCitation, GroundingInfo };
