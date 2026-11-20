import { z } from "zod";

export const OAUTH_SCOPES = ["vibekit", "designkit", "offline_access"] as const;
export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export const OAUTH_TOKEN_ENDPOINT_AUTH_METHODS = [
  "none",
  "client_secret_post",
  "client_secret_basic",
] as const;

export const dcrRegisterSchema = z.object({
  client_name: z.string().trim().min(1).max(120).optional(),
  redirect_uris: z.array(z.string().trim().min(1).max(1000)).min(1).max(20),
  grant_types: z.array(z.string().trim().min(1)).max(10).optional(),
  response_types: z.array(z.string().trim().min(1)).max(10).optional(),
  token_endpoint_auth_method: z
    .enum(OAUTH_TOKEN_ENDPOINT_AUTH_METHODS)
    .optional(),
  scope: z.string().trim().max(500).optional(),
});

export const cimdMetadataSchema = z.object({
  client_id: z.string().trim().url().max(1000),
  client_name: z.string().trim().min(1).max(120).optional(),
  redirect_uris: z.array(z.string().trim().min(1).max(1000)).min(1).max(20),
  grant_types: z.array(z.string().trim().min(1)).optional(),
  response_types: z.array(z.string().trim().min(1)).optional(),
  token_endpoint_auth_method: z.string().trim().optional(),
});

export const oauthAuthorizeDecisionSchema = z.object({
  decision: z.enum(["approve", "deny"]),
  client_id: z.string().trim().min(1).max(1000),
  redirect_uri: z.string().trim().min(1).max(1000),
  code_challenge: z.string().trim().min(43).max(128),
  code_challenge_method: z.literal("S256"),
  state: z.string().max(1000).optional(),
  resource: z.string().trim().max(1000).optional(),
  scopes: z.array(z.enum(["vibekit", "designkit", "offline_access"])).min(1).max(3),
});

export const oauthRevokeSchema = z.object({
  token: z.string().trim().min(8).max(500),
  token_type_hint: z.enum(["access_token", "refresh_token"]).optional(),
});
