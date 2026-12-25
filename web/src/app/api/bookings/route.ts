import { revalidatePath } from "next/cache";
import { callApi, toResponse } from "@/lib/api";
import { getLogin } from "@/lib/auth";
import { withLogging } from "@/lib/logger";
import type { Appointment } from "@/types";

const unauthorized = () => Response.json({ message: "Please log in first" }, { status: 401 });

export const GET = withLogging(async (_request, _context, requestLog) => {
  const login = await getLogin();
  if (!login) return unauthorized();
  return toResponse(
    await callApi<{ data: Appointment[] }>("/bookings/mine", { token: login.accessToken, requestLog }),
  );
});

export const POST = withLogging(async (request, _context, requestLog) => {
  const login = await getLogin();
  if (!login) return unauthorized();

  const body = await request.json().catch(() => ({})); // the API answers 422 for an empty body
  const result = await callApi<Appointment>("/bookings", {
    method: "POST",
    body,
    token: login.accessToken,
    requestLog,
  });
  if (result.ok) revalidatePath(`/resources/${result.data.resourceId}`);
  return toResponse(result);
});
