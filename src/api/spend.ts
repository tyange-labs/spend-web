import { data, USE_MOCK } from "@/api/client";
import { mockLimits, mockPlan, mockSpends } from "@/api/mock";
import type { Limit, Plan, Spend } from "@/api/types";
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
