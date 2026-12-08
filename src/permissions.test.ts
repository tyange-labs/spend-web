import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { beforeEach, describe, expect, it } from "vitest";
import type { PermissionList } from "@/api/types";
import { canOpenRoute, landingRoute } from "@/lib/access";
import { usePermissions } from "@/stores/permissions";

const ALL = ["kpi:read", "calendar:spend", "calendar:income", "calendar:loan", "calendar:fixed", "calendar:card", "analysis:read", "payments:read", "checklist:read", "checklist:approve", "history:read", "plan:write"];
const list = (granted: string[]): PermissionList => ({ role: "partner", permissions: ALL.map((id) => ({ id, label: id, granted: granted.includes(id) })) });
const stub = { template: "<i/>" };
const mk = () => createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "dashboard", component: stub, meta: { requires: ["kpi:read", "calendar:spend", "calendar:income", "calendar:loan", "calendar:fixed", "calendar:card"] } },
    { path: "/calendar", name: "calendar", component: stub, meta: { requires: ["calendar:spend", "calendar:income", "calendar:loan", "calendar:fixed", "calendar:card"] } },
    { path: "/analysis", name: "analysis", component: stub, meta: { requires: ["analysis:read"] } },
    { path: "/payments", name: "payments", component: stub, meta: { requires: ["payments:read"] } },
    { path: "/checklist", name: "checklist", component: stub, meta: { requires: ["checklist:read"] } },
    { path: "/settings", name: "settings", component: stub, meta: { requires: ["history:read", "plan:write"] } },
    { path: "/plan", name: "plan", component: stub, meta: { requires: ["plan:write"] } },
    { path: "/open", name: "open", component: stub },
  ],
});

describe("permissions", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("can·canAny는 부여된 권한만 참이다", () => {
    const p = usePermissions();
    p.data = list(["calendar:loan"]);
    expect(p.can("calendar:loan")).toBe(true);
    expect(p.can("payments:read")).toBe(false);
    expect(p.can("없는:권한")).toBe(false);
    expect(p.canAny(["kpi:read", "calendar:loan"])).toBe(true);
    expect(p.canAny(["kpi:read"])).toBe(false);
    expect(p.canAny(undefined)).toBe(true);
  });
  it("체크리스트만 가진 파트너는 체크리스트로만 간다", () => {
    const p = usePermissions(); const r = mk();
    p.data = list(["checklist:read", "checklist:approve"]);
    expect(["dashboard", "analysis", "payments", "calendar", "settings", "plan"].some((n) => canOpenRoute(r, n))).toBe(false);
    expect(canOpenRoute(r, "checklist") && canOpenRoute(r, "open")).toBe(true);
    expect(landingRoute(r)).toBe("checklist");
  });
  it("원리금 층만 주면 대시보드·캘린더가 열리고 설정·계획은 여전히 막힌다", () => {
    const p = usePermissions(); const r = mk();
    p.data = list(["calendar:loan", "checklist:read"]);
    expect(canOpenRoute(r, "dashboard") && canOpenRoute(r, "calendar")).toBe(true);
    expect(canOpenRoute(r, "settings") || canOpenRoute(r, "plan")).toBe(false);
    expect(landingRoute(r)).toBe("dashboard");
  });
  it("변경 기록을 주면 설정은 열리지만 계획 편집은 plan:write가 있어야 한다", () => {
    const p = usePermissions(); const r = mk();
    p.data = list(["history:read"]);
    expect(canOpenRoute(r, "settings")).toBe(true);
    expect(canOpenRoute(r, "plan")).toBe(false);
    p.data = list(["plan:write"]);
    expect(canOpenRoute(r, "plan") && canOpenRoute(r, "settings")).toBe(true);
  });
  it("권한이 하나도 없으면 갈 곳이 없다", () => {
    const p = usePermissions(); const r = mk();
    p.data = list([]);
    expect(landingRoute(r)).toBeNull();
  });
});
