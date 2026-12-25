import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { CORRELATION_HEADER, resolveCorrelationId } from "@/lib/correlation";

export async function middleware(request: NextRequest) {
  // 1. Correlation ID: pass it to the page or Route Handler, and return it to the caller
  const correlationId = resolveCorrelationId(request.headers.get(CORRELATION_HEADER));
  const headers = new Headers(request.headers);
  headers.set(CORRELATION_HEADER, correlationId);

  // 2. Protected pages
  const redirectTo = await getRedirect(request);
  const response = redirectTo
    ? NextResponse.redirect(new URL(redirectTo, request.url))
    : NextResponse.next({ request: { headers } });

  response.headers.set(CORRELATION_HEADER, correlationId);
  return response;
}

async function getRedirect(request: NextRequest): Promise<string | null> {
  const { pathname, search } = request.nextUrl;
  const isUnder = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  if (!isUnder("/dashboard") && !isUnder("/staff")) return null;

  const token = await getToken({ req: request });
  if (!token) return `/login?callbackUrl=${encodeURIComponent(pathname + search)}`;

  const isStaff = token.role === "staff" || token.role === "admin";
  if (isUnder("/staff") && !isStaff) return "/forbidden";
  if (isUnder("/dashboard") && isStaff) return "/staff"; // only students have their own bookings
  return null;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
