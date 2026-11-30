import { z } from "zod";

export const getProjectAttachmentsSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  attachment_id: z
    .string()
    .uuid("attachment_id harus berupa UUID yang valid.")
    .optional(),
});

export type GetProjectAttachmentsInput = z.infer<
  typeof getProjectAttachmentsSchema
>;
