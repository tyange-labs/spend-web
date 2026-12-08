import { createRouter, createWebHistory } from "vue-router";
import { useAuth } from "@/stores/auth";
import { useSections } from "@/stores/sections";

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
    { path: "/no-access", name: "no-access", component: () => import("@/pages/NoAccessPage.vue") },
    { path: "/login", name: "login", component: () => import("@/pages/LoginPage.vue"), meta: { public: true } },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuth();
  if (!to.meta.public && !auth.loggedIn) return { name: "login", query: { next: to.fullPath } };
  if (to.name === "login") return auth.loggedIn ? { name: "dashboard" } : undefined;
  if (to.meta.public || !auth.loggedIn) return;
  // 로그인한 뒤에는 이 키로 볼 수 있는 섹션을 알아야 어느 화면이든 열 수 있다. 관리자가 끈 화면은 볼 수 있는 첫 화면으로 보낸다.
  const sections = useSections();
  if (!sections.loaded) {
    try { await sections.load(); } catch { return; /* 서버가 안 받으면 화면이 오류를 보여 준다 */ }
  }
  if (to.name === "no-access") return;
  const name = String(to.name ?? "");
  if (sections.canOpen(name)) return;
  const next = sections.landing();
  return next && next !== name ? { name: next } : { name: "no-access" };
});
