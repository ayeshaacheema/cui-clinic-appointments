import Link from "next/link";
import { formatSlotTime } from "@/lib/format";
import type { ClinicSlot } from "@/types";

export function AvailabilityBadge({ available }: { available: boolean }) {
  return (
    <span
      className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${
        available ? "bg-green-100 text-green-900" : "bg-slate-200 text-slate-800"
      }`}
    >
      {available ? "Available" : "Taken"}
    </span>
  );
}

export function ResourceCard({ slot }: { slot: ClinicSlot }) {
  return (
    <article className="panel flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg">{slot.doctor}</h2>
        <AvailabilityBadge available={slot.available} />
      </div>
      <p className="text-muted">{slot.clinic}</p>
      <p>{formatSlotTime(slot)}</p>
      <Link href={`/resources/${slot.id}`} className="link mt-auto self-start py-2">
        View slot<span className="sr-only"> of {slot.doctor}</span>
      </Link>
    </article>
  );
}
