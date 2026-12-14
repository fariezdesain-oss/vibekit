import { z } from "zod";
import {
  QUESTION_ANSWER_MAX_ITEMS,
  QUESTION_OPTION_DESCRIPTION_MAX_LENGTH,
  QUESTION_OPTION_DESCRIPTION_MIN_LENGTH,
  QUESTION_OPTION_LABEL_MAX_LENGTH,
  QUESTION_OPTIONS_MAX,
  QUESTION_OPTIONS_MIN,
} from "@/core/question-options";
import { normalizePlatforms } from "@/core/templates";
import { storageModeSchema, targetPlatformSchema } from "@/lib/schemas/project";

export const KEBAB_KEY_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const questionTypeSchema = z.enum([
  "text",
  "single_select",
  "multi_select",
]);

export const questionOptionInputSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Label opsi tidak boleh kosong.")
    .max(QUESTION_OPTION_LABEL_MAX_LENGTH, "Label opsi maksimal 40 karakter.")
    .describe("Nama singkat pilihan yang tampil pada tombol/chip (maks 40 karakter)."),
  description: z
    .string()
    .trim()
    .min(
      QUESTION_OPTION_DESCRIPTION_MIN_LENGTH,
      "Keterangan maksud/alur kerja opsi minimal 10 karakter.",
    )
    .max(
      QUESTION_OPTION_DESCRIPTION_MAX_LENGTH,
      "Keterangan opsi maksimal 280 karakter.",
    )
    .describe(
      "Keterangan singkat maksud atau alur kerja opsi ini yang ditampilkan di tooltip agar user memahami kegunaannya.",
    ),
});

export const questionItemSchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1, "Key pertanyaan wajib diisi.")
      .max(60, "Key maksimal 60 karakter.")
      .regex(
        KEBAB_KEY_REGEX,
        "Key harus berformat kebab-case huruf kecil dan angka.",
      ),
    text: z
      .string()
      .trim()
      .min(5, "Teks pertanyaan minimal 5 karakter.")
      .max(300, "Teks pertanyaan maksimal 300 karakter."),
    type: questionTypeSchema,
    options: z
      .array(questionOptionInputSchema)
      .min(QUESTION_OPTIONS_MIN, "Pertanyaan pilihan minimal memiliki 2 opsi.")
      .max(QUESTION_OPTIONS_MAX, "Pertanyaan pilihan maksimal memiliki 30 opsi.")
      .optional(),
    allow_other: z.boolean().optional().default(true),
    max_select: z.number().int().min(1).max(QUESTION_OPTIONS_MAX).optional(),
  })
  .superRefine((item, ctx) => {
    if (
      (item.type === "single_select" || item.type === "multi_select") &&
      (!item.options || item.options.length < QUESTION_OPTIONS_MIN)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message:
          "Wajib menyediakan 2..30 opsi (berupa objek { label, description }) untuk tipe single_select/multi_select.",
      });
    }
    if (item.type !== "multi_select" && item.max_select !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["max_select"],
        message: "max_select hanya berlaku untuk tipe multi_select.",
      });
    }
    if (Array.isArray(item.options)) {
      const seenOpts = new Set<string>();
      for (let i = 0; i < item.options.length; i += 1) {
        const label = item.options[i]!.label;
        const norm = label.trim().toLowerCase();
        if (seenOpts.has(norm)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["options", i, "label"],
            message: `Opsi "${label}" duplikat.`,
          });
        }
        seenOpts.add(norm);
      }
      if (
        item.max_select !== undefined &&
        item.max_select > item.options.length
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["max_select"],
          message: `max_select (${item.max_select}) tidak boleh melebihi jumlah opsi (${item.options.length}).`,
        });
      }
    }
  });

export const saveQuestionsSchema = z
  .object({
    project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
    questions: z
      .array(questionItemSchema)
      .min(3, "Minimal harus ada 3 pertanyaan.")
      .max(8, "Maksimal 8 pertanyaan."),
    platforms: z
      .array(targetPlatformSchema)
      .max(3)
      .transform((items) => normalizePlatforms(items))
      .optional(),
    storage_mode: storageModeSchema.nullable().optional(),
    template_slug: z.string().trim().min(1).max(80).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    const seen = new Set<string>();
    val.questions.forEach((q, idx) => {
      if (seen.has(q.key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["questions", idx, "key"],
          message: `Key pertanyaan "${q.key}" duplikat.`,
        });
      }
      seen.add(q.key);
    });
  });

export const QUESTION_TEXT_ANSWER_MAX_LENGTH = 5_000;

export const saveAnswerItemSchema = z.object({
  key: z.string().trim().min(1).max(60),
  value: z
    .union([
      z.string().max(QUESTION_TEXT_ANSWER_MAX_LENGTH),
      z
        .array(z.string().trim().min(1, "Opsi jawaban tidak boleh kosong.").max(300))
        .max(QUESTION_ANSWER_MAX_ITEMS),
      z.null(),
    ])
    .optional()
    .default(null),
  skipped: z.boolean().optional().default(false),
});

export type QuestionType = z.infer<typeof questionTypeSchema>;
export type QuestionOptionInput = z.infer<typeof questionOptionInputSchema>;
export type QuestionItemInput = z.infer<typeof questionItemSchema>;
export type SaveQuestionsInput = z.infer<typeof saveQuestionsSchema>;
export type SaveAnswerItemInput = z.infer<typeof saveAnswerItemSchema>;

