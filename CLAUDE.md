# spend-web

소비 한도 알림 시스템(tyange-cms-api `src/spend.rs`·`spend_api.rs`)의 대시보드. Vue 3.5(`~3.5.47` 고정, 공식 LTS 지정은 없어 최신 안정판 3.5.x) + TypeScript + Vite 8 + Tailwind 4 + **shadcn-vue**(Reka UI), 런타임·패키지 관리 **Bun**.
같은 구성의 `poketry-web`을 따른다(정적 SPA, nginx 정적 서빙·SPA 폴백, `main` 푸시 → GitHub Actions 배포, PR은 빌드만).

- **개인 금융 수치는 이 저장소에 두지 않는다.** 금액·계좌·가맹점 내역은 서버 DB에만 있고 화면은 API로 받아 그린다. 목업·테스트 데이터(`src/api/mock.ts`, `logic.test.ts`)의
  값은 전부 지어낸 것이다. 실제 계획(남기는 금액·보유금·일정)은 서버의 `GET/PUT /spend/plan`에 저장한다.
- 명령: `bun run dev`(운영 API를 본다. 운영 CORS는 `http://localhost:5173`만 허용하므로 포트를 바꾸지 않는다), `bun run test`(vitest), `bun run build`(`vue-tsc -b && vite build`).
  서버 없이 화면만 보려면 `VITE_USE_MOCK=1 bun run dev`(가짜 데이터, 로그인 건너뜀). API 주소는 `VITE_API_BASE`(기본 `https://tyange.com/api/cms`).
- 계산은 `src/lib/`(순수 함수, `src/logic.test.ts`가 고정): `cycle.ts`(월급일 기준 주기·달력 월·주 시작, 모두 KST 날짜 문자열), `aggregate.ts`(기간 필터·카테고리·일별·천장),
  `format.ts`(원 표기, 한도 단계 — **서버와 같은 80%/100% 정수 비교**). 화면은 `src/useDashboard.ts`가 불러와 묶고, `src/components/dashboard/`가 그린다.
  기간은 `[start, endExclusive)`(끝 날짜 미포함)다. 천장 = 남기는 금액 + 보유금 − 기간 안의 지출 일정.
- 인증: `POST /login` → JWT를 `localStorage('spend.token')`에 두고 `Authorization: Bearer`로 보낸다. 401이면 자동 로그아웃. 서버 API는 admin만 쓴다.
- API 계약(`src/api/types.ts`)을 바꾸면 서버 `src/spend_api.rs`와 같이 고친다: `GET /spend?from&to&limit`(결제 목록), `GET /spend/limits`, `GET /spend/plan`, `PUT /spend/plan`, 기존 `GET /spend/summary`.
- `src/components/ui/`는 shadcn-vue CLI가 복사한 파일이다(`bun x --bun shadcn-vue@latest add <이름>`). 고치면 CLI 업데이트 때 덮어쓸 수 있으니 고친 곳은 아래에 적는다.
  - `progress/Progress.vue`: 한도 단계 색을 위해 `indicatorClass` 속성을 더했다.
  - 생성기가 `from "cn"`으로 쓴 import를 모두 `@/lib/utils`로 바꿨다(없는 패키지 `cn`을 가져오게 됨). 새 컴포넌트를 추가한 뒤에는 `grep -r 'from "cn"' src`로 확인하고 같게 바꾼다.
- TS 6: `baseUrl`은 쓰지 않는다(`paths`만). `erasableSyntaxOnly`라 클래스 생성자 매개변수 속성(`constructor(public x)`)은 못 쓴다.

## 차트 (Unovis)
- 차트는 **Unovis**(`@unovis/ts`·`@unovis/vue`)를 shadcn-vue `chart` 부품(`src/components/ui/chart/`, `bun x --bun shadcn-vue@latest add chart`)으로 쓴다. CLI가 만든 `from "cn"`은 `@/lib/utils`로 바꾸고 `bun remove cn` 한다(이전 컴포넌트와 같은 함정).
- 일별 지출은 `src/components/dashboard/DailyBars.vue`. 막대 클릭으로 날을 고르고(`events`), 툴팁은 `triggers`. **막대 색 함수는 선택이 바뀔 때 새 함수여야 다시 칠해진다**(computed로 만든다). 눈금 글자는 컨테이너가 `!important`로 색을 정해서, 선택한 날짜 강조는 그려진 뒤 `style.setProperty(..., "important")`로 덮어쓴다.
