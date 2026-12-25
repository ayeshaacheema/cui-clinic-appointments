"use client";

import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

/** Only allow paths of this site, so a login link cannot send people elsewhere. */
function safePath(value: string | null): string {
  if (!value) return "/dashboard";
  const url = new URL(value, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : "/dashboard";
}

export function LoginForm() {
  const callbackUrl = useSearchParams().get("callbackUrl");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    const result = await signIn("credentials", {
      username: form.get("username"),
      password: form.get("password"),
      redirect: false,
    });
    if (result?.ok) {
      window.location.assign(safePath(callbackUrl));
      return;
    }
    setError(result?.error ?? "Could not log in. Please try again.");
    setBusy(false);
  }

  return (
    // method="post" keeps the password out of the URL if JavaScript has not loaded yet
    <form method="post" onSubmit={onSubmit} className="panel space-y-4">
      <label className="block space-y-1">
        <span className="font-medium">Username</span>
        <input name="username" autoComplete="username" required className="field" />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Password</span>
        <input name="password" type="password" autoComplete="current-password" required className="field" />
      </label>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button className="btn w-full" disabled={busy}>
        {busy ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
