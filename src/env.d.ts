/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API 주소. 기본 https://tyange.com/api/cms */
  readonly VITE_API_BASE?: string;
  /** "1"이면 서버 없이 가짜 데이터로 화면을 띄운다(개발·시안 확인용) */
  readonly VITE_USE_MOCK?: string;
}
