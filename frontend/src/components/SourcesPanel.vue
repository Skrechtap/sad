<template>
  <div
    v-if="hasContent"
    class="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/50"
  >
    <button
      type="button"
      class="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-800/60"
      :aria-expanded="open"
      @click="open = !open"
    >
      <svg
        class="h-4 w-4 shrink-0 text-slate-500 transition-transform"
        :class="open ? 'rotate-90' : ''"
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fill-rule="evenodd"
          d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
          clip-rule="evenodd"
        />
      </svg>
      <span>Источники</span>
      <span
        v-if="sourceCount"
        class="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
      >
        {{ sourceCount }}
      </span>
      <span class="ml-auto text-xs font-normal text-slate-500 dark:text-slate-400">
        {{ open ? "Свернуть" : "Развернуть" }}
      </span>
    </button>

    <div v-show="open" class="border-t border-slate-200 px-3 py-3 dark:border-slate-800">
      <section
        v-if="grounding?.retrieval"
        class="mb-3 rounded-lg bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-slate-800"
      >
        <div class="font-semibold text-slate-700 dark:text-slate-200">Прозрачность retrieval</div>
        <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-4">
          <div>
            <dt class="text-slate-500 dark:text-slate-400">Найдено</dt>
            <dd class="font-medium tabular-nums">{{ grounding.retrieval.totalRetrieved }}</dd>
          </div>
          <div>
            <dt class="text-slate-500 dark:text-slate-400">Выше порога</dt>
            <dd class="font-medium tabular-nums">{{ grounding.retrieval.aboveThreshold }}</dd>
          </div>
          <div>
            <dt class="text-slate-500 dark:text-slate-400">В промпте</dt>
            <dd class="font-medium tabular-nums">{{ grounding.retrieval.usedInPrompt }}</dd>
          </div>
          <div>
            <dt class="text-slate-500 dark:text-slate-400">Min score</dt>
            <dd class="font-medium tabular-nums">{{ formatScore(grounding.retrieval.minScore) }}</dd>
          </div>
        </dl>
        <p class="mt-2 text-slate-500 dark:text-slate-400">
          Статус:
          <span class="font-medium text-slate-700 dark:text-slate-300">{{ statusLabel }}</span>
          <span v-if="grounding.strict" class="ml-1 text-amber-600 dark:text-amber-400">· strict grounding</span>
        </p>
      </section>

      <ul v-if="sources?.length" class="space-y-2">
        <li
          v-for="src in sources"
          :key="`${src.sourcePath}-${src.chunkIndex}-${src.index}`"
          class="rounded-lg bg-white ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-slate-800"
        >
          <button
            type="button"
            class="flex w-full items-start gap-2 px-3 py-2.5 text-left"
            :aria-expanded="expandedChunk === src.index"
            @click="toggleChunk(src.index)"
          >
            <span
              class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {{ src.index }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium text-slate-900 dark:text-slate-100">{{ src.title }}</span>
              <span
                class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400"
              >
                <span class="inline-flex items-center gap-1">
                  <svg class="h-3.5 w-3.5 opacity-70" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      d="M4 3a2 2 0 00-2 2v1h16V5a2 2 0 00-2-2H4zm14 4H2v8a2 2 0 002 2h12a2 2 0 002-2V7zM9 9h2v6H9V9z"
                    />
                  </svg>
                  {{ src.sourcePath }}
                </span>
                <span>chunk {{ src.chunkIndex }}</span>
              </span>
            </span>
            <span
              class="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums"
              :class="confidenceClass(src.confidence)"
            >
              {{ formatScore(src.confidence) }}
            </span>
          </button>

          <div
            v-show="expandedChunk === src.index"
            class="border-t border-slate-100 px-3 pb-3 pt-2 dark:border-slate-800"
          >
            <dl class="mb-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
              <div v-if="src.modifiedAt">
                <dt class="text-slate-500">Изменён</dt>
                <dd class="text-slate-700 dark:text-slate-300">{{ formatDate(src.modifiedAt) }}</dd>
              </div>
              <div>
                <dt class="text-slate-500">В ответе</dt>
                <dd class="text-slate-700 dark:text-slate-300">{{ src.usedInPrompt ? "да" : "нет" }}</dd>
              </div>
              <div v-if="src.tags?.length" class="col-span-2 sm:col-span-1">
                <dt class="text-slate-500">Теги</dt>
                <dd class="flex flex-wrap gap-1">
                  <span
                    v-for="tag in src.tags"
                    :key="tag"
                    class="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {{ tag }}
                  </span>
                </dd>
              </div>
            </dl>
            <pre
              class="max-h-40 overflow-auto whitespace-pre-wrap rounded-md bg-slate-50 p-2 text-xs leading-relaxed text-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >{{ src.excerpt }}</pre>
          </div>
        </li>
      </ul>

      <section
        v-if="grounding?.retrieval?.excludedSample?.length"
        class="mt-3 rounded-lg border border-dashed border-slate-200 px-3 py-2 dark:border-slate-700"
      >
        <div class="text-xs font-semibold text-slate-600 dark:text-slate-400">Ниже порога релевантности</div>
        <ul class="mt-1.5 space-y-1">
          <li
            v-for="(hit, i) in grounding.retrieval.excludedSample"
            :key="`${hit.sourcePath}-${i}`"
            class="flex items-center justify-between gap-2 text-[11px]"
          >
            <span class="min-w-0 truncate font-mono text-slate-500">{{ hit.sourcePath }}</span>
            <span class="shrink-0 tabular-nums" :class="confidenceClass(hit.confidence)">{{
              formatScore(hit.confidence)
            }}</span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { GroundingInfo, SourceCitation } from "@/services/chatApi";

const props = defineProps<{
  sources?: SourceCitation[];
  grounding?: GroundingInfo;
}>();

const open = ref(false);
const expandedChunk = ref<number | null>(null);

const sourceCount = computed(() => props.sources?.length ?? 0);
const hasContent = computed(
  () => (props.sources?.length ?? 0) > 0 || !!props.grounding?.retrieval,
);

const statusLabel = computed(() => {
  switch (props.grounding?.status) {
    case "grounded":
      return "контекст из базы знаний";
    case "no_context":
      return "нет релевантного контекста";
    case "retrieval_unavailable":
      return "retrieval недоступен";
    default:
      return "—";
  }
});

function toggleChunk(index: number) {
  expandedChunk.value = expandedChunk.value === index ? null : index;
}

function formatScore(score: number): string {
  return `${Math.round(Math.max(0, Math.min(1, score)) * 100)}%`;
}

function confidenceClass(score: number): string {
  if (score >= 0.7) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  if (score >= 0.45) return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
  return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}
</script>