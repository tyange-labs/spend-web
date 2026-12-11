/**
 * 배포 뒤에도 열려 있던 탭은 옛 화면 조각(chunk) 주소를 들고 있다. 새 배포가 옛 조각 파일을 지우므로 화면을 옮길 때 불러오기가 실패하고,
 * 라우터는 조용히 이동을 멈춘다("버튼을 눌러도 이동을 안 한다"). 이 오류를 알아보면 새 화면으로 한 번 다시 불러와 해결한다.
 */
export const isChunkLoadError = (e: unknown): boolean =>
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(String((e as { message?: unknown } | null)?.message ?? e));

/** 같은 주소로 짧은 시간 안에 두 번 다시 불러오지 않는다(서버가 정말 죽었을 때의 무한 새로고침 방지). */
export function shouldReloadForChunk(now: number, last: number | null, windowMs = 15_000): boolean {
  return last === null || now - last > windowMs;
}
