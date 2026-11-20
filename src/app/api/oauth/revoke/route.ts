import { revokeOAuthTokenByValue } from "@/db/repositories/oauth-repo";
import {
  oauthErrorResponse,
  oauthJsonResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";
import { oauthRevokeSchema } from "@/lib/schemas/oauth";

export const runtime = "nodejs";

export async function OPTIONS() {
  return oauthOptionsResponse();
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  let tokenValue = "";

  try {
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { token?: unknown };
      if (typeof body.token === "string") {
        tokenValue = body.token;
      }
    } else {
      const form = new URLSearchParams(await request.text());
      tokenValue = form.get("token") ?? "";
    }
  } catch {
    return oauthErrorResponse({
      error: "invalid_request",
      description: "Body pencabutan token tidak valid.",
      status: 400,
    });
  }

  const parsed = oauthRevokeSchema.safeParse({ token: tokenValue });
  if (!parsed.success) {
    return oauthErrorResponse({
      error: "invalid_request",
      description: "Parameter token wajib diisi.",
      status: 400,
    });
  }

  await revokeOAuthTokenByValue(parsed.data.token);
  return oauthJsonResponse({ revoked: true }, { status: 200 });
}
