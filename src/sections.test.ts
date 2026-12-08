import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import type { SectionList } from "@/api/types";
import { useSections } from "@/stores/sections";

const list = (on: string[], canEditPlan: boolean): SectionList => ({
  role: canEditPlan ? "admin" : "partner",
  can_edit_plan: canEditPlan,
  sections: ["kpi", "calendar", "analysis", "payments", "checklist", "history"].map((id) => ({ id, label: id, visible: on.includes(id) })),
});

describe("sections store", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("체크리스트만 켜진 파트너는 체크리스트로만 간다", () => {
    const s = useSections();
    s.data = list(["checklist"], false);
    expect(s.canOpen("checklist")).toBe(true);
    expect(["dashboard", "analysis", "payments", "calendar", "settings", "plan"].some(s.canOpen)).toBe(false);
    expect(s.landing()).toBe("checklist");
  });
  it("캘린더를 켜면 대시보드가 열리고 설정·계획은 여전히 막힌다", () => {
    const s = useSections();
    s.data = list(["calendar", "checklist"], false);
    expect(s.canOpen("dashboard") && s.canOpen("calendar")).toBe(true);
    expect(s.canOpen("settings") || s.canOpen("plan")).toBe(false);
    expect(s.landing()).toBe("dashboard");
  });
  it("변경 기록을 켜면 설정이 열리지만 계획 편집은 안 된다", () => {
    const s = useSections();
    s.data = list(["history"], false);
    expect(s.canOpen("settings")).toBe(true);
    expect(s.canOpen("plan")).toBe(false);
  });
  it("관리자는 전부 열린다", () => {
    const s = useSections();
    s.data = list(["kpi", "calendar", "analysis", "payments", "checklist", "history"], true);
    expect(["dashboard", "calendar", "analysis", "payments", "checklist", "settings", "plan"].every(s.canOpen)).toBe(true);
  });
  it("아무것도 없으면 갈 곳이 없다", () => {
    const s = useSections();
    s.data = list([], false);
    expect(s.landing()).toBeNull();
  });
});
