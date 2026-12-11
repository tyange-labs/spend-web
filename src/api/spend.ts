import { data, USE_MOCK } from "@/api/client";
import { mockApprove, mockNotices, mockSpendable, mockRecommendations, mockReports, mockChecklist, mockLimits, mockPlan, mockSpends } from "@/api/mock";
import type { AuditEntry, Checklist, Limit, Notices, Spendable, PermissionList, Plan, Recommendations, ReportDetail, ReportSummary, Spend } from "@/api/types";
import type { Period } from "@/lib/cycle";

const delay = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150));

/** 기간 안의 결제(최신순). 서버가 `[from, to)`로 걸러서 준다. */
export const getSpends = (p: Period): Promise<Spend[]> =>
  USE_MOCK ? delay(mockSpends(new Date())) : data<{ spends: Spend[] }>(`/spend?from=${p.start}&to=${p.endExclusive}&limit=1000`).then((d) => d.spends);

export const getLimits = (): Promise<Limit[]> =>
  USE_MOCK ? delay(mockLimits) : data<{ limits: Limit[] }>("/spend/limits").then((d) => d.limits);

let mockSaved: Plan | null = null;

/** 서버에 저장된 돈 계획. 아직 없으면 null(화면은 일정 영역만 숨긴다). */
// 화면을 옮길 때마다 같은 계획을 또 받지 않게 잠깐(10초) 기억한다. 저장하면 바로 비운다.
let planCache: { at: number; p: Promise<Plan | null> } | null = null;
export const getPlan = (): Promise<Plan | null> => {
  if (USE_MOCK) return delay(mockSaved ?? mockPlan(new Date()));
  if (planCache && Date.now() - planCache.at < 10_000) return planCache.p;
  const p = data<{ plan: Plan | null }>("/spend/plan").then((d) => d.plan);
  planCache = { at: Date.now(), p };
  p.catch(() => { if (planCache?.p === p) planCache = null; });
  return p;
};

/** 돈 계획을 통째로 저장한다. 서버가 검증하고, 틀리면 `ApiError`(메시지 포함). */
export const putPlan = (plan: Plan): Promise<Plan | null> =>
  USE_MOCK ? delay((mockSaved = plan)) : data<{ plan: Plan | null }>("/spend/plan", { method: "PUT", body: plan }).then((d) => { planCache = null; return d.plan; });

/** 최근 변경 기록(최신순). 서버가 아직 이 API를 모르면 호출하는 쪽에서 빈 목록으로 처리한다. */
export const getAudit = (limit = 20): Promise<AuditEntry[]> =>
  USE_MOCK
    ? delay([{ audit_id: 1, at: "2026-12-07T09:12:00+09:00", actor: "키:와이프", action: "계획 저장", summary: "일정 4건, 주기 시작일 10일" }])
    : data<{ audit: AuditEntry[] }>(`/spend/audit?limit=${limit}`).then((d) => d.audit);

/** 출납 체크리스트: `from`~`to`(양 끝 포함, 실제 출금일 기준)의 회차와 승인 현황. */
export const getChecklist = (from: string, to: string): Promise<Checklist> =>
  USE_MOCK ? delay(mockChecklist(from, to)) : data<Checklist>(`/spend/checklist?from=${from}&to=${to}`);

/** 회차 하나에 내 승인을 남기거나 거둔다. 승인자로 등록된 키만 된다(아니면 403). */
export const setApproval = (key: string, approve: boolean): Promise<unknown> =>
  USE_MOCK ? delay(mockApprove(key, approve)) : data(`/spend/checklist/${approve ? "approve" : "unapprove"}`, { method: "POST", body: { key } });

const ALL_PERMISSIONS = ["reports:read", "budgets:read", "budgets:write", "kpi:read", "calendar:spend", "calendar:income", "calendar:loan", "calendar:fixed", "calendar:card", "analysis:read", "payments:read", "checklist:read", "checklist:approve", "history:read", "plan:write"];
/** 이 키가 가진 권한(`자원:동작`). 관리자·대시보드 키는 전부 true, 파트너는 관리자가 준 것만. */
export const getPermissions = (): Promise<PermissionList> =>
  USE_MOCK
    ? delay({ role: "admin", permissions: ALL_PERMISSIONS.map((id) => ({ id, label: id, granted: true })) })
    : data<PermissionList>("/spend/permissions");

/** 소비 평가 보고서 목록(주기 시작일 최신순). */
export const getReports = (): Promise<ReportSummary[]> =>
  USE_MOCK ? delay(mockReports().map(({ body: _b, ...r }) => r)) : data<{ reports: ReportSummary[] }>("/spend/reports").then((d) => d.reports);

export const getReport = (id: number): Promise<ReportDetail> =>
  USE_MOCK ? delay(mockReports().find((r) => r.report_id === id) ?? mockReports()[0]!) : data<ReportDetail>(`/spend/reports/${id}`);

/** 최근 90일 소비로 카테고리별 월 예산을 추천한다. */
export const getRecommendation = (): Promise<Recommendations> => (USE_MOCK ? delay(mockRecommendations()) : data<Recommendations>("/spend/budget-recommendation"));

/** 카테고리 예산(고정 금액)을 여러 개 한 번에 정한다. monthly_limit를 null로 주면 한도를 없앤다. */
export const putLimits = (limits: { category: string; monthly_limit: number | null }[]): Promise<{ limits: Limit[] }> =>
  USE_MOCK ? delay({ limits: [] }) : data<{ limits: Limit[] }>("/spend/limits", { method: "PUT", body: { limits } });

/** 메인 화면 알림: 주기 첫날의 보고서, 매월 1일의 예산 안내. */
export const getNotices = (): Promise<Notices> => (USE_MOCK ? delay(mockNotices()) : data<Notices>("/spend/notices"));

/** 재량 한 숫자(월 예산)를 정한다. null이면 없앤다. 목 모드에서는 저장하지 않고 성공만 돌려준다. */
export const putFlex = (flex: number | null): Promise<unknown> =>
  USE_MOCK ? delay({ flex_budget: flex }) : data("/spend/flex", { method: "PUT", body: { flex_budget: flex } });

/** 지금 쓸 수 있는 돈과 하루 한도. 돈 계획이 없거나 서버가 아직 모르면 null. */
export const getSpendable = (): Promise<Spendable | null> =>
  USE_MOCK ? delay(mockSpendable()) : data<Spendable | null>("/spend/spendable").catch(() => null);
