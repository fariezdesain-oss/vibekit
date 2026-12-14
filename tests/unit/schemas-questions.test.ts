import { toJsonSchemaCompat } from "@modelcontextprotocol/sdk/server/zod-json-schema-compat.js";
import type { AnyObjectSchema } from "@modelcontextprotocol/sdk/server/zod-compat.js";
import { describe, expect, it } from "vitest";
import { saveAnswerItemSchema, saveQuestionsSchema } from "@/lib/schemas/questions";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

const opt = (label: string, description = "Penjelasan alur kerja singkat fitur ini.") => ({
  label,
  description,
});

describe("Questions Zod schema", () => {
  it("accepts 3 to 8 valid questions with unique kebab-case keys and structured options", () => {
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
          options: [
            opt("Catat penjualan", "Langsung masuk ke layar kasir untuk memindai barang dan hitung total."),
            opt("Lihat stok", "Membuka daftar stok barang dengan indikator stok menipis."),
            opt("Tambah barang", "Membuka form input barang baru beserta harga beli dan harga jual."),
          ],
        },
        {
          key: "fitur-wajib",
          text: "Pilih fitur yang paling wajib ada:",
          type: "multi_select",
          options: [
            opt("Hitung total", "Menghitung subtotal, diskon, dan kembalian otomatis saat transaksi."),
            opt("Cetak struk", "Mencetak struk ke printer thermal Bluetooth atau ekspor PDF."),
            opt("Stok barang", "Mengurangi stok otomatis setiap transaksi berhasil disimpan."),
            opt("Laporan", "Menampilkan rekap omzet harian dan barang paling laris."),
          ],
        },
        { key: "alur-kerja", text: "Ceritakan alur kerja utama?", type: "text" },
        {
          key: "output-integrasi",
          text: "Output atau integrasi apa yang dibutuhkan?",
          type: "multi_select",
          options: [
            opt("Struk thermal", "Format kertas 58mm/80mm untuk printer kasir."),
            opt("Ekspor Excel", "Unduh data penjualan bulanan dalam format spreadsheet."),
          ],
        },
        {
          key: "keunggulan-utama",
          text: "Keunggulan apa yang paling diharapkan?",
          type: "multi_select",
          options: [
            opt("Cepat", "Input transaksi selesai kurang dari tiga klik tanpa lag."),
            opt("Mudah dipakai", "Antarmuka ringkas dengan label jelas untuk kasir baru."),
          ],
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

  it("allows up to 50 selected/custom items on multi_select answers and rejects 51", () => {
    const ok = saveAnswerItemSchema.safeParse({
      key: "fitur-wajib",
      value: Array.from({ length: 35 }, (_, i) => `Fitur ${i + 1}`),
      skipped: false,
    });
    expect(ok.success).toBe(true);

    const maxOk = saveAnswerItemSchema.safeParse({
      key: "fitur-wajib",
      value: Array.from({ length: 50 }, (_, i) => `Fitur ${i + 1}`),
      skipped: false,
    });
    expect(maxOk.success).toBe(true);

    const tooMany = saveAnswerItemSchema.safeParse({
      key: "fitur-wajib",
      value: Array.from({ length: 51 }, (_, i) => `Fitur ${i + 1}`),
      skipped: false,
    });
    expect(tooMany.success).toBe(false);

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

  it("requires 2..30 structured options with label (max 40) and description (10..280) for select questions", () => {
    const missingOptions = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        { key: "q-dua", text: "Pertanyaan dua?", type: "single_select" },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(missingOptions.success).toBe(false);

    const plainStringsRejected = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "q-dua",
          text: "Pertanyaan dua?",
          type: "single_select",
          options: ["Opsi A", "Opsi B"],
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(plainStringsRejected.success).toBe(false);

    const shortDescRejected = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "q-dua",
          text: "Pertanyaan dua?",
          type: "single_select",
          options: [opt("Opsi A", "Pendek"), opt("Opsi B")],
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(shortDescRejected.success).toBe(false);

    const tooLongDescRejected = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "q-dua",
          text: "Pertanyaan dua?",
          type: "single_select",
          options: [opt("Opsi A", "A".repeat(281)), opt("Opsi B")],
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(tooLongDescRejected.success).toBe(false);

    const longOption = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "q-dua",
          text: "Pertanyaan dua?",
          type: "single_select",
          options: [opt("Opsi valid"), opt("A".repeat(41))],
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(longOption.success).toBe(false);

    const thirtyOptionsOk = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "fitur-utama",
          text: "Fitur mana saja yang Anda inginkan di versi pertama?",
          type: "multi_select",
          options: Array.from({ length: 30 }, (_, idx) =>
            opt(`Fitur ${idx + 1}`, `Alur kerja singkat untuk fitur ke-${idx + 1} agar user paham.`),
          ),
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(thirtyOptionsOk.success).toBe(true);

    const thirtyOneRejected = saveQuestionsSchema.safeParse({
      project_id: VALID_UUID,
      questions: [
        { key: "q-satu", text: "Pertanyaan satu?", type: "text" },
        {
          key: "fitur-utama",
          text: "Fitur mana saja yang Anda inginkan di versi pertama?",
          type: "multi_select",
          options: Array.from({ length: 31 }, (_, idx) =>
            opt(`Fitur ${idx + 1}`, `Alur kerja singkat untuk fitur ke-${idx + 1} agar user paham.`),
          ),
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(thirtyOneRejected.success).toBe(false);
  });

  it("converts saveQuestionsSchema to MCP JSON schema compat cleanly", () => {
    const jsonSchema = toJsonSchemaCompat(
      saveQuestionsSchema as unknown as AnyObjectSchema,
      { strictUnions: true, pipeStrategy: "input" },
    ) as { properties?: Record<string, unknown> };
    expect(jsonSchema.properties).toBeDefined();
    expect(JSON.stringify(jsonSchema)).toContain("description");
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
          options: [opt("Web"), opt("web")],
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
          options: [opt("Web"), opt("Mobile")],
          max_select: 3,
        },
        { key: "q-tiga", text: "Pertanyaan tiga?", type: "text" },
      ],
    });
    expect(excessMax.success).toBe(false);
  });
});

