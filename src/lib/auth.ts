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
  const configuredBaseUrl =
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : undefined);
  const useSecureCookies = Boolean(
    configuredBaseUrl?.startsWith("https://") || process.env.VERCEL === "1",
  );
  const secret = process.env.BETTER_AUTH_SECRET?.trim() || undefined;
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    (!secret || secret.length < 32)
  ) {
    throw new Error(
      "BETTER_AUTH_SECRET wajib diset minimal 32 karakter saat runtime production.",
    );
  }

  return betterAuth({
    secret,
    baseURL: configuredBaseUrl,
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
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: true,
        maxAge: 60,
      },
    },
    advanced: {
      useSecureCookies,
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

export async function getOptionalSession(options?: {
  disableCookieCache?: boolean;
}) {
  const reqHeaders = await headers();
  return getAuth().api.getSession({
    headers: reqHeaders,
    ...(options?.disableCookieCache
      ? { query: { disableCookieCache: true } }
      : {}),
  });
}

export async function requireSession(options?: {
  disableCookieCache?: boolean;
}) {
  const session = await getOptionalSession({
    disableCookieCache: options?.disableCookieCache ?? true,
  });
  if (!session?.user) {
    return null;
  }
  return session;
}

