import { describe, expect, it } from "vitest";
import { saveQuestionsSchema } from "@/lib/schemas/questions";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Questions Zod schema", () => {
  it("accepts 3 to 7 valid questions with unique kebab-case keys", () => {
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
          text: "Pilih tiga fitur paling wajib ada:",
          type: "multi_select",
          options: ["Hitung total", "Cetak struk", "Stok barang", "Laporan"],
          max_select: 3,
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects fewer than 3 questions or duplicate keys", () => {
    const tooFew = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan pertama?", type: "text" },
      ],
    });
    expect(tooFew.success).toBe(false);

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
});

