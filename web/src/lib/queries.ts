"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Appointment, ClinicSlot, NewAppointment, SlotPage } from "@/types";

const BOOKINGS = ["bookings"];
const SLOTS = ["slots"];

/** Fetches JSON from our own Route Handlers. The thrown error carries the API's message. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message ?? "The request failed. Please try again.");
  return body as T;
}

export const useBookings = () =>
  useQuery({ queryKey: BOOKINGS, queryFn: () => fetchJson<{ data: Appointment[] }>("/api/bookings").then((r) => r.data) });

export const useSlots = () =>
  useQuery({ queryKey: SLOTS, queryFn: () => fetchJson<SlotPage>("/api/resources").then((r) => r.data) });

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewAppointment) =>
      fetchJson<Appointment>("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),

    // Optimistic update: show the booking before the API answers
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: BOOKINGS });
      const previous = queryClient.getQueryData<Appointment[]>(BOOKINGS);
      const slot = queryClient.getQueryData<ClinicSlot[]>(SLOTS)?.find((s) => s.id === input.resourceId);
      const optimistic: Appointment = {
        id: `optimistic-${Date.now()}`,
        resourceId: input.resourceId,
        resource: slot ?? null,
        studentName: null,
        reason: input.reason,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<Appointment[]>(BOOKINGS, [optimistic, ...(previous ?? [])]);
      return { previous };
    },

    // Rollback: put back the list from before the booking
    onError: (_error, _input, context) => queryClient.setQueryData(BOOKINGS, context?.previous),

    // Either way, load the real data again
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: BOOKINGS }),
        queryClient.invalidateQueries({ queryKey: SLOTS }),
      ]),
  });
}
