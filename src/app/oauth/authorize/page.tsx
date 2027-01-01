import { AlertTriangle } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OAuthConsentClient } from "@/components/oauth/OAuthConsentClient";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  createOAuthConsentToken,
  isValidCimdClientId,
  isValidOAuthRedirectUri,
  isValidVibeKitResourceForOrigin,
  matchesRegisteredOAuthRedirectUri,
  normalizeOAuthResourceUri,
  resolveCanonicalOrigin,
  resolveRequestedOAuthScopes,
} from "@/core/oauth";
import { resolveOAuthClient } from "@/db/repositories/oauth-repo";
import { getOptionalSession } from "@/lib/auth";
import { checkRateLimit, extractClientIp } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

function pickParam(
  raw: string | string[] | undefined,
): string | undefined {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw[0];
  return undefined;
}

function InvalidAuthorizeCard({ message }: { message: string }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md space-y-4 border-danger/40 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-foreground">
              Permintaan OAuth Tidak Valid
            </h1>
            <p className="text-xs text-muted leading-relaxed">{message}</p>
          </div>
        </div>
        <div>
          <Link
            href="/app/connect"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Kembali ke Halaman Koneksi
          </Link>
        </div>
      </Card>
    </main>
  );
}

export default async function OAuthAuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const responseType = pickParam(sp.response_type)?.trim();
  const clientId = pickParam(sp.client_id)?.trim() ?? "";
  const redirectUri = pickParam(sp.redirect_uri)?.trim() ?? "";
  const codeChallenge = pickParam(sp.code_challenge)?.trim() ?? "";
  const codeChallengeMethod = pickParam(sp.code_challenge_method)?.trim() ?? "";
  const scope = pickParam(sp.scope);
  const state = pickParam(sp.state);
  const resource = pickParam(sp.resource);

  if (!clientId || !redirectUri) {
    return (
      <InvalidAuthorizeCard message="Parameter client_id dan redirect_uri wajib disertakan." />
    );
  }
  if (!isValidOAuthRedirectUri(redirectUri)) {
    return (
      <InvalidAuthorizeCard message="redirect_uri tidak memenuhi standar keamanan HTTPS / loopback OAuth 2.1." />
    );
  }
  if (state && state.length > 8_192) {
    return (
      <InvalidAuthorizeCard message="Parameter state melebihi batas maksimal 8192 karakter." />
    );
  }

  const reqHeaders = await headers();
  const clientIp = extractClientIp(reqHeaders);
  const rate = await checkRateLimit(
    `oauth-authorize:${clientIp}`,
    { limit: 30, window: "1 m", prefix: "vibekit:oauth:authorize" },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return (
      <InvalidAuthorizeCard message="Terlalu banyak permintaan otorisasi. Tunggu sebentar lalu coba lagi." />
    );
  }

  const session = await getOptionalSession({ disableCookieCache: true });

  // Prevent anonymous visitors from triggering outbound HTTPS CIMD fetches & oauth_clients DB writes.
  if (!session?.user?.id && isValidCimdClientId(clientId)) {
    let fallbackHost = "Klien MCP Eksternal";
    let redirectOrigin = redirectUri;
    try {
      fallbackHost = new URL(clientId).hostname;
    } catch {
      // keep default host label
    }
    try {
      redirectOrigin = new URL(redirectUri).origin;
    } catch {
      // keep raw redirectUri
    }
    const normalizedResource = normalizeOAuthResourceUri(resource);
    const scopes = resolveRequestedOAuthScopes({
      rawScope: scope,
      resource: normalizedResource,
      grantTypes: ["authorization_code"],
    });
    return (
      <main className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
        <OAuthConsentClient
          isAuthenticated={false}
          userEmail={null}
          clientId={clientId}
          clientName={fallbackHost}
          redirectUri={redirectUri}
          redirectOrigin={redirectOrigin}
          codeChallenge={codeChallenge}
          state={state}
          resource={normalizedResource ?? undefined}
          scopes={scopes}
        />
      </main>
    );
  }

  const client = await resolveOAuthClient(clientId);
  if (!client) {
    return (
      <InvalidAuthorizeCard message="Klien OAuth tidak ditemukan atau metadata CIMD tidak valid." />
    );
  }
  if (!matchesRegisteredOAuthRedirectUri(redirectUri, client.redirectUris)) {
    return (
      <InvalidAuthorizeCard message="redirect_uri tidak cocok dengan daftar callback yang didaftarkan oleh klien." />
    );
  }

  const redirectWithError = (error: string, description: string): never => {
    const target = new URL(redirectUri);
    target.searchParams.set("error", error);
    target.searchParams.set("error_description", description);
    if (state !== undefined) {
      target.searchParams.set("state", state);
    }
    redirect(target.toString());
  };

  if (responseType !== "code") {
    redirectWithError(
      "unsupported_response_type",
      'Parameter response_type wajib bernilai "code".',
    );
  }
  if (!client.grantTypes.includes("authorization_code")) {
    redirectWithError(
      "unauthorized_client",
      "Klien OAuth tidak mengizinkan grant_type authorization_code.",
    );
  }
  if (
    codeChallengeMethod !== "S256" ||
    !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)
  ) {
    redirectWithError(
      "invalid_request",
      'PKCE wajib menggunakan code_challenge_method "S256" dengan code_challenge yang valid.',
    );
  }

  const reqHost = reqHeaders.get("host");
  const rawReqProto = reqHeaders
    .get("x-forwarded-proto")
    ?.split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .at(-1);
  const reqProto =
    rawReqProto === "http" || rawReqProto === "https" ? rawReqProto : "https";
  const rawOriginBase =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    (reqHost ? `${reqProto}://${reqHost}` : "http://localhost:3000");

  let originRequest: Request;
  try {
    originRequest = new Request(rawOriginBase, { headers: reqHeaders });
  } catch {
    originRequest = new Request("http://localhost:3000", {
      headers: reqHeaders,
    });
  }
  const origin = resolveCanonicalOrigin(originRequest);

  if (
    resource &&
    resource.trim().length > 0 &&
    !isValidVibeKitResourceForOrigin(resource, origin)
  ) {
    redirectWithError(
      "invalid_target",
      "Parameter resource tidak valid atau tidak cocok dengan endpoint VibeKit.",
    );
  }

  const normalizedResource = normalizeOAuthResourceUri(resource);
  const scopes = resolveRequestedOAuthScopes({
    rawScope: scope,
    resource: normalizedResource,
    grantTypes: client.grantTypes,
  });

  const consentToken = session?.user?.id
    ? createOAuthConsentToken({
        userId: session.user.id,
        clientId: client.clientId,
        redirectUri,
        codeChallenge,
        scopes,
        resource: normalizedResource ?? null,
        state: state ?? null,
      })
    : undefined;

  let redirectOrigin = redirectUri;
  try {
    redirectOrigin = new URL(redirectUri).origin;
  } catch {
    // keep raw redirectUri
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <OAuthConsentClient
        isAuthenticated={Boolean(session?.user)}
        userEmail={session?.user?.email ?? null}
        clientId={client.clientId}
        clientName={client.clientName}
        redirectUri={redirectUri}
        redirectOrigin={redirectOrigin}
        codeChallenge={codeChallenge}
        consentToken={consentToken}
        state={state}
        resource={normalizedResource ?? undefined}
        scopes={scopes}
      />
    </main>
  );
}
