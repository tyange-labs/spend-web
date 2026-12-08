// 모션 기능 묶음. 레시피의 `m.*` 컴포넌트는 앱 최상단 `LazyMotion`에 기능이 들어 있어야 움직인다(없으면 initial 상태에서 멈춘다).
// 첫 화면을 그린 뒤에 따로 내려받는다(poketry-web과 같은 방식).
export { domMax } from "motion-v";
