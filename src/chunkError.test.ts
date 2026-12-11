import { describe, expect, it } from "vitest";
import { isChunkLoadError, shouldReloadForChunk } from "@/lib/chunkError";

describe("배포 뒤 옛 화면 조각 오류", () => {
  it("브라우저별 메시지를 알아본다", () => {
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/SettingsPage-abc.js"))).toBe(true);
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new Error("error loading dynamically imported module"))).toBe(true);
    expect(isChunkLoadError(new Error("권한이 없어요"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
  it("15초 안에는 다시 불러오지 않는다", () => {
    expect(shouldReloadForChunk(1_000, null)).toBe(true);
    expect(shouldReloadForChunk(10_000, 1_000)).toBe(false);
    expect(shouldReloadForChunk(20_000, 1_000)).toBe(true);
  });
});
