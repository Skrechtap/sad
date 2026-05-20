import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import ChatPage from "@/pages/ChatPage.vue";
import AccessDenied from "@/pages/AccessDenied.vue";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "chat",
      component: ChatPage,
      meta: { requiresCorporateAuth: true },
    },
    {
      path: "/access-denied",
      name: "access-denied",
      component: AccessDenied,
    },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();

  if (to.name === "access-denied") return true;

  if (!auth.checked) {
    await auth.bootstrap();
  }

  if (!auth.isAuthorized) {
    return { name: "access-denied" };
  }

  return true;
});
