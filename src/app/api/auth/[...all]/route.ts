import { createHash } from "node:crypto";
import { toNextJsHandler } from "better-auth/next-js";
import { apiError } from "@/lib/api-response";
import { getAuth } from "@/lib/auth";
import { readRequestTextWithLimit } from "@/mcp/http-body";
import {
  buildRateLimitHeaders,
  checkRateLimit,
  extractClientIp,
} from "@/lib/ratelimit";

const authHandler = toNextJsHandler((request: Request) =>
  getAuth().handler(request),
);

export const GET = authHandler.GET;

export async function POST(request: Request) {
  const ip = extractClientIp(request.headers);
  const rate = await checkRateLimit(
    `auth-post:${ip}`,
    {
      limit: 30,
      window: "1 m",
      prefix: "vibekit:auth",
    },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!rate.allowed) {
    const res = apiError(
      rate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
      rate.unavailable
        ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
        : "Terlalu banyak percobaan autentikasi. Tunggu sebentar lalu coba lagi.",
      rate.unavailable ? 503 : 429,
    );
    for (const [k, v] of Object.entries(buildRateLimitHeaders(rate.resetAt))) {
      res.headers.set(k, v);
    }
    return res;
  }

  let pathname = "";
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    pathname = "";
  }
  if (pathname.endsWith("/sign-in/email")) {
    try {
      const bodyRead = await readRequestTextWithLimit(request.clone(), 16_384);
      const cloned = bodyRead.ok
        ? (JSON.parse(bodyRead.text) as { email?: unknown })
        : null;
      if (typeof cloned?.email === "string" && cloned.email.trim().length > 0) {
        const emailHash = createHash("sha256")
          .update(cloned.email.trim().toLowerCase(), "utf8")
          .digest("hex");
        const emailRate = await checkRateLimit(
          `auth-email:${emailHash}`,
          {
            limit: 10,
            window: "5 m",
            prefix: "vibekit:auth:email",
          },
          { failClosedWhenConfigured: true, fallbackInMemory: true },
        );
        if (!emailRate.allowed) {
          const res = apiError(
            emailRate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
            emailRate.unavailable
              ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
              : "Terlalu banyak percobaan masuk untuk akun ini. Tunggu sebentar lalu coba lagi.",
            emailRate.unavailable ? 503 : 429,
          );
          for (const [k, v] of Object.entries(
            buildRateLimitHeaders(emailRate.resetAt),
          )) {
            res.headers.set(k, v);
          }
          return res;
        }
      }
    } catch {
      // Malformed or non-JSON sign-in body will be rejected by Better Auth.
    }
  }

  return authHandler.POST(request);
}

