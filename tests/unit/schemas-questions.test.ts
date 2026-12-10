import { describe, expect, it } from "vitest";
import { saveAnswerItemSchema, saveQuestionsSchema } from "@/lib/schemas/questions";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Questions Zod schema", () => {
  it("accepts 3 to 8 valid questions with unique kebab-case keys", () => {
    const parsed = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        {
          key: "pengguna-utama",
          text: "Siapa pengguna utama aplikasi kasir ini?",
          type: "text",
        },
        {
          key: "aksi-pertama",
          text: "Apa aksi pertama yang dilakukan pengguna?",
          type: "single_select",
          options: ["Catat penjualan", "Lihat stok", "Tambah barang"],
        },
        {
          key: "fitur-wajib",
          text: "Pilih fitur yang paling wajib ada:",
          type: "multi_select",
          options: ["Hitung total", "Cetak struk", "Stok barang", "Laporan"],
        },
        { key: "alur-kerja", text: "Ceritakan alur kerja utama?", type: "text" },
        {
          key: "output-integrasi",
          text: "Output atau integrasi apa yang dibutuhkan?",
          type: "multi_select",
          options: ["Struk thermal", "Ekspor Excel"],
        },
        {
          key: "keunggulan-utama",
          text: "Keunggulan apa yang paling diharapkan?",
          type: "multi_select",
          options: ["Cepat", "Mudah dipakai"],
        },
        {
          key: "catatan-bebas",
          text: "Ada catatan tambahan atau gaya tampilan khusus?",
          type: "text",
        },
        {
          key: "aturan-khusus",
          text: "Ada batasan atau aturan khusus lainnya?",
          type: "text",
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects fewer than 3 questions, more than 8 questions, or duplicate keys", () => {
    const tooFew = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan pertama?", type: "text" },
      ],
    });
    expect(tooFew.success).toBe(false);

    const tooMany = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: Array.from({ length: 9 }, (_, idx) => ({
        key: `q-${idx + 1}`,
        text: `Pertanyaan ke-${idx + 1}?`,
        type: "text" as const,
      })),
    });
    expect(tooMany.success).toBe(false);

    const dupKeys = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "sama", text: "Pertanyaan satu?", type: "text" },
        { key: "sama", text: "Pertanyaan dua?", type: "text" },
        { key: "tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(dupKeys.success).toBe(false);
  });

  it("allows up to 20 selected/custom items on multi_select answers and up to 5000 chars on text answers", () => {
    const ok = saveAnswerItemSchema.safeParse({
      key: "fitur-wajib",
      value: Array.from({ length: 12 }, (_, i) => `Fitur ${i + 1}`),
      skipped: false,
    });
    expect(ok.success).toBe(true);

    const longTextOk = saveAnswerItemSchema.safeParse({
      key: "alur-kerja",
      value: "A".repeat(5000),
      skipped: false,
    });
    expect(longTextOk.success).toBe(true);

    const longTextTooBig = saveAnswerItemSchema.safeParse({
      key: "alur-kerja",
      value: "A".repeat(5001),
      skipped: false,
    });
    expect(longTextTooBig.success).toBe(false);
  });

  it("requires 2..6 options (max 40 chars each) for select questions", () => {
    const missingOptions = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        { key: "q-dua", text: "Pertanyaan dua?", type: "single_select" },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(missingOptions.success).toBe(false);

    const longOption = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "q-dua",
          text: "Pertanyaan dua?",
          type: "single_select",
          options: ["Opsi valid", "A".repeat(41)],
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(longOption.success).toBe(false);
  });

  it("accepts optional normalized platforms, storage_mode, and template_slug metadata on saveQuestionsSchema", () => {
    const parsed = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        { key: "q-dua", text: "Pertanyaan dua?", type: "text" },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
      platforms: ["mobile", "web", "mobile"],
      storage_mode: "non_local",
      template_slug: " monorepo-web-mobile-pg ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.platforms).toEqual(["web", "mobile"]);
      expect(parsed.data.storage_mode).toBe("non_local");
      expect(parsed.data.template_slug).toBe("monorepo-web-mobile-pg");
    }

    const invalidPlatform = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        { key: "q-dua", text: "Pertanyaan dua?", type: "text" },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
      platforms: ["smartwatch"],
    });
    expect(invalidPlatform.success).toBe(false);
  });

  it("rejects duplicate options and max_select exceeding options length", () => {
    const dupOpts = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "q-dua",
          text: "Pertanyaan dua?",
          type: "single_select",
          options: ["Web", "web"],
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(dupOpts.success).toBe(false);

    const excessMax = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "q-dua",
          text: "Pertanyaan dua?",
          type: "multi_select",
          options: ["Web", "Mobile"],
          max_select: 3,
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(excessMax.success).toBe(false);
  });
});

