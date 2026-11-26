import { z } from "zod";

export const TOKEN_SCOPES = ["vibekit", "designkit"] as const;
export const tokenScopeSchema = z.enum(TOKEN_SCOPES);
export type TokenScope = z.infer<typeof tokenScopeSchema>;

export const createTokenSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama token wajib diisi.")
    .max(80, "Nama token maksimal 80 karakter."),
  projectId: z.string().uuid().optional(),
  scopes: z
    .array(tokenScopeSchema)
    .min(1, "Pilih minimal satu scope token.")
    .optional()
    .default(["vibekit"])
    .transform((items) => [...new Set(items)]),
});

export const updateTokenScopesSchema = z.object({
  scopes: z
    .array(tokenScopeSchema)
    .min(1, "Pilih minimal satu scope token.")
    .transform((items) => [...new Set(items)]),
});

export type CreateTokenInput = z.infer<typeof createTokenSchema>;
export type UpdateTokenScopesInput = z.infer<typeof updateTokenScopesSchema>;

export const TOKEN_REVEAL_CONFLICT_CODES = [
  "LEGACY_TOKEN_UNRECOVERABLE",
  "DECRYPTION_FAILED",
] as const;

export type TokenRevealConflictCode =
  (typeof TOKEN_REVEAL_CONFLICT_CODES)[number];

/**
 * Checks whether an API error code represents an unrecoverable 409 conflict during token reveal.
 */
export function isTokenRevealConflictCode(
  code: unknown,
): code is TokenRevealConflictCode {
  return (
    typeof code === "string" &&
    (TOKEN_REVEAL_CONFLICT_CODES as readonly string[]).includes(code)
  );
}

