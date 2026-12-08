import { data, USE_MOCK } from "@/api/client";
import { mockApprove, mockChecklist, mockLimits, mockPlan, mockSpends } from "@/api/mock";
import type { AuditEntry, Checklist, Limit, Plan, SectionList, Spend } from "@/api/types";
import type { Period } from "@/lib/cycle";

const delay = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150));

/** 기간 안의 결제(최신순). 서버가 `[from, to)`로 걸러서 준다. */
export const getSpends = (p: Period): Promise<Spend[]> =>
  USE_MOCK ? delay(mockSpends(new Date())) : data<{ spends: Spend[] }>(`/spend?from=${p.start}&to=${p.endExclusive}&limit=1000`).then((d) => d.spends);

export const getLimits = (): Promise<Limit[]> =>
  USE_MOCK ? delay(mockLimits) : data<{ limits: Limit[] }>("/spend/limits").then((d) => d.limits);

let mockSaved: Plan | null = null;

/** 서버에 저장된 돈 계획. 아직 없으면 null(화면은 일정 영역만 숨긴다). */
export const getPlan = (): Promise<Plan | null> =>
  USE_MOCK ? delay(mockSaved ?? mockPlan(new Date())) : data<{ plan: Plan | null }>("/spend/plan").then((d) => d.plan);

/** 돈 계획을 통째로 저장한다. 서버가 검증하고, 틀리면 `ApiError`(메시지 포함). */
export const putPlan = (plan: Plan): Promise<Plan | null> =>
  USE_MOCK ? delay((mockSaved = plan)) : data<{ plan: Plan | null }>("/spend/plan", { method: "PUT", body: plan }).then((d) => d.plan);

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

const ALL_SECTIONS = ["kpi", "calendar", "analysis", "payments", "checklist", "history"];
/** 이 키로 볼 수 있는 섹션. 관리자·대시보드 키는 전부 true, 파트너는 관리자가 켠 것만. */
export const getSections = (): Promise<SectionList> =>
  USE_MOCK
    ? delay({ role: "admin", can_edit_plan: true, sections: ALL_SECTIONS.map((id) => ({ id, label: id, visible: true })) })
    : data<SectionList>("/spend/sections");
