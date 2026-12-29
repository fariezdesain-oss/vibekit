import { verifyOAuthHash } from "@/core/oauth";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";

export const CIMD_CACHE_TTL_MS = 10 * 60 * 1000;
export const CIMD_STALE_GRACE_MS = 60 * 60 * 1000;
export const CIMD_FETCH_TIMEOUT_MS = 5_000;
export const CIMD_MAX_BYTES = 32_768;
export const LAST_USED_THROTTLE_MS = 60_000;

export interface OAuthClientRecord {
  id: string;
  clientId: string;
  registrationType: "dcr" | "cimd";
  clientName: string;
  clientSecretHash: string | null;
  redirectUris: string[];
  grantTypes: string[];
  tokenEndpointAuthMethod: string;
  metadataFetchedAt: Date | null;
  createdAt: Date;
}

export type OAuthScopedAuthResult =
  | { ok: true; context: AuthenticatedTokenContext }
  | {
      ok: false;
      status: 401 | 403;
      error: "invalid_token" | "insufficient_scope";
    };

export type DnsLookupFn = (
  hostname: string,
  options: { all: true },
) => Promise<Array<{ address: string; family: number }>>;

export type ClientAuthMethodUsed = "basic" | "post" | "none";

export function validateClientSecretIfRequired(params: {
  client: OAuthClientRecord;
  providedClientSecret?: string | null;
  authMethodUsed?: ClientAuthMethodUsed;
}): boolean {
  if (!params.client.clientSecretHash) {
    return !params.providedClientSecret;
  }
  if (
    params.authMethodUsed &&
    params.authMethodUsed !== "none" &&
    ((params.client.tokenEndpointAuthMethod === "client_secret_basic" &&
      params.authMethodUsed !== "basic") ||
      (params.client.tokenEndpointAuthMethod === "client_secret_post" &&
        params.authMethodUsed !== "post"))
  ) {
    return false;
  }
  if (!params.providedClientSecret) {
    return false;
  }
  return verifyOAuthHash(
    params.providedClientSecret,
    params.client.clientSecretHash,
  );
}
