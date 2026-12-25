"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";

/** Reads the session in the browser, so the shared layout stays static. */
export function UserMenu() {
  const { data: session, status } = useSession();
  if (status === "loading") return <span className="min-h-11" aria-hidden />;
  if (!session) {
    return (
      <Link href="/login" className="btn">
        Log in
      </Link>
    );
  }

  const isStudent = session.user.role === "student";
  return (
    <>
      <Link href={isStudent ? "/dashboard" : "/staff"} className="py-2 hover:text-brand">
        {isStudent ? "My appointments" : "Staff"}
      </Link>
      <span className="text-muted">
        {session.user.name} ({session.user.role})
      </span>
      <button type="button" className="btn-outline" onClick={() => signOut({ callbackUrl: "/" })}>
        Log out
      </button>
    </>
  );
}
