<template>
  <div class="sticky bottom-0 z-20 border-t border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
    <div class="mx-auto max-w-5xl px-4 py-4 sm:px-6">
      <form
        class="relative flex items-end gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-soft-md dark:border-slate-800 dark:bg-slate-950"
        @submit.prevent="onSubmit"
      >
        <textarea
          ref="ta"
          v-model="draft"
          :disabled="disabled"
          rows="1"
          placeholder="Message your assistant…"
          class="max-h-44 min-h-[44px] flex-1 resize-none rounded-xl bg-transparent px-3 py-2 text-[15px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-60 dark:text-slate-100"
          aria-label="Message input"
          @keydown="onKeydown"
          @input="autoResize"
        />

        <button
          type="submit"
          class="inline-flex h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="disabled || !draft.trim()"
        >
          <span v-if="!disabled">Send</span>
          <span v-else class="inline-flex items-center gap-2">
            <Spinner />
            Sending
          </span>
        </button>
      </form>

      <div class="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
        <span>Enter — send</span>
        <span class="mx-2">·</span>
        <span>Shift+Enter — new line</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from "vue";
import Spinner from "@/components/Spinner.vue";

const props = defineProps<{
  disabled: boolean;
}>();

const emit = defineEmits<{
  (e: "send", content: string): void;
}>();

const draft = ref("");
const ta = ref<HTMLTextAreaElement | null>(null);

function autoResize() {
  const el = ta.value;
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 176) + "px";
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    void onSubmit();
  }
}

async function onSubmit() {
  const text = draft.value.trim();
  if (!text || props.disabled) return;
  draft.value = "";
  await nextTick();
  autoResize();
  emit("send", text);
}

onMounted(() => autoResize());
</script>

