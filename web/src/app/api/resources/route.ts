import { callApi, toResponse } from "@/lib/api";
import { withLogging } from "@/lib/logger";
import type { SlotPage } from "@/types";

// All slots, for the booking form
export const GET = withLogging(async (_request, _context, requestLog) =>
  toResponse(await callApi<SlotPage>("/resources?limit=100", { requestLog })),
);
