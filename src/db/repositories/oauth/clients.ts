import { lookup as dnsLookupDefault } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { eq, sql } from "drizzle-orm";
import {
  generateOAuthSecret,
  isPrivateOrReservedIp,
  isValidCimdClientId,
  isValidOAuthRedirectUri,
  OAUTH_CLIENT_PREFIX,
} from "@/core/oauth";
import { getDb } from "@/db/client";
import {
  CIMD_CACHE_TTL_MS,
  CIMD_FETCH_TIMEOUT_MS,
  CIMD_MAX_BYTES,
  CIMD_STALE_GRACE_MS,
  type DnsLookupFn,
  type OAuthClientRecord,
} from "@/db/repositories/oauth/types";
import { oauthClients } from "@/db/schema";
import { cimdMetadataSchema } from "@/lib/schemas/oauth";

function inferFriendlyClientName(uriOrId?: string): string | null {
  if (!uriOrId) return null;
  const lower = uriOrId.toLowerCase();
  if (lower.includes("claude.ai") || lower.includes("anthropic")) return "Claude";
  if (lower.includes("chatgpt.com") || lower.includes("openai.com")) return "ChatGPT";
  if (lower.includes("gemini.google.com")) return "Gemini";
  if (lower.includes("googleusercontent.com")) return "Google Gemini";
  if (lower.includes("muse.ai") || lower.includes("meta.ai")) return "Meta Muse";
  try {
    return new URL(uriOrId).hostname;
  } catch {
    return null;
  }
}

async function readResponseTextWithLimit(
  res: Response,
  maxBytes: number,
): Promise<string | null> {
  if (!res.body) {
    const raw = await res.text();
    return Buffer.byteLength(raw, "utf8") <= maxBytes ? raw : null;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    return null;
  }

  return Buffer.concat(chunks, totalBytes).toString("utf8");
}

type DnsAddressEntry = { address: string; family: number };

async function fetchCimdDocumentPinned(
  parsedClientUrl: URL,
  validAddresses: readonly DnsAddressEntry[],
  fetcher?: typeof fetch,
): Promise<{ ok: true; text: string } | { ok: false; definitive: boolean }> {
  if (fetcher) {
    try {
      const res = await fetcher(parsedClientUrl.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(CIMD_FETCH_TIMEOUT_MS),
      });
      if (!res.ok) {
        return {
          ok: false,
          definitive: res.status >= 400 && res.status < 500,
        };
      }
      const contentLength = Number(res.headers.get("content-length") ?? "0");
      if (Number.isFinite(contentLength) && contentLength > CIMD_MAX_BYTES) {
        return { ok: false, definitive: true };
      }
      const rawText = await readResponseTextWithLimit(res, CIMD_MAX_BYTES);
      if (rawText === null) {
        return { ok: false, definitive: true };
      }
      return { ok: true, text: rawText };
    } catch {
      return { ok: false, definitive: false };
    }
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (
      result: { ok: true; text: string } | { ok: false; definitive: boolean },
    ) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const pinnedList = validAddresses.map((entry) => ({
      address: entry.address,
      family: entry.family,
    }));
    const firstPinned = pinnedList[0]!;

    const req = httpsRequest(
      {
        protocol: "https:",
        hostname: parsedClientUrl.hostname,
        port: parsedClientUrl.port ? Number(parsedClientUrl.port) : 443,
        path: `${parsedClientUrl.pathname}${parsedClientUrl.search}`,
        method: "GET",
        servername: parsedClientUrl.hostname,
        rejectUnauthorized: true,
        headers: {
          Accept: "application/json",
          Host: parsedClientUrl.host,
        },
        lookup: (
          _hostname: string,
          opts: unknown,
          cb: (
            err: NodeJS.ErrnoException | null,
            address: string | DnsAddressEntry[],
            family?: number,
          ) => void,
        ) => {
          const wantsAll =
            typeof opts === "object" &&
            opts !== null &&
            "all" in opts &&
            Boolean((opts as { all?: boolean }).all);
          if (wantsAll) {
            cb(null, pinnedList);
          } else {
            cb(null, firstPinned.address, firstPinned.family);
          }
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.destroy();
          finish({ ok: false, definitive: true });
          return;
        }
        if (status < 200 || status >= 300) {
          res.destroy();
          finish({ ok: false, definitive: status >= 400 && status < 500 });
          return;
        }

        const contentLengthHeader = res.headers["content-length"];
        const contentLength = Number(
          Array.isArray(contentLengthHeader)
            ? contentLengthHeader[0]
            : (contentLengthHeader ?? "0"),
        );
        if (Number.isFinite(contentLength) && contentLength > CIMD_MAX_BYTES) {
          res.destroy();
          finish({ ok: false, definitive: true });
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;
        res.on("data", (chunk: Buffer | string) => {
          const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
          totalBytes += buf.byteLength;
          if (totalBytes > CIMD_MAX_BYTES) {
            res.destroy();
            finish({ ok: false, definitive: true });
            return;
          }
          chunks.push(buf);
        });
        res.on("end", () => {
          finish({
            ok: true,
            text: Buffer.concat(chunks, totalBytes).toString("utf8"),
          });
        });
        res.on("error", () => {
          finish({ ok: false, definitive: false });
        });
      },
    );

    req.setTimeout(CIMD_FETCH_TIMEOUT_MS, () => {
      req.destroy();
      finish({ ok: false, definitive: false });
    });
    req.on("error", () => {
      finish({ ok: false, definitive: false });
    });
    req.end();
  });
}

