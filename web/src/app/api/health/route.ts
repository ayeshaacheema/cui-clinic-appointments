import { callApi } from "@/lib/api";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const GET = withLogging(async (_request, _context, requestLog) => {
  const { ok: apiIsUp } = await callApi("/resources?limit=1", { requestLog, timeoutMs: 5_000 });
  return Response.json(
    {
      status: apiIsUp ? "ok" : "unhealthy",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: { api: apiIsUp ? "up" : "down" },
    },
    { status: apiIsUp ? 200 : 503 },
  );
});
