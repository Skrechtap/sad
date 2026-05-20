<template>
  <div
    class="flex min-h-full flex-col items-center justify-center bg-slate-50 px-6 dark:bg-slate-950"
    role="main"
  >
    <div
      class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-soft-md dark:border-slate-800 dark:bg-slate-950"
    >
      <div
        class="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2">
          <path
            stroke-linecap="round"
            d="M12 9v4m0 4h.01M5 19h14a2 2 0 0 0 1.73-3l-7-12a2 2 0 0 0-3.46 0l-7 12A2 2 0 0 0 5 19z"
          />
        </svg>
      </div>

      <h1 class="mt-6 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        Access denied
      </h1>

      <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        This application is available only to authenticated users on the corporate network. Sign in
        through your organization SSO and try again.
      </p>

      <p class="mt-4 text-xs text-slate-500">
        If you believe this is an error, contact your IT administrator.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts"></script>
