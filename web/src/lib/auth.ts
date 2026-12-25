import "server-only";
import { cookies } from "next/headers";
import type { NextAuthOptions } from "next-auth";
import { getToken, type JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import type { Role } from "@/types";
import { callApi } from "./api";
import { requestLog } from "./logger";

type LoginResponse = { accessToken: string; user: { id: string; name: string; role: Role } };

export const authOptions: NextAuthOptions = {
  // The API token lasts 2 hours, so the session does too
  session: { strategy: "jwt", maxAge: 2 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Campus account",
      credentials: { username: { label: "Username" }, password: { label: "Password", type: "password" } },
      async authorize(credentials, request) {
        const result = await callApi<LoginResponse>("/auth/login", {
          method: "POST",
          body: { username: credentials?.username, password: credentials?.password },
          requestLog: requestLog(new Headers(request.headers as Record<string, string>)),
        });
        if (!result.ok) throw new Error(result.message); // shown on the login page
        const { accessToken, user } = result.data;
        return { id: user.id, name: user.name, role: user.role, accessToken };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.accessToken = user.accessToken;
      }
      return token;
    },
    // The browser gets the role, but never the API token
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = token.role;
      return session;
    },
  },
};

/** The verified login of the current request (server only), or null. */
export async function getLogin(): Promise<JWT | null> {
  const req = { headers: {}, cookies: await cookies() };
  return getToken({ req: req as unknown as Parameters<typeof getToken>[0]["req"] });
}

export const isStaff = (login: JWT | null): login is JWT => login?.role === "staff" || login?.role === "admin";
