"use client";

import { useState, type FormEvent } from "react";
import { formatSlotTime } from "@/lib/format";
import type { ClinicSlot, NewAppointment } from "@/types";

type Props = {
  slots: ClinicSlot[];
  initialSlotId?: string;
  pending: boolean;
  /** Message returned by the API, for example "Slot already taken" (409) */
  serverError?: string;
  onSubmit: (booking: NewAppointment) => void;
};

type Errors = { resourceId?: string; reason?: string };

export function BookingForm({ slots, initialSlotId = "", pending, serverError, onSubmit }: Props) {
  const [resourceId, setResourceId] = useState(initialSlotId);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    if (!resourceId) found.resourceId = "Choose a clinic slot.";
    if (reason.trim().length < 3) found.reason = "Write a reason of at least 3 characters.";
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit({ resourceId, reason: reason.trim() });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="panel space-y-4">
      <h2>Book an appointment</h2>

      {serverError && (
        <div role="alert" className="alert">
          <p className="font-semibold">Your appointment was not booked</p>
          <p>{serverError}</p>
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="slot" className="font-medium">
          Clinic slot
        </label>
        <select
          id="slot"
          value={resourceId}
          onChange={(e) => setResourceId(e.target.value)}
          aria-invalid={Boolean(errors.resourceId)}
          aria-describedby="slot-error"
          className="field"
        >
          <option value="">Choose a slot</option>
          {/* Taken slots stay selectable: the list can be out of date, so the API decides (409) */}
          {slots.map((slot) => (
            <option key={slot.id} value={slot.id}>
              {slot.doctor}, {formatSlotTime(slot)}
              {slot.available ? "" : " (taken)"}
            </option>
          ))}
        </select>
        <p id="slot-error" className="text-sm text-red-800">
          {errors.resourceId}
        </p>
      </div>

      <div className="space-y-1">
        <label htmlFor="reason" className="font-medium">
          Reason for visit
        </label>
        <input
          id="reason"
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby="reason-error"
          className="field"
        />
        <p id="reason-error" className="text-sm text-red-800">
          {errors.reason}
        </p>
      </div>

      <button className="btn w-full" disabled={pending}>
        {pending ? "Booking…" : "Book appointment"}
      </button>
    </form>
  );
}
