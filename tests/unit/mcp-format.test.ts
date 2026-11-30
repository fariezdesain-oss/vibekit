import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  formatMcpError,
  formatMcpSuccess,
  formatZodMcpError,
} from "@/mcp/format";

describe("MCP response and error formatter", () => {
  it("formats standard ok response with structuredContent", () => {
    const result = formatMcpSuccess({
      summary: '5 pertanyaan tersimpan untuk project "Kasir Sederhana".',
      data: {
        question_count: 5,
        answer_url: "https://vibekit.test/app/p/123/questions",
      },
      nextSteps: [
        'Beri tahu user: buka tautan answer_url, jawab pertanyaan, tekan "Bikin Struktur".',
        'Minta user kembali ke sini dan mengetik "lanjut". JANGAN lanjut sebelum itu.',
        "Setelah user bilang lanjut, panggil get_answers dengan project_id yang sama.",
      ],
    });

    expect(result.isError).toBeUndefined();
    expect(result.structuredContent).toEqual({
      status: "ok",
      summary: '5 pertanyaan tersimpan untuk project "Kasir Sederhana".',
      data: {
        question_count: 5,
        answer_url: "https://vibekit.test/app/p/123/questions",
      },
      next_steps: [
        'Beri tahu user: buka tautan answer_url, jawab pertanyaan, tekan "Bikin Struktur".',
        'Minta user kembali ke sini dan mengetik "lanjut". JANGAN lanjut sebelum itu.',
        "Setelah user bilang lanjut, panggil get_answers dengan project_id yang sama.",
      ],
    });

    const text = result.content[0]?.type === "text" ? result.content[0].text : "";
    expect(text).toContain("STATUS: ok");
    expect(text).toContain("RINGKASAN: 5 pertanyaan tersimpan");
    expect(text).toContain("DATA:\n{");
    expect(text).toContain("LANGKAH_BERIKUTNYA:\n1. ");
    expect(text).toContain("\n2. ");
    expect(text).toContain("\n3. ");
  });

  it("formats standard error response with isError=true", () => {
    const result = formatMcpError({
      code: "FORBIDDEN_STAGE",
      problem: "Project masih di tahap questions dan jawaban belum dikirim.",
      fix: "Minta user menjawab pertanyaan di web lalu panggil get_answers.",
      example: { project_id: "<uuid>" },
    });

    expect(result.isError).toBe(true);
    const text = result.content[0]?.type === "text" ? result.content[0].text : "";
    expect(text).toContain("STATUS: error");
    expect(text).toContain("KODE: FORBIDDEN_STAGE");
    expect(text).toContain("MASALAH: Project masih di tahap questions");
    expect(text).toContain("PERBAIKI: Minta user menjawab pertanyaan");
    expect(text).toContain('CONTOH_BENAR:\n{"project_id":"<uuid>"}');
  });

  it("formats Zod validation errors listing field paths and messages", () => {
    const schema = z.object({
      features: z.array(
        z.object({
          phase: z.number().int().min(1).max(4),
          sub_features: z.array(z.string()).min(1, "minimal 1 item"),
        }),
      ),
    });

    const parsed = schema.safeParse({
      features: [{ phase: 5, sub_features: [] }],
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const result = formatZodMcpError(
      parsed.error,
      "Koreksi field di atas lalu panggil ulang save_structure.",
      { project_id: "<uuid>", features: [] },
    );

    expect(result.isError).toBe(true);
    const text = result.content[0]?.type === "text" ? result.content[0].text : "";
    expect(text).toContain("KODE: VALIDATION_FAILED");
    expect(text).toContain("features[0].phase:");
    expect(text).toContain("features[0].sub_features:");
  });

  it("caps inline image blocks within the safe Vercel payload budget while appending an explanatory note", () => {
    const bigImg = "A".repeat(2_000_000);
    const result = formatMcpSuccess({
      summary: "Multi-image payload",
      data: { ok: true },
      nextSteps: ["Lanjut"],
      extraContent: [
        { type: "image", data: bigImg, mimeType: "image/png" },
        { type: "image", data: bigImg, mimeType: "image/png" },
      ],
    });
    const images = result.content.filter((c) => c.type === "image");
    expect(images).toHaveLength(1);
    const note = result.content[result.content.length - 1];
    expect(note?.type).toBe("text");
    if (note?.type === "text") {
      expect(note.text).toContain("1 blok gambar inline dilewati");
    }
  });
});

