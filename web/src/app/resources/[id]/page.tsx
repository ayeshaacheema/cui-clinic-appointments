import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvailabilityBadge } from "@/components/resource-card";
import { callApi } from "@/lib/api";
import { formatSlotTime } from "@/lib/format";
import type { ClinicSlot } from "@/types";

// ISR: each page is built on its first visit, then refreshed at most every 60 seconds.
// Booking or cancelling a slot also refreshes its page at once (revalidatePath in the booking routes).
export const revalidate = 60;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ id: string }> };

async function getSlot({ params }: Props): Promise<ClinicSlot> {
  const { id } = await params;
  const result = await callApi<ClinicSlot>(`/resources/${encodeURIComponent(id)}`, { revalidate });
  if (result.ok) return result.data;
  if (result.status === 404) notFound();
  throw new Error(result.message); // shown by error.tsx, and never cached
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await getSlot(props)).doctor };
}

export default async function ResourcePage(props: Props) {
  const slot = await getSlot(props);
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/resources" className="link inline-block py-2">
        Back to all slots
      </Link>
      <article className="panel space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1>{slot.doctor}</h1>
          <AvailabilityBadge available={slot.available} />
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
          <dt className="text-muted">Clinic</dt>
          <dd>{slot.clinic}</dd>
          <dt className="text-muted">Time</dt>
          <dd>{formatSlotTime(slot)}</dd>
        </dl>
        {slot.available ? (
          <Link href={`/dashboard?slot=${slot.id}`} className="btn">
            Book this slot
          </Link>
        ) : (
          <p>Another student has this slot. Please choose a different time.</p>
        )}
      </article>
    </div>
  );
}
