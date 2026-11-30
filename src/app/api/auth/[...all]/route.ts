import { toNextJsHandler } from "better-auth/next-js";
import { apiError } from "@/lib/api-response";
import { getAuth } from "@/lib/auth";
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
    { failClosedWhenConfigured: true },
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
  return authHandler.POST(request);
}

