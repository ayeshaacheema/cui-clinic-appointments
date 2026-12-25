import "server-only";
import pino from "pino";
import { CORRELATION_HEADER, resolveCorrelationId } from "./correlation";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info", base: { service: "clinic-web" } });

export type RequestLog = { log: pino.Logger; correlationId: string };

/** Logger for one request: every line it writes contains the request's correlation ID. */
export function requestLog(headers: Headers): RequestLog {
  const correlationId = resolveCorrelationId(headers.get(CORRELATION_HEADER));
  return { correlationId, log: logger.child({ correlationId }) };
}

/** Wraps a Route Handler so each request logs when it starts and when it ends. */
export function withLogging<Context>(
  handler: (request: Request, context: Context, requestLog: RequestLog) => Promise<Response>,
) {
  return async (request: Request, context: Context): Promise<Response> => {
    const ctx = requestLog(request.headers);
    const details = { method: request.method, path: new URL(request.url).pathname };
    const started = Date.now();
    ctx.log.info(details, "request received");
    try {
      const response = await handler(request, context, ctx);
      ctx.log.info({ ...details, status: response.status, durationMs: Date.now() - started }, "request completed");
      return response;
    } catch (err) {
      ctx.log.error({ ...details, err, durationMs: Date.now() - started }, "request failed");
      return Response.json({ message: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}
