import "server-only";
import type { RequestLog } from "./logger";
import { CORRELATION_HEADER } from "./correlation";

type Options = {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  token?: string;
  requestLog?: RequestLog;
  timeoutMs?: number;
  /** ISR: cache the response for this many seconds. Without it the response is never cached. */
  revalidate?: number;
};

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; message: string };

/** The only place that talks to the booking API. A network failure is returned as a 503. */
export async function callApi<T>(path: string, options: Options = {}): Promise<ApiResult<T>> {
  const { method = "GET", body, token, requestLog, timeoutMs = 15_000, revalidate } = options;
  const started = Date.now();
  let result: ApiResult<T>;

  try {
    if (!process.env.API_BASE_URL) throw new Error("API_BASE_URL is not set");
    const base = process.env.API_BASE_URL.replace(/\/+$/, "");
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(requestLog && { [CORRELATION_HEADER]: requestLog.correlationId }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      ...(revalidate === undefined ? { cache: "no-store" as const } : { next: { revalidate } }),
    });
    const json = await response.json();
    result = response.ok
      ? { ok: true, status: response.status, data: json as T }
      : { ok: false, status: response.status, message: json.message ?? "The request failed" };
  } catch (err) {
    requestLog?.log.error({ err, path }, "booking api unreachable");
    return { ok: false, status: 503, message: "The booking service is not available right now. Please try again." };
  }

  requestLog?.log.info({ method, path, status: result.status, durationMs: Date.now() - started }, "booking api called");
  return result;
}

/** Sends an API result to the browser with the same status and message. */
export function toResponse<T>(result: ApiResult<T>): Response {
  return Response.json(result.ok ? result.data : { message: result.message }, { status: result.status });
}
