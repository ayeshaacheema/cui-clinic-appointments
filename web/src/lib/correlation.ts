export const CORRELATION_HEADER = "x-correlation-id";

/** Keeps the caller's ID when it is safe to log, otherwise creates a new one. */
export function resolveCorrelationId(incoming: string | null): string {
  return incoming && /^[\w.-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
}
