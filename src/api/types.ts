/** 서버(tyange-cms-api) 응답 모양. 응답 모양을 바꾸면 서버 `src/spend_api.rs`와 같이 고친다. */
export interface ApiResponse<T> {
  status: boolean;
  data: T | null;
  message: string | null;
}

export interface Spend {
  spend_id: number;
  /** KST 오프셋이 붙은 ISO. 예: 2026-12-07T15:43:00+09:00 */
  spent_at: string;
  merchant: string;
  amount: number;
  card: string;
  category: string;
}

export interface Limit {
  category: string;
  monthly_limit: number;
}

/** 일정 한 줄. `expense`는 가용 금액에서 빼는 지출, `info`는 알림용. */
export interface PlanItem {
  date: string; // YYYY-MM-DD
  title: string;
  amount: number; // 입금 +, 지출 -
  kind: "expense" | "income" | "info";
  /** 매월 반복이면 "monthly". 없으면 한 번만. */
  repeat?: "monthly" | null;
  /** 실제 날짜의 며칠 전에 텔레그램으로 알릴지(예: [3, 1]). 없으면 알리지 않는다. */
  remind_days?: number[] | null;
  /** 영업일 보정: next = 비영업일이면 다음 영업일(출금), prev = 이전 영업일(급여). 알림 날짜 계산에만 쓴다. */
  bizday?: "next" | "prev" | null;
  /** 입금해야 할 계좌(`은행명 계좌번호`). 알림 메시지에 복사하기 쉽게 실린다. 화면에서는 고치지 않고 저장 때 그대로 둔다. */
  pay_to?: string | null;
  /** 출납 체크리스트에 올릴지(반드시 내야 하는 돈). 켜면 회차마다 승인을 모은다. */
  checklist?: boolean | null;
  /** 캘린더에서 보일 층. 비우면 종류·제목으로 추정한다. 표시 전용(잔액 계산 무관). */
  layer?: "income" | "loan" | "fixed" | "card" | null;
  /** 이미 카드대금 안에 들어 있는 항목(예: 카드 할부). 고정비용 합에는 더하지만 캘린더에서는 숨긴다. */
  in_card?: boolean | null;
  /** 이 항목이 포함돼 있는 카드대금(부모)의 이름. 있으면 자식 항목이다(캘린더에서 숨기고 예산 화면은 부모 아래에 묶는다). */
  parent?: string | null;
}

export interface CheckApproval {
  label: string;
  /** 승인한 시각(KST ISO). 아직이면 null */
  at: string | null;
}

export interface CheckItem {
  /** 회차 키(승인·취소 때 그대로 보낸다) */
  key: string;
  title: string;
  amount: number;
  /** 일정에 적힌 날짜 */
  nominal: string;
  /** 영업일 보정 뒤 실제 날짜 */
  actual: string;
  pay_to: string | null;
  approvals: CheckApproval[];
  confirmed: boolean;
  approved_by_me: boolean;
}

export interface Checklist {
  items: CheckItem[];
  can_approve: boolean;
  me: string | null;
  /** true면 한 사람이 체크만 하는 단순 방식(approvals 없음, confirmed = 체크됨) */
  simple?: boolean;
}

/** 서버가 남긴 변경 기록 한 줄. 금액 같은 값은 싣지 않는다. */
export interface AuditEntry {
  audit_id: number;
  at: string;
  actor: string;
  action: string;
  summary: string;
}

/** 사용자가 정한 돈 계획(서버 DB에 저장). 금액은 저장소가 아니라 서버에만 둔다. */
export interface Plan {
  cycle_start_day: number;
  allowance_target: number;
  kept: number;
  holding: number;
  items: PlanItem[];
  next_kept_note?: string;
  /** 대시보드가 보여 줄 기간(양 끝 포함). 함께 있거나 함께 없다. */
  period_start?: string | null;
  period_end?: string | null;
  /** `kept`를 센 시각(KST ISO). 있으면 kept는 그때의 잔액이고 그 이후의 결제·일정만 반영한다. */
  balance_at?: string | null;
}

export interface LoginResponse {
  access_token: string;
  user_role: string;
}

export interface PermissionItem {
  /** `자원:동작` — kpi:read · calendar:spend|income|loan|fixed|card · analysis:read · payments:read · checklist:read · checklist:approve · history:read · plan:write */
  id: string;
  label: string;
  /** 이 키가 가졌는지(관리자·대시보드 키는 전부 true) */
  granted: boolean;
}

export interface PermissionList {
  role: string;
  permissions: PermissionItem[];
}

export interface ReportSummary {
  report_id: number;
  cycle_start: string;
  cycle_end: string;
  title: string;
  created_at: string;
}

export interface ReportDetail extends ReportSummary {
  /** 평가 본문(마크다운) */
  body: string;
}

export interface RecommendationItem {
  category: string;
  /** 최근 기간의 월 환산 평균(원) */
  average_monthly: number;
  /** 추천 월 예산(평균 + 10% 여유, 5,000원 단위 올림). 평균이 0이면 0 */
  suggested: number;
  current_limit: number | null;
}

export interface Recommendations {
  window_start: string;
  window_end: string;
  /** 기준 기간 중 데이터가 덮는 날수 */
  covered_days: number;
  items: RecommendationItem[];
  /** 추천 예비비(카테고리 추천 합의 10%) */
  reserve_suggested: number;
  reserve_current: number | null;
  /** 필수(보호) 카테고리 이름들. 그 밖은 재량(한 숫자). 서버가 아직 모르면 없다 → 기본값을 쓴다. */
  essential?: string[];
  /** 재량 한 숫자(월 예산) */
  flex_current?: number | null;
}

/** 지금 쓸 수 있는 돈 = min(안전 잔액 − 필수 남은 한도, 재량 남은 한도). 서버 `GET /spend/spendable`. */
export interface Spendable {
  flex_budget: number | null;
  flex_spent: number;
  flex_left: number | null;
  essential_left: number;
  safe: number;
  cash_free: number;
  spendable: number;
  days_left: number;
  /** 하루 재량 한도 */
  per_day: number;
}

export interface Notices {
  /** 주기 첫날이면 직전 주기 평가 보고서 */
  report: { report_id: number; title: string; cycle_start: string; cycle_end: string } | null;
  /** 매월 1일이면 true */
  budget: boolean;
}
