import { createApp } from "vue";
import { createPinia } from "pinia";
import { router } from "@/router";
import App from "@/App.vue";
import { http } from "@/services/http";
import { useAuthStore } from "@/stores/auth";

import "@/styles/tailwind.css";
import "@/styles/markdown.css";
import "@/styles/hljs.css";

http.setOnForbidden(() => {
  const auth = useAuthStore();
  auth.deny();
  if (router.currentRoute.value.name !== "access-denied") {
    void router.replace({ name: "access-denied" });
  }
});

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.mount("#app");
