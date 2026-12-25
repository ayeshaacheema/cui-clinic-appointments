import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="max-w-xl space-y-4">
      <p className="font-semibold text-brand">404</p>
      <h1>We could not find that page</h1>
      <p className="text-muted">The clinic slot may have been removed, or the link may be wrong.</p>
      <Link href="/resources" className="btn">
        Browse clinic slots
      </Link>
    </div>
  );
}
