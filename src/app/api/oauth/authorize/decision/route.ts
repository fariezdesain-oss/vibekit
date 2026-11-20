import { NextResponse } from "next/server";
import { isValidOAuthRedirectUri } from "@/core/oauth";
import {
  createAuthorizationCode,
  resolveOAuthClient,
} from "@/db/repositories/oauth-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { oauthAuthorizeDecisionSchema } from "@/lib/schemas/oauth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) {
    return apiError(
      "UNAUTHORIZED",
      "Silakan masuk terlebih dahulu sebelum menyetujui akses.",
      401,
    );
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = oauthAuthorizeDecisionSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Permintaan otorisasi OAuth tidak valid.",
      400,
    );
  }

  const data = parsed.data;
  if (!isValidOAuthRedirectUri(data.redirect_uri)) {
    return apiError("VALIDATION_FAILED", "redirect_uri tidak valid.", 400);
  }

  const client = await resolveOAuthClient(data.client_id);
  if (!client || !client.redirectUris.includes(data.redirect_uri)) {
    return apiError(
      "VALIDATION_FAILED",
      "Klien OAuth tidak dikenali atau redirect_uri tidak terdaftar.",
      400,
    );
  }

  const redirectTarget = new URL(data.redirect_uri);
  if (data.decision === "deny") {
    redirectTarget.searchParams.set("error", "access_denied");
    redirectTarget.searchParams.set(
      "error_description",
      "Pengguna menolak permintaan akses MCP.",
    );
    if (data.state !== undefined) {
      redirectTarget.searchParams.set("state", data.state);
    }
    return NextResponse.json({ redirectTo: redirectTarget.toString() });
  }

  const { code } = await createAuthorizationCode({
    clientId: client.clientId,
    userId: session.user.id,
    redirectUri: data.redirect_uri,
    scopes: data.scopes,
    resource: data.resource,
    codeChallenge: data.code_challenge,
    codeChallengeMethod: data.code_challenge_method,
  });

  redirectTarget.searchParams.set("code", code);
  if (data.state !== undefined) {
    redirectTarget.searchParams.set("state", data.state);
  }

  return NextResponse.json({ redirectTo: redirectTarget.toString() });
}
