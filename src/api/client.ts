import type { ApiResponse } from "@/api/types";

export const API_BASE = import.meta.env.VITE_API_BASE ?? "https://tyange.com/api/cms";
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "1";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let token: string | null = null;
let onUnauthorized: () => void = () => {};

export const setToken = (t: string | null) => { token = t; };
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

/** 서버 오류 본문(JSON이면 message, 아니면 글자 그대로)에서 사람이 읽을 문장 */
async function errorText(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try { return (JSON.parse(text) as { message?: string }).message ?? text; } catch { return text || res.statusText; }
}

export async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 401 && token) onUnauthorized();
  if (!res.ok) throw new ApiError(res.status, await errorText(res));
  return (await res.json()) as T;
}

/** `{status, data, message}` 봉투에서 data만 꺼낸다 */
export async function data<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const body = await request<ApiResponse<T>>(path, init);
  if (!body.status || body.data === null) throw new ApiError(500, body.message ?? "응답에 data가 없습니다.");
  return body.data;
}
