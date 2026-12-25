import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";

export const metadata: Metadata = { title: "My appointments" };

// The data is loaded in the browser by a Client Component with TanStack Query
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1>My appointments</h1>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}
