import { describe, expect, it } from "vitest";
import {
  buildMcpReferencePayload,
  computeRemainingReferenceSlots,
  DESIGN_BRIEF_MAX_LENGTH,
  formatContentDisposition,
  MAX_DESIGN_REFERENCE_BYTES,
  MAX_DESIGN_REFERENCE_TEXT_CHARS,
  MAX_DESIGN_REFERENCE_TEXT_PER_FILE_MCP,
  sanitizeReferenceFilename,
  validateAndExtractReferenceFile,
} from "@/core/design-references";
import { generateDesignMd } from "@/design/design-md";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { startDesignProjectSchema } from "@/lib/schemas/design";

describe("DesignKit brief & reference attachments", () => {
  it("sanitizes directory traversal and unsafe characters in reference filenames", () => {
    expect(sanitizeReferenceFilename("../../secret/referensi utama?.png")).toBe(
      "referensi utama-.png",
    );
    expect(sanitizeReferenceFilename("..")).toBe("referensi");
  });

  it("validates PNG, JPEG, WebP magic bytes and rejects spoofed binaries or unsupported PDF", () => {
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
    ]);
    const pngRes = validateAndExtractReferenceFile({
      filename: "home.png",
      mimeType: "image/png",
      bytes: validPng,
    });
    expect(pngRes.ok).toBe(true);
    if (pngRes.ok) {
      expect(pngRes.kind).toBe("image");
      expect(pngRes.dataBase64).toBe(Buffer.from(validPng).toString("base64"));
      expect(pngRes.textContent).toBeNull();
    }

    const fakePng = new TextEncoder().encode("not really a png");
    const fakeRes = validateAndExtractReferenceFile({
      filename: "fake.png",
      mimeType: "image/png",
      bytes: fakePng,
    });
    expect(fakeRes.ok).toBe(false);

    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    expect(
      validateAndExtractReferenceFile({
        filename: "photo.jpg",
        mimeType: "image/jpeg",
        bytes: validJpeg,
      }).ok,
    ).toBe(true);

    const validWebp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    expect(
      validateAndExtractReferenceFile({
        filename: "mockup.webp",
        mimeType: "image/webp",
        bytes: validWebp,
      }).ok,
    ).toBe(true);

    const validPdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n");
    const pdfRes = validateAndExtractReferenceFile({
      filename: "brief.pdf",
      mimeType: "application/pdf",
      bytes: validPdf,
    });
    expect(pdfRes.ok).toBe(false);
    if (!pdfRes.ok) {
      expect(pdfRes.code).toBe("VALIDATION_FAILED");
    }
  });

  it("validates UTF-8 text/code references, enforces 2 MB cap, and rejects unsupported types or null bytes", () => {
    const mdRes = validateAndExtractReferenceFile({
      filename: "style-guide.md",
      mimeType: "application/octet-stream",
      bytes: new TextEncoder().encode("# Panduan\nGunakan grid 12 kolom."),
    });
    expect(mdRes.ok).toBe(true);
    if (mdRes.ok) {
      expect(mdRes.kind).toBe("text");
      expect(mdRes.mimeType).toBe("text/markdown");
      expect(mdRes.textContent).toContain("grid 12 kolom");
    }

    const nullByteTxt = new Uint8Array([0x48, 0x69, 0x00, 0x21]);
    expect(
      validateAndExtractReferenceFile({
        filename: "binary.txt",
        mimeType: "text/plain",
        bytes: nullByteTxt,
      }).ok,
    ).toBe(false);

    const oversized = new Uint8Array(MAX_DESIGN_REFERENCE_BYTES + 1);
    oversized.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(
      validateAndExtractReferenceFile({
        filename: "huge.png",
        mimeType: "image/png",
        bytes: oversized,
      }).ok,
    ).toBe(false);

    expect(
      validateAndExtractReferenceFile({
        filename: "app.exe",
        mimeType: "application/x-msdownload",
        bytes: new Uint8Array([0x4d, 0x5a]),
      }).ok,
    ).toBe(false);
  });

  it("builds MCP multimodal image blocks and truncates oversized text cleanly", () => {
    const longText = "a".repeat(MAX_DESIGN_REFERENCE_TEXT_PER_FILE_MCP + 200);
    const payload = buildMcpReferencePayload([
      {
        id: "ref-1",
        filename: "hero.png",
        mimeType: "image/png",
        kind: "image",
        sizeBytes: 1024,
        dataBase64: "iVBORw0KGgo=",
        textContent: null,
        createdAt: "2026-11-22T00:00:00.000Z",
      },
      {
        id: "ref-2",
        filename: "notes.md",
        mimeType: "text/markdown",
        kind: "text",
        sizeBytes: longText.length,
        dataBase64: null,
        textContent: longText,
        createdAt: "2026-11-22T00:00:01.000Z",
      },
      {
        id: "ref-3",
        filename: "legacy.pdf",
        mimeType: "application/pdf",
        kind: "binary",
        sizeBytes: 2048,
        dataBase64: "JVBERi0x",
        textContent: null,
        createdAt: "2026-11-22T00:00:02.000Z",
      },
    ]);

    expect(payload.imageBlocks).toEqual([
      { type: "image", data: "iVBORw0KGgo=", mimeType: "image/png" },
    ]);
    expect(payload.items[0]?.has_image_block).toBe(true);
    expect(payload.items[1]?.truncated).toBe(true);
    expect(payload.items[1]?.text_content?.length).toBe(
      MAX_DESIGN_REFERENCE_TEXT_PER_FILE_MCP,
    );
    expect(payload.items[2]?.unreadable_binary).toBe(true);
  });

  it("renders user brief and references in DESIGN.md and validates startDesignProjectSchema", () => {
    const valid = startDesignProjectSchema.safeParse({
      platform: "web",
      foundation_slug: "ramp",
      ui_style: "neo-brutalism",
      user_brief: "Prioritaskan tabel transaksi yang padat namun lega.",
    });
    expect(valid.success).toBe(true);

    const tooLong = startDesignProjectSchema.safeParse({
      platform: "web",
      foundation_slug: "ramp",
      ui_style: "neo-brutalism",
      user_brief: "x".repeat(DESIGN_BRIEF_MAX_LENGTH + 1),
    });
    expect(tooLong.success).toBe(false);

    const md = generateDesignMd({
      projectTitle: "Kasir Warung",
      platform: "web",
      foundation: DEFAULT_DESIGN_FOUNDATIONS[0]!,
      uiStyle: "neo-brutalism",
      tokens: DEFAULT_DESIGN_FOUNDATIONS[0]!.tokens,
      pages: [],
      userBrief: "Nuansa kasir terang dengan tombol bayar jelas.",
      references: [
        {
          filename: "kasir-ref.png",
          kind: "image",
          mimeType: "image/png",
          sizeBytes: 2048,
        },
      ],
    });
    expect(md).toContain("## 5. Arahan Desain & Referensi Pengguna");
    expect(md).toContain("Nuansa kasir terang dengan tombol bayar jelas.");
    expect(md).toContain("`kasir-ref.png`");
    expect(md).toContain("## 6. Catatan Agent");
  });

  it("formats Content-Disposition with pure ASCII fallback for non-ASCII filenames and rejects oversized text references", () => {
    const headerVal = formatContentDisposition("inline", "Cuplikan — Layar 🚀.png");
    expect(headerVal).toMatch(/^[\x20-\x7E]+$/);
    expect(() => new Headers({ "Content-Disposition": headerVal })).not.toThrow();
    expect(headerVal).toContain("filename*=UTF-8''Cuplikan%20%E2%80%94%20Layar%20%F0%9F%9A%80.png");
    expect(computeRemainingReferenceSlots(3, 2)).toBe(0);
    expect(computeRemainingReferenceSlots(2, 1)).toBe(2);
    expect(computeRemainingReferenceSlots(4, 3)).toBe(0);

    const hugeSvg = `<svg>${"a".repeat(MAX_DESIGN_REFERENCE_TEXT_CHARS + 100)}</svg>`;
    const res = validateAndExtractReferenceFile({
      filename: "huge.svg",
      mimeType: "image/svg+xml",
      bytes: new TextEncoder().encode(hugeSvg),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("VALIDATION_FAILED");
    }
  });
});
