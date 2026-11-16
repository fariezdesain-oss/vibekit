import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { getDb } from "@/db/client";
import * as schema from "@/db/schema";

const globalForAuth = globalThis as unknown as {
  __vibekitAuth?: ReturnType<typeof createAuth>;
};

function createAuth() {
  return betterAuth({
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      usePlural: true,
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    advanced: {
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
      },
    },
    plugins: [nextCookies()],
  });
}

export function getAuth() {
  if (!globalForAuth.__vibekitAuth) {
    globalForAuth.__vibekitAuth = createAuth();
  }
  return globalForAuth.__vibekitAuth;
}

export async function getOptionalSession() {
  return getAuth().api.getSession({
    headers: await headers(),
  });
}

export async function requireSession() {
  const session = await getOptionalSession();
  if (!session?.user) {
    return null;
  }
  return session;
}

