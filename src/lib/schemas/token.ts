import { z } from "zod";

export const createTokenSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama token wajib diisi.")
    .max(80, "Nama token maksimal 80 karakter."),
  projectId: z.string().uuid().optional(),
});

export type CreateTokenInput = z.infer<typeof createTokenSchema>;

