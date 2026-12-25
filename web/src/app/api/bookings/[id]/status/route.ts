import { revalidatePath } from "next/cache";
import { callApi, toResponse } from "@/lib/api";
import { getLogin, isStaff } from "@/lib/auth";
import { withLogging } from "@/lib/logger";
import type { Appointment } from "@/types";

type Context = { params: Promise<{ id: string }> };

export const PATCH = withLogging<Context>(async (request, { params }, requestLog) => {
  // The middleware does not cover this route, so the role is checked here
  const login = await getLogin();
  if (!login) return Response.json({ message: "Please log in first" }, { status: 401 });
  if (!isStaff(login)) return Response.json({ message: "Only staff can change a status" }, { status: 403 });

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const result = await callApi<Appointment>(`/bookings/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body,
    token: login.accessToken,
    requestLog,
  });
  if (result.ok) revalidatePath(`/resources/${result.data.resourceId}`);
  return toResponse(result);
});
