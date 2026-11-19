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

