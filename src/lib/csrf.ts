import {
  resolveCanonicalOrigin,
  resolveConfiguredProductionOrigin,
} from "@/core/oauth";

/**
 * Verifies same-origin guarantees on cookie-authenticated mutation routes
 * (CSRF defense via Sec-Fetch-Site and Origin comparison).
 */
export function verifySameOriginMutation(
  reqHeaders: Headers,
  request?: Request,
): boolean {
  const secFetchSite = reqHeaders.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const originHeader = reqHeaders.get("origin")?.trim();
  if (!originHeader) {
    return (
      process.env.NODE_ENV !== "production" || secFetchSite === "same-origin"
    );
  }

  let parsedOrigin: string;
  try {
    parsedOrigin = new URL(originHeader).origin;
  } catch {
    return false;
  }

  const host = reqHeaders.get("host");
  const proto =
    reqHeaders
      .get("x-forwarded-proto")
      ?.split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .at(-1) || "https";
  const targetRequest =
    request ??
    new Request(host ? `${proto}://${host}/` : "http://localhost:3000/", {
      headers: reqHeaders,
    });
  const canonicalOrigin = resolveCanonicalOrigin(targetRequest);
  if (parsedOrigin === canonicalOrigin) {
    return true;
  }

  if (request && !resolveConfiguredProductionOrigin()) {
    try {
      if (parsedOrigin === new URL(request.url).origin) {
        return true;
      }
    } catch {
      // ignore invalid request.url
    }
  }

  return false;
}
