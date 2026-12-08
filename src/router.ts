import { createRouter, createWebHistory } from "vue-router";
import { useAuth } from "@/stores/auth";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "dashboard", component: () => import("@/pages/DashboardPage.vue") },
    { path: "/settings", name: "settings", component: () => import("@/pages/SettingsPage.vue") },
    { path: "/plan", name: "plan", component: () => import("@/pages/PlanPage.vue") },
    { path: "/login", name: "login", component: () => import("@/pages/LoginPage.vue"), meta: { public: true } },
  ],
});

router.beforeEach((to) => {
  const auth = useAuth();
  if (!to.meta.public && !auth.loggedIn) return { name: "login", query: { next: to.fullPath } };
  if (to.name === "login" && auth.loggedIn) return { name: "dashboard" };
});
