import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { StatusActions } from "@/components/status-actions";
import { StatusBadge } from "@/components/status-badge";
import { callApi } from "@/lib/api";
import { getLogin, isStaff } from "@/lib/auth";
import { formatSlotTime } from "@/lib/format";
import { requestLog } from "@/lib/logger";
import type { Appointment } from "@/types";

// SSR: private data that must be fresh on every visit
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage() {
  // Second role check on the server: do not rely only on the middleware
  const login = await getLogin();
  if (!login) redirect("/login?callbackUrl=/staff");
  if (!isStaff(login)) redirect("/forbidden");

  const result = await callApi<{ data: Appointment[] }>("/bookings", {
    token: login.accessToken,
    requestLog: requestLog(await headers()),
  });

  return (
    <div className="space-y-6">
      <h1>All appointments</h1>
      {!result.ok && (
        <p role="alert" className="alert">
          {result.message}
        </p>
      )}
      {result.ok && result.data.data.length === 0 && <p className="panel">No student has booked a slot yet.</p>}
      {result.ok && result.data.data.length > 0 && (
        <ul className="space-y-3">
          {result.data.data.map((booking) => (
            <li key={booking.id} className="panel flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">{booking.studentName}</p>
                {booking.resource && (
                  <p className="text-muted">
                    {booking.resource.doctor}, {formatSlotTime(booking.resource)}
                  </p>
                )}
                <p className="break-words">Reason: {booking.reason}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={booking.status} />
                <StatusActions id={booking.id} status={booking.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
