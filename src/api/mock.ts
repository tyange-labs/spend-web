import type { Limit, Plan, Spend } from "@/api/types";
import { cycleOf, eachDay, kstDate } from "@/lib/cycle";

/**
 * 서버 없이 화면을 볼 때 쓰는 **가짜** 데이터(`VITE_USE_MOCK=1`).
 * 실제 가계 수치는 저장소에 두지 않는다 — 여기 값은 모두 지어낸 것이다.
 */
const MERCHANTS: [string, string, number][] = [
  ["우리동네 편의점", "편의점", 3200], ["우리동네 편의점", "편의점", 5400], ["모카 커피", "커피", 4500], ["모카 커피", "커피", 3800],
  ["국수집", "외식", 9000], ["배달앱", "배달", 18000], ["약국", "의료", 3000], ["문구점", "기타", 2500], ["빵집", "외식", 6200], ["편의점 24", "편의점", 2100],
];

export function mockSpends(now: Date): Spend[] {
  const p = cycleOf(now);
  const today = (() => { const t = kstDate(now); return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`; })();
  const out: Spend[] = [];
  let id = 1;
  for (const [i, day] of eachDay(p.start, p.endExclusive).entries()) {
    if (day > today) break;
    const count = i % 4 === 3 ? 0 : 1 + (i % 3); // 결정적: 하루 0~3건
    for (let k = 0; k < count; k++) {
      const [merchant, category, base] = MERCHANTS[(i * 3 + k * 7) % MERCHANTS.length]!;
      const hh = String(8 + k * 4).padStart(2, "0");
      out.push({ spend_id: id++, spent_at: `${day}T${hh}:${String((i * 7 + k * 13) % 60).padStart(2, "0")}:00+09:00`, merchant, amount: base + ((i * 131 + k * 17) % 5) * 100, card: "체크카드", category });
    }
  }
  return out.reverse();
}

export const mockLimits: Limit[] = [
  { category: "편의점", monthly_limit: 100000 }, { category: "커피", monthly_limit: 70000 }, { category: "외식", monthly_limit: 80000 },
  { category: "배달", monthly_limit: 100000 }, { category: "의료", monthly_limit: 50000 }, { category: "기타", monthly_limit: 40000 },
];

export function mockPlan(now: Date): Plan {
  const t = kstDate(now);
  const day = (ahead: number) => new Date(Date.UTC(t.y, t.m - 1, t.d + ahead)).toISOString().slice(0, 10);
  return {
    cycle_start_day: 10, allowance_target: 400000, kept: 1_200_000, holding: 250_000,
    items: [
      { date: day(3), title: "월급 입금 · 일부 남김", amount: 1_200_000, kind: "income" },
      { date: day(8), title: "카드 결제", amount: -820_000, kind: "expense" },
      { date: day(13), title: "보험료", amount: -50_000, kind: "expense" },
      { date: day(18), title: "후원금", amount: -1_000, kind: "expense" },
    ],
    period_start: "2026-12-10", period_end: "2027-01-09", next_kept_note: "다음 주기 남기는 금액 700,000원(예시)",
  };
}
