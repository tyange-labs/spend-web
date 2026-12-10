import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { getChecklist, getReports } from "@/api/spend";
import { monthRange } from "@/lib/checklist";
import { kstDate } from "@/lib/cycle";
import { usePermissions } from "@/stores/permissions";

/**
 * 헤더 아이콘의 점(뱃지). 알림 자체를 만들지 않고 "이미 있는 데이터에서 계산"한다.
 *  - 분석: 아직 열어 보지 않은 평가 보고서가 있다. 본 보고서 번호는 이 기기(localStorage)에 둔다.
 *  - 출납: 오늘까지 왔는데 확인 안 된 원리금 출납이 있다. 서버 상태 그대로라 기기 사이가 항상 같다.
 * 가져오기는 한 번(30초 안엔 다시 안 부름) — 헤더가 화면마다 새로 떠도 요청이 늘지 않는다.
 */
const KEY = "seen-reports";
const TTL_MS = 30_000;
const pad = (n: number) => String(n).padStart(2, "0");

const readSeen = (): Set<number> | null => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? new Set(JSON.parse(raw) as number[]) : null;
  } catch { return null; }
};
const writeSeen = (s: Set<number>) => { try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* 저장 못 해도 이번 화면에선 동작 */ } };

export const useBadges = defineStore("badges", () => {
  const perms = usePermissions();
  const reportIds = ref<number[]>([]);
  const seen = ref<Set<number>>(readSeen() ?? new Set());
  const openChecks = ref(0);
  let fetchedAt = 0;
  let inflight: Promise<void> | null = null;

  const unseenReports = computed(() => reportIds.value.filter((id) => !seen.value.has(id)));
  const analysis = computed(() => unseenReports.value.length > 0);
  const checklist = computed(() => openChecks.value > 0);
  const isUnseen = (id: number) => !seen.value.has(id);

  async function loadReports() {
    if (!perms.can("reports:read")) { reportIds.value = []; return; }
    const ids = (await getReports()).map((r) => r.report_id);
    reportIds.value = ids;
    // 처음 쓰는 기기: 가장 최근 하나만 안 본 것으로 두고 옛 보고서는 본 것으로 친다(예전 것까지 한꺼번에 뜨지 않게).
    if (readSeen() === null && ids.length) {
      const latest = Math.max(...ids);
      seen.value = new Set(ids.filter((id) => id !== latest));
      writeSeen(seen.value);
    }
  }
  async function loadChecks() {
    if (!perms.can("checklist:read")) { openChecks.value = 0; return; }
    const t = kstDate(new Date());
    const today = `${t.y}-${pad(t.m)}-${pad(t.d)}`;
    const prev = monthRange(`${t.m === 1 ? t.y - 1 : t.y}-${pad(t.m === 1 ? 12 : t.m - 1)}`);
    const cur = monthRange(`${t.y}-${pad(t.m)}`);
    const list = await getChecklist(prev.from, cur.to);
    openChecks.value = list.items.filter((i) => !i.confirmed && i.actual <= today).length;
  }

  /** 뱃지 갱신. `force`는 승인처럼 바로 반영해야 할 때. */
  function refresh(force = false): Promise<void> {
    if (inflight) return inflight;
    if (!force && Date.now() - fetchedAt < TTL_MS) return Promise.resolve();
    inflight = Promise.allSettled([loadReports(), loadChecks()]).then(() => { fetchedAt = Date.now(); }).finally(() => { inflight = null; });
    return inflight;
  }
  /** 보고서를 열었다. */
  function markSeen(id: number) {
    if (seen.value.has(id)) return;
    seen.value = new Set([...seen.value, id]);
    writeSeen(seen.value);
  }
  return { analysis, checklist, isUnseen, refresh, markSeen };
});
