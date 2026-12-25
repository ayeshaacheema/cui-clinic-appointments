"use client";

import { useSearchParams } from "next/navigation";
import { formatSlotTime } from "@/lib/format";
import { useBookings, useCreateBooking, useSlots } from "@/lib/queries";
import { BookingForm } from "./booking-form";
import { StatusBadge } from "./status-badge";

export function Dashboard() {
  const initialSlotId = useSearchParams().get("slot") ?? undefined;
  const slots = useSlots();
  const createBooking = useCreateBooking();

  return (
    <div className="grid items-start gap-6 md:grid-cols-[1fr_22rem]">
      <section aria-labelledby="my-bookings" className="space-y-4">
        <h2 id="my-bookings">Booked appointments</h2>
        <BookingList />
      </section>

      {slots.isPending && <p role="status">Loading clinic slots…</p>}
      {slots.isError && <LoadError message={slots.error.message} onRetry={() => slots.refetch()} />}
      {slots.data && (
        <BookingForm
          slots={slots.data}
          initialSlotId={initialSlotId}
          pending={createBooking.isPending}
          serverError={createBooking.error?.message}
          onSubmit={(booking) => createBooking.mutate(booking)}
        />
      )}
    </div>
  );
}

function BookingList() {
  const { data, error, isPending, isError, refetch } = useBookings();

  if (isPending) return <p role="status">Loading your appointments…</p>;
  if (isError) return <LoadError message={error.message} onRetry={() => refetch()} />;
  if (data.length === 0) return <p className="panel">You have no appointments yet. Book your first one here.</p>;

  return (
    <ul aria-labelledby="my-bookings" className="space-y-3">
      {data.map((booking) => (
        <li key={booking.id} className="panel flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="font-semibold">{booking.resource?.doctor ?? "Clinic slot"}</p>
            {booking.resource && (
              <p className="text-muted">
                {booking.resource.clinic}, {formatSlotTime(booking.resource)}
              </p>
            )}
            <p className="break-words">Reason: {booking.reason}</p>
          </div>
          <StatusBadge status={booking.status} />
        </li>
      ))}
    </ul>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="alert space-y-3">
      <p>{message}</p>
      <button type="button" className="btn-outline" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
