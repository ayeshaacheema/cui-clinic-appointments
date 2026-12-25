import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { UserMenu } from "@/components/user-menu";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CUI Clinic Appointments", template: "%s | CUI Clinic Appointments" },
  description: "Book a clinic slot at COMSATS University Islamabad.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Providers>
          <header className="border-b border-line bg-white">
            <nav
              aria-label="Main"
              className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3"
            >
              <Link href="/" className="mr-auto py-2 text-lg font-semibold">
                CUI Clinic
              </Link>
              <Link href="/resources" className="py-2 hover:text-brand">
                Clinic slots
              </Link>
              <UserMenu />
            </nav>
          </header>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
          <footer className="border-t border-line bg-white">
            <p className="mx-auto max-w-5xl px-4 py-5 text-sm text-muted">
              Ayesha Qaisar Cheema, FA23-BCS-023. CSC337 Advanced Web Technologies, Lab Final.
            </p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
