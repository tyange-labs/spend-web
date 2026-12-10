import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";

// 금액 표시 검사는 목(mock) 데이터(가짜 값)로 돌린다 — 실제 금액·서버·모델 호출 없음.
// 앱은 러너가 띄운다(이미 5174가 떠 있으면 그대로 쓴다).
export default {
  targets: [{
    engine: web(),
    app: {
      url: "http://localhost:5174",
      command: { executable: "bun", args: ["run", "dev", "--port", "5174", "--strictPort", "--bypass-lock"], env: { VITE_USE_MOCK: "1" }, reuseExisting: true, log: ".e2e/logs/app.log" },
    },
  }],
} satisfies E2EConfig;
