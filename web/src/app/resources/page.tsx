import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ResourceCard } from "@/components/resource-card";
import { callApi } from "@/lib/api";
import { requestLog } from "@/lib/logger";
import type { SlotPage } from "@/types";

// SSR: rendered for every request, never cached
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Clinic slots" };

const PAGE_SIZE = 6;
const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value) ?? "";

type Props = { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> };

export default async function ResourcesPage({ searchParams }: Props) {
  const params = await searchParams;
  const q = first(params.q).trim();
  const page = Math.max(1, Number.parseInt(first(params.page), 10) || 1);

  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), q });
  const result = await callApi<SlotPage>(`/resources?${query}`, { requestLog: requestLog(await headers()) });

  return (
    <div className="space-y-6">
      <h1>Clinic slots</h1>
      <form action="/resources" role="search" className="flex max-w-xl flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-60 space-y-1">
          <span className="font-medium">Doctor or clinic</span>
          <input type="search" name="q" defaultValue={q} key={q} className="field" />
        </label>
        <button className="btn">Search</button>
      </form>
      {result.ok ? <Results slots={result.data} q={q} /> : <p role="alert" className="alert">{result.message}</p>}
    </div>
  );
}

function Results({ slots: { data, meta }, q }: { slots: SlotPage; q: string }) {
  if (data.length === 0) {
    return (
      <div className="panel space-y-2">
        <p>{q ? `No clinic slots match “${q}”.` : "There are no clinic slots on this page."}</p>
        <Link href="/resources" className="link">
          Show all slots
        </Link>
      </div>
    );
  }

  const pageHref = (page: number) => `/resources?${new URLSearchParams({ ...(q && { q }), page: String(page) })}`;
  return (
    <>
      <p className="text-muted">
        {meta.total} {meta.total === 1 ? "slot" : "slots"} found
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((slot) => (
          <li key={slot.id}>
            <ResourceCard slot={slot} />
          </li>
        ))}
      </ul>
      <nav aria-label="Pages" className="flex items-center gap-4">
        {meta.page > 1 && (
          <Link href={pageHref(meta.page - 1)} className="btn-outline">
            Previous
          </Link>
        )}
        <span>
          Page {meta.page} of {meta.totalPages}
        </span>
        {meta.page < meta.totalPages && (
          <Link href={pageHref(meta.page + 1)} className="btn-outline">
            Next
          </Link>
        )}
      </nav>
    </>
  );
}
