import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { fetchAuthSession } from "@/services/authApi";
import { HttpError } from "@/services/http";

export const useAuthStore = defineStore("auth", () => {
  const checked = ref(false);
  const authorized = ref(false);
  const username = ref<string | null>(null);
  const email = ref<string | null>(null);
  const groups = ref<string[]>([]);
  const loading = ref(false);

  const isAuthorized = computed(() => authorized.value);
  const displayName = computed(() => username.value ?? email.value ?? "User");

  async function bootstrap(): Promise<void> {
    if (loading.value) return;
    loading.value = true;
    try {
      const session = await fetchAuthSession();
      authorized.value = session.authenticated;
      username.value = session.user.username;
      email.value = session.user.email;
      groups.value = session.user.groups ?? [];
    } catch (e) {
      if (e instanceof HttpError && e.status === 403) {
        authorized.value = false;
        username.value = null;
        email.value = null;
        groups.value = [];
      } else {
        throw e;
      }
    } finally {
      checked.value = true;
      loading.value = false;
    }
  }

  function deny() {
    authorized.value = false;
    checked.value = true;
  }

  return {
    checked,
    authorized,
    username,
    email,
    groups,
    loading,
    isAuthorized,
    displayName,
    bootstrap,
    deny,
  };
});