export async function countRecentDcrClients(since: Date): Promise<number> {
  const res = await getDb().execute<{ count: number | string }>(sql`
    SELECT COUNT(*)::int AS count
    FROM oauth_clients
    WHERE registration_type = 'dcr'
      AND created_at >= ${since}
  `);
  const raw = res.rows[0]?.count;
  const parsed = typeof raw === "number" ? raw : Number(raw ?? 0);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export async function registerDcrClient(params: {
  clientName?: string;
  redirectUris: string[];
  grantTypes?: string[];
  tokenEndpointAuthMethod?: "none" | "client_secret_post" | "client_secret_basic";
}): Promise<
  | {
      ok: true;
      client: OAuthClientRecord;
      clientSecretPlaintext: string | null;
    }
  | { ok: false; message: string }
> {
  for (const uri of params.redirectUris) {
    if (!isValidOAuthRedirectUri(uri)) {
      return {
        ok: false,
        message: `redirect_uri tidak valid atau tidak diizinkan: ${uri}`,
      };
    }
  }

  const clientId = generateOAuthSecret(OAUTH_CLIENT_PREFIX, 18).plaintext;
  const authMethod = params.tokenEndpointAuthMethod ?? "none";
  const secretPair =
    authMethod === "none" ? null : generateOAuthSecret(OAUTH_CLIENT_PREFIX, 24);
  const clientName =
    params.clientName?.trim() ||
    inferFriendlyClientName(params.redirectUris[0]) ||
    "MCP Client";

  const grantTypes =
    params.grantTypes && params.grantTypes.length > 0
      ? params.grantTypes
      : ["authorization_code", "refresh_token"];

  const [created] = await getDb()
    .insert(oauthClients)
    .values({
      clientId,
      registrationType: "dcr",
      clientName,
      clientSecretHash: secretPair?.hash ?? null,
      redirectUris: params.redirectUris,
      grantTypes,
      tokenEndpointAuthMethod: authMethod,
    })
    .returning();

  return {
    ok: true,
    client: created!,
    clientSecretPlaintext: secretPair?.plaintext ?? null,
  };
}

export async function resolveOAuthClient(
  clientId: string,
  options?: { dnsLookup?: DnsLookupFn; fetcher?: typeof fetch },
): Promise<OAuthClientRecord | null> {
  const trimmed = clientId.trim();
  if (!trimmed) return null;

  const [existing] = await getDb()
    .select()
    .from(oauthClients)
    .where(eq(oauthClients.clientId, trimmed))
    .limit(1);

  if (existing) {
    if (existing.registrationType === "dcr") {
      return existing;
    }
    if (
      existing.metadataFetchedAt &&
      Date.now() - existing.metadataFetchedAt.getTime() < CIMD_CACHE_TTL_MS
    ) {
      return existing;
    }
  }

  if (!isValidCimdClientId(trimmed)) {
    return null;
  }

  const withinGrace = Boolean(
    existing?.metadataFetchedAt &&
      Date.now() - existing.metadataFetchedAt.getTime() < CIMD_STALE_GRACE_MS,
  );
  const staleFallback = withinGrace ? existing : null;

  try {
    const parsedClientUrl = new URL(trimmed);
    const lookupFn = options?.dnsLookup ?? dnsLookupDefault;
    const rawAddresses = await lookupFn(parsedClientUrl.hostname, {
      all: true,
    });
    const addresses = Array.isArray(rawAddresses)
      ? rawAddresses
      : [rawAddresses];
    if (
      addresses.length === 0 ||
      addresses.some((entry) => isPrivateOrReservedIp(entry.address))
    ) {
      return null;
    }

    const fetched = await fetchCimdDocumentPinned(
      parsedClientUrl,
      addresses,
      options?.fetcher,
    );
    if (!fetched.ok) {
      return fetched.definitive ? null : staleFallback;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(fetched.text);
    } catch {
      return null;
    }

    const parsed = cimdMetadataSchema.safeParse(parsedJson);
    if (!parsed.success || parsed.data.client_id !== trimmed) {
      return null;
    }

    for (const uri of parsed.data.redirect_uris) {
      if (!isValidOAuthRedirectUri(uri)) {
        return null;
      }
    }

    const now = new Date();
    const clientName =
      parsed.data.client_name ?? inferFriendlyClientName(trimmed) ?? "MCP Client";
    const grantTypes = parsed.data.grant_types ?? [
      "authorization_code",
      "refresh_token",
    ];
    const tokenAuthMethod = parsed.data.token_endpoint_auth_method ?? "none";

    const [upserted] = await getDb()
      .insert(oauthClients)
      .values({
        clientId: trimmed,
        registrationType: "cimd",
        clientName,
        clientSecretHash: null,
        redirectUris: parsed.data.redirect_uris,
        grantTypes,
        tokenEndpointAuthMethod: tokenAuthMethod,
        metadataFetchedAt: now,
      })
      .onConflictDoUpdate({
        target: oauthClients.clientId,
        set: {
          clientName,
          redirectUris: parsed.data.redirect_uris,
          grantTypes,
          tokenEndpointAuthMethod: tokenAuthMethod,
          metadataFetchedAt: now,
        },
      })
      .returning();

    return upserted ?? staleFallback;
  } catch {
    return staleFallback;
  }
}
