import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Staff only" };

export default function ForbiddenPage() {
  return (
    <div className="max-w-xl space-y-4">
      <h1>This page is for clinic staff</h1>
      <p className="text-muted">You are logged in with a student account. Your own bookings are on your dashboard.</p>
      <Link href="/dashboard" className="btn">
        My appointments
      </Link>
    </div>
  );
}
