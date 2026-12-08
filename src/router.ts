import { createRouter, createWebHistory } from "vue-router";
import { useAuth } from "@/stores/auth";

export const router = createRouter({
  history: createWebHistory(),
  // 화면을 옮기면 맨 위에서 시작한다(뒤로 가기는 브라우저가 기억한 위치로).
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0, left: 0 },
  routes: [
    { path: "/", name: "dashboard", component: () => import("@/pages/DashboardPage.vue") },
    { path: "/payments", name: "payments", component: () => import("@/pages/PaymentsPage.vue") },
    { path: "/calendar", name: "calendar", component: () => import("@/pages/CalendarPage.vue") },
    { path: "/checklist", name: "checklist", component: () => import("@/pages/ChecklistPage.vue") },
    { path: "/analysis", name: "analysis", component: () => import("@/pages/AnalysisPage.vue") },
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
