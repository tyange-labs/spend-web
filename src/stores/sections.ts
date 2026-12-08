import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { getSections } from "@/api/spend";
import type { SectionList } from "@/api/types";

/** 라우트 이름 → 그 화면을 보려면 켜져 있어야 하는 섹션(하나라도). */
const ROUTE_NEEDS: Record<string, string[]> = {
  dashboard: ["kpi", "calendar"],
  calendar: ["calendar"],
  analysis: ["analysis"],
  payments: ["payments"],
  checklist: ["checklist"],
};
/** 길을 잃었을 때 보낼 화면 순서 */
const LANDING = ["dashboard", "checklist", "payments", "analysis", "calendar", "settings"];

export const useSections = defineStore("sections", () => {
  const data = ref<SectionList | null>(null);
  const loaded = computed(() => data.value !== null);

  async function load() {
    data.value = await getSections();
  }
  const reset = () => { data.value = null; };

  const visible = (id: string) => data.value?.sections.find((s) => s.id === id)?.visible ?? false;
  const canEditPlan = computed(() => data.value?.can_edit_plan ?? false);

  /** 이 라우트를 볼 수 있는가 */
  function canOpen(name: string): boolean {
    if (name === "plan") return canEditPlan.value;
    if (name === "settings") return visible("history") || canEditPlan.value;
    const needs = ROUTE_NEEDS[name];
    return needs ? needs.some(visible) : true;
  }
  const landing = () => LANDING.find(canOpen) ?? null;

  return { data, loaded, load, reset, visible, canEditPlan, canOpen, landing };
});
