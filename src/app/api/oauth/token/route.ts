import { parseHttpBasicCredentials } from "@/core/oauth";
import {
  exchangeAuthorizationCodeTx,
  refreshOAuthTokenTx,
} from "@/db/repositories/oauth-repo";
import {
  oauthErrorResponse,
  oauthJsonResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";

export const runtime = "nodejs";

export async function OPTIONS() {
  return oauthOptionsResponse();
}

async function parseTokenBody(
  request: Request,
): Promise<Record<string, string> | null> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  try {
    if (contentType.includes("application/json")) {
      const json = (await request.json()) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(json)) {
        if (typeof v === "string") out[k] = v;
      }
      return out;
    }

    const raw = await request.text();
    const params = new URLSearchParams(raw);
    const out: Record<string, string> = {};
    for (const [k, v] of params.entries()) {
      out[k] = v;
    }
    return out;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const params = await parseTokenBody(request);
  if (!params) {
    return oauthErrorResponse({
      error: "invalid_request",
      description: "Body permintaan token tidak dapat dibaca.",
      status: 400,
    });
  }

  const basic = parseHttpBasicCredentials(request.headers.get("authorization"));
  const bodyClientId = params.client_id?.trim() || null;
  const bodyClientSecret = params.client_secret || null;

  if (basic && bodyClientId && basic.clientId !== bodyClientId) {
    return oauthErrorResponse({
      error: "invalid_client",
      description: "client_id pada header Basic dan body tidak cocok.",
      status: 401,
    });
  }

  const clientId = basic?.clientId ?? bodyClientId;
  const clientSecret = basic?.clientSecret ?? bodyClientSecret;
  const grantType = params.grant_type?.trim();

  if (grantType === "authorization_code") {
    const code = params.code?.trim();
    const redirectUri = params.redirect_uri?.trim();
    const codeVerifier = params.code_verifier?.trim();
    const resource = params.resource?.trim();

    if (!code || !redirectUri || !codeVerifier || !clientId) {
      return oauthErrorResponse({
        error: "invalid_request",
        description:
          "Parameter wajib (client_id, code, redirect_uri, code_verifier) belum lengkap.",
        status: 400,
      });
    }

    const exchanged = await exchangeAuthorizationCodeTx({
      code,
      clientId,
      clientSecret,
      redirectUri,
      codeVerifier,
      resource,
    });

    if (!exchanged.ok) {
      return oauthErrorResponse({
        error: exchanged.error,
        description: exchanged.description,
        status: exchanged.error === "invalid_client" ? 401 : 400,
      });
    }

    return oauthJsonResponse({
      access_token: exchanged.accessToken,
      token_type: "Bearer",
      expires_in: exchanged.expiresIn,
      refresh_token: exchanged.refreshToken,
      scope: exchanged.scopes.join(" "),
    });
  }

  if (grantType === "refresh_token") {
    const refreshToken = params.refresh_token?.trim();
    const resource = params.resource?.trim();

    if (!refreshToken) {
      return oauthErrorResponse({
        error: "invalid_request",
        description: "Parameter refresh_token wajib diisi.",
        status: 400,
      });
    }

    const refreshed = await refreshOAuthTokenTx({
      refreshToken,
      clientId,
      clientSecret,
      resource,
    });

    if (!refreshed.ok) {
      return oauthErrorResponse({
        error: refreshed.error,
        description: refreshed.description,
        status: refreshed.error === "invalid_client" ? 401 : 400,
      });
    }

    return oauthJsonResponse({
      access_token: refreshed.accessToken,
      token_type: "Bearer",
      expires_in: refreshed.expiresIn,
      refresh_token: refreshed.refreshToken,
      scope: refreshed.scopes.join(" "),
    });
  }

  return oauthErrorResponse({
    error: "unsupported_grant_type",
    description:
      'Hanya grant_type "authorization_code" dan "refresh_token" yang didukung.',
    status: 400,
  });
}
