"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { fetchJson } from "@/lib/queries";
import type { AppointmentStatus } from "@/types";

// Forward-only, same rule as the API
const nextSteps: Record<AppointmentStatus, { status: AppointmentStatus; label: string }[]> = {
  pending: [
    { status: "confirmed", label: "Confirm" },
    { status: "cancelled", label: "Cancel" },
  ],
  confirmed: [
    { status: "completed", label: "Complete" },
    { status: "cancelled", label: "Cancel" },
  ],
  completed: [],
  cancelled: [],
};

export function StatusActions({ id, status }: { id: string; status: AppointmentStatus }) {
  const router = useRouter();
  const change = useMutation({
    mutationFn: (next: AppointmentStatus) =>
      fetchJson(`/api/bookings/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      }),
    onSettled: () => router.refresh(),
  });

  return (
    <>
      {nextSteps[status].map((step) => (
        <button
          key={step.status}
          type="button"
          className="btn-outline"
          disabled={change.isPending}
          onClick={() => change.mutate(step.status)}
        >
          {step.label}
        </button>
      ))}
      {change.isError && (
        <p role="alert" className="text-red-800">
          {change.error.message}
        </p>
      )}
    </>
  );
}
