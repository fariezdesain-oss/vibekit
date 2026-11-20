import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { OAuthConsentClient } from "@/components/oauth/OAuthConsentClient";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  isValidOAuthRedirectUri,
  normalizeOAuthResourceUri,
  resolveRequestedOAuthScopes,
} from "@/core/oauth";
import { resolveOAuthClient } from "@/db/repositories/oauth-repo";
import { getOptionalSession } from "@/lib/auth";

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

  if (responseType !== "code") {
    return (
      <InvalidAuthorizeCard message='Parameter response_type wajib bernilai "code".' />
    );
  }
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
  if (
    codeChallengeMethod !== "S256" ||
    !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)
  ) {
    return (
      <InvalidAuthorizeCard message='PKCE wajib menggunakan code_challenge_method "S256" dengan code_challenge yang valid.' />
    );
  }

  const client = await resolveOAuthClient(clientId);
  if (!client) {
    return (
      <InvalidAuthorizeCard message="Klien OAuth tidak ditemukan atau metadata CIMD tidak valid." />
    );
  }
  if (!client.redirectUris.includes(redirectUri)) {
    return (
      <InvalidAuthorizeCard message="redirect_uri tidak cocok dengan daftar callback yang didaftarkan oleh klien." />
    );
  }

  const normalizedResource = normalizeOAuthResourceUri(resource);
  const scopes = resolveRequestedOAuthScopes({
    rawScope: scope,
    resource: normalizedResource,
  });

  const session = await getOptionalSession();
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
        state={state}
        resource={normalizedResource ?? undefined}
        scopes={scopes}
      />
    </main>
  );
}
