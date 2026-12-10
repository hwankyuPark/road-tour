// 모든 응답 모양을 통일해요: 성공 { ok: true, data }, 실패 { ok: false, message }
export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

export function success<T>(data: T): ApiResponse<T> {
  return { ok: true, data };
}

export function fail(message: string): ApiResponse<never> {
  return { ok: false, message };
}
