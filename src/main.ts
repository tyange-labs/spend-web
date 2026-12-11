import { createPinia } from "pinia";
import { createApp } from "vue";
import App from "@/App.vue";
import { prefetchRoutes, router } from "@/router";
import "@/assets/index.css";
import "vue-sonner/style.css";

createApp(App).use(createPinia()).use(router).mount("#app");
void router.isReady().then(prefetchRoutes);
