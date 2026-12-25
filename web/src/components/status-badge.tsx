import type { AppointmentStatus } from "@/types";

const colors: Record<AppointmentStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-blue-100 text-blue-900",
  completed: "bg-green-100 text-green-900",
  cancelled: "bg-slate-200 text-slate-800",
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <span className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${colors[status]}`}>{status}</span>;
}
