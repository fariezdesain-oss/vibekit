import { z } from "zod";

export const OAUTH_SCOPES = ["vibekit", "designkit", "offline_access"] as const;
export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export const OAUTH_TOKEN_ENDPOINT_AUTH_METHODS = [
  "none",
  "client_secret_post",
  "client_secret_basic",
] as const;

export const OAUTH_GRANT_TYPES = [
  "authorization_code",
  "refresh_token",
] as const;

const optionalTrimmedString = (max: number) =>
  z.preprocess(
    (val) => {
      if (val === null || val === undefined) return undefined;
      if (typeof val === "string") {
        const trimmed = val.trim();
        return trimmed.length === 0 ? undefined : trimmed;
      }
      return val;
    },
    z.string().min(1).max(max).optional(),
  );

const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(
    (val) => (val === null || val === undefined || val === "" ? undefined : val),
    z.enum(values).optional(),
  );

const optionalStringArray = (minLen: number, maxLen: number) =>
  z.preprocess(
    (val) => {
      if (val === null || val === undefined) return undefined;
      if (Array.isArray(val) && val.length === 0) return undefined;
      return val;
    },
    z.array(z.string().trim().min(1).max(64)).min(minLen).max(maxLen).optional(),
  );

export const dcrRegisterSchema = z.object({
  client_name: optionalTrimmedString(200),
  redirect_uris: z.array(z.string().trim().min(1).max(2048)).min(1).max(20),
  grant_types: optionalStringArray(1, 10),
  response_types: optionalStringArray(1, 10),
  token_endpoint_auth_method: optionalEnum(OAUTH_TOKEN_ENDPOINT_AUTH_METHODS),
  scope: optionalTrimmedString(500),
});

export const cimdMetadataSchema = z.object({
  client_id: z.string().trim().url().max(2048),
  client_name: optionalTrimmedString(200),
  redirect_uris: z.array(z.string().trim().min(1).max(2048)).min(1).max(20),
  grant_types: z.array(z.string().trim().min(1).max(64)).max(10).optional(),
  response_types: z.array(z.string().trim().min(1).max(64)).max(10).optional(),
  token_endpoint_auth_method: optionalEnum(["none"] as const),
});

export const oauthAuthorizeDecisionSchema = z.object({
  decision: z.enum(["approve", "deny"]),
  consent_token: z.string().trim().min(10).max(4000),
  client_id: z.string().trim().min(1).max(2048),
  redirect_uri: z.string().trim().min(1).max(2048),
  code_challenge: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{43,128}$/, "Format PKCE code_challenge tidak valid."),
  code_challenge_method: z.literal("S256"),
  state: z.string().max(8192).optional(),
  resource: z.string().trim().max(2048).optional(),
  scopes: z
    .array(z.enum(["vibekit", "designkit", "offline_access"]))
    .min(1)
    .max(3)
    .refine(
      (scopes) => scopes.includes("vibekit") || scopes.includes("designkit"),
      "Minimal satu scope aplikasi (vibekit atau designkit) wajib dipilih.",
    ),
});

export const oauthRevokeSchema = z.object({
  token: z.string().trim().min(1).max(1024),
  token_type_hint: z.enum(["access_token", "refresh_token"]).optional(),
});
