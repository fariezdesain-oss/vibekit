import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  computeRemainingAttachmentSlots,
  formatAttachmentExtensionLabel,
  MAX_PROJECT_ATTACHMENT_BYTES,
  MAX_PROJECT_ATTACHMENT_TEXT_PER_FILE_MCP,
  MAX_PROJECT_ATTACHMENTS,
  sanitizeAttachmentFilename,
  validateClientSelectedAttachmentFile,
} from "@/core/project-attachment-meta";
import {
  buildMcpProjectAttachmentPayload,
  formatAttachmentContentDisposition,
  validateAndExtractProjectAttachment,
} from "@/core/project-attachments";

const PNG_MAGIC = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

const WEBP_MAGIC = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

/** Build a valid minimal single-page uncompressed PDF containing `text`. */
function buildMinimalPdfBytes(text: string): Uint8Array {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

describe("Project Idea Attachments — Core Validation & Extractors", () => {
  it("validates PNG, JPEG, WebP magic bytes and rejects spoofed image headers", async () => {
    const pngOk = await validateAndExtractProjectAttachment({
      filename: "mockup.png",
      mimeType: "image/png",
      bytes: PNG_MAGIC,
    });
    expect(pngOk.ok).toBe(true);
    if (pngOk.ok) {
      expect(pngOk.kind).toBe("image");
      expect(pngOk.mimeType).toBe("image/png");
      expect(pngOk.dataBase64).toBeTruthy();
      expect(pngOk.textContent).toBeNull();
    }

    const jpgOk = await validateAndExtractProjectAttachment({
      filename: "foto.jpg",
      mimeType: "image/jpeg",
      bytes: JPEG_MAGIC,
    });
    expect(jpgOk.ok).toBe(true);

    const webpOk = await validateAndExtractProjectAttachment({
      filename: "banner.webp",
      mimeType: "image/webp",
      bytes: WEBP_MAGIC,
    });
    expect(webpOk.ok).toBe(true);

    const spoofedPng = await validateAndExtractProjectAttachment({
      filename: "fake.png",
      mimeType: "image/png",
      bytes: new TextEncoder().encode("<script>alert(1)</script>"),
    });
    expect(spoofedPng.ok).toBe(false);
    if (!spoofedPng.ok) {
      expect(spoofedPng.message).toContain("PNG asli");
    }
  });

  it("extracts UTF-8 text/data/code formats and rejects empty files, >2MB files, and binary null bytes", async () => {
    const sqlBytes = new TextEncoder().encode(
      "CREATE TABLE orders (id uuid PRIMARY KEY, total_cents int NOT NULL);",
    );
    const sqlOk = await validateAndExtractProjectAttachment({
      filename: "schema.sql",
      mimeType: "application/octet-stream",
      bytes: sqlBytes,
    });
    expect(sqlOk.ok).toBe(true);
    if (sqlOk.ok) {
      expect(sqlOk.kind).toBe("text");
      expect(sqlOk.mimeType).toBe("application/sql");
      expect(sqlOk.textContent).toContain("CREATE TABLE orders");
    }

    const svgOk = await validateAndExtractProjectAttachment({
      filename: "diagram.svg",
      mimeType: "image/svg+xml",
      bytes: new TextEncoder().encode('<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>'),
    });
    expect(svgOk.ok).toBe(true);
    if (svgOk.ok) {
      expect(svgOk.kind).toBe("text");
    }

    const empty = await validateAndExtractProjectAttachment({
      filename: "empty.md",
      mimeType: "text/markdown",
      bytes: new Uint8Array(),
    });
    expect(empty.ok).toBe(false);

    const oversize = await validateAndExtractProjectAttachment({
      filename: "big.txt",
      mimeType: "text/plain",
      bytes: new Uint8Array(MAX_PROJECT_ATTACHMENT_BYTES + 1),
    });
    expect(oversize.ok).toBe(false);

    const withNull = await validateAndExtractProjectAttachment({
      filename: "bad.csv",
      mimeType: "text/csv",
      bytes: new Uint8Array([0x61, 0x00, 0x62]),
    });
    expect(withNull.ok).toBe(false);
  });

  it("extracts paragraphs from DOCX and cells/sharedStrings from XLSX, while blocking zip-bombs", async () => {
    const docxBytes = zipSync({
      "word/document.xml": strToU8(
        `<w:document><w:body><w:p><w:r><w:t>Spesifikasi Kasir &amp; Inventori</w:t></w:r></w:p><w:p><w:r><w:t>Support QRIS</w:t></w:r></w:p></w:body></w:document>`,
      ),
    });
    const docxRes = await validateAndExtractProjectAttachment({
      filename: "brief.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: docxBytes,
    });
    expect(docxRes.ok).toBe(true);
    if (docxRes.ok) {
      expect(docxRes.textContent).toContain("Spesifikasi Kasir & Inventori");
      expect(docxRes.textContent).toContain("Support QRIS");
    }

    const xlsxBytes = zipSync({
      "xl/sharedStrings.xml": strToU8(
        `<sst><si><t>Produk</t></si><si><t>Kopi Susu</t></si></sst>`,
      ),
      "xl/worksheets/sheet1.xml": strToU8(
        `<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>Harga</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>18000</v></c></row></sheetData></worksheet>`,
      ),
    });
    const xlsxRes = await validateAndExtractProjectAttachment({
      filename: "menu.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      bytes: xlsxBytes,
    });
    expect(xlsxRes.ok).toBe(true);
    if (xlsxRes.ok) {
      expect(xlsxRes.textContent).toContain("[sheet1.xml]");
      expect(xlsxRes.textContent).toContain("Produk | Harga");
      expect(xlsxRes.textContent).toContain("Kopi Susu | 18000");
    }

    // Highly compressible zeroed XML triggers 10 MB unzipped bomb guard while compressed file < 2 MB
    const zipBombBytes = zipSync({
      "word/document.xml": new Uint8Array(11 * 1024 * 1024),
    });
    expect(zipBombBytes.byteLength).toBeLessThan(MAX_PROJECT_ATTACHMENT_BYTES);
    const bombRes = await validateAndExtractProjectAttachment({
      filename: "bomb.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: zipBombBytes,
    });
    expect(bombRes.ok).toBe(false);
    if (!bombRes.ok) {
      expect(bombRes.message).toContain("10 MB");
    }

    // Malformed numeric XML entities > 0x10FFFF must not throw RangeError
    const malformedDocx = zipSync({
      "word/document.xml": strToU8(
        `<w:document><w:body><w:p><w:r><w:t>Baris satu</w:t><w:br/><w:t>Baris dua &#x110000; &#9999999;</w:t></w:r></w:p></w:body></w:document>`,
      ),
    });
    const malformedRes = await validateAndExtractProjectAttachment({
      filename: "breaks.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: malformedDocx,
    });
    expect(malformedRes.ok).toBe(true);
    if (malformedRes.ok) {
      expect(malformedRes.textContent).toContain("Baris satu\nBaris dua");
    }

    // Self-closing empty XLSX cell must not swallow the adjacent shared-string cell type
    const selfClosingXlsx = zipSync({
      "xl/sharedStrings.xml": strToU8(`<sst><si><t>Nasi Goreng</t></si></sst>`),
      "xl/worksheets/sheet1.xml": strToU8(
        `<worksheet><sheetData><row r="1"><c r="A1" t="n"/><c r="B1" t="s"><v>0</v></c></row></sheetData></worksheet>`,
      ),
    });
    const selfClosingRes = await validateAndExtractProjectAttachment({
      filename: "selfclosing.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      bytes: selfClosingXlsx,
    });
    expect(selfClosingRes.ok).toBe(true);
    if (selfClosingRes.ok) {
      expect(selfClosingRes.textContent).toContain("Nasi Goreng");
    }

    // Forged ZIP header (originalSize overwritten to 0) must still abort streaming inflate > 10 MB
    const forgedBomb = new Uint8Array(zipBombBytes);
    // Zero out local file header originalSize (offset 22..25) and central directory originalSize
    for (let i = 0; i <= forgedBomb.length - 4; i += 1) {
      if (
        forgedBomb[i] === 0x50 &&
        forgedBomb[i + 1] === 0x4b &&
        forgedBomb[i + 2] === 0x03 &&
        forgedBomb[i + 3] === 0x04
      ) {
        forgedBomb.fill(0, i + 22, i + 26);
      }
      if (
        forgedBomb[i] === 0x50 &&
        forgedBomb[i + 1] === 0x4b &&
        forgedBomb[i + 2] === 0x01 &&
        forgedBomb[i + 3] === 0x02
      ) {
        forgedBomb.fill(0, i + 24, i + 28);
      }
    }
    const forgedBombRes = await validateAndExtractProjectAttachment({
      filename: "forged-bomb.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: forgedBomb,
    });
    expect(forgedBombRes.ok).toBe(false);
    if (!forgedBombRes.ok) {
      expect(forgedBombRes.message).toContain("10 MB");
    }
  });

  it("extracts text from real PDF via unpdf and fails closed on empty/scanned PDF", async () => {
    const validPdf = buildMinimalPdfBytes("Rencana Aplikasi Klinik Gigi VibeKit");
    const pdfOk = await validateAndExtractProjectAttachment({
      filename: "spesifikasi.pdf",
      mimeType: "application/pdf",
      bytes: validPdf,
    });
    expect(pdfOk.ok).toBe(true);
    if (pdfOk.ok) {
      expect(pdfOk.kind).toBe("text");
      expect(pdfOk.mimeType).toBe("application/pdf");
      expect(pdfOk.textContent).toContain("Rencana Aplikasi Klinik Gigi VibeKit");
    }

    const emptyTextPdf = buildMinimalPdfBytes("");
    const pdfEmpty = await validateAndExtractProjectAttachment({
      filename: "scan.pdf",
      mimeType: "application/pdf",
      bytes: emptyTextPdf,
    });
    expect(pdfEmpty.ok).toBe(false);
    if (!pdfEmpty.ok) {
      expect(pdfEmpty.message).toContain("scan");
    }
  });

  it("builds MCP attachment payload with per-file truncation, imageBlocks, slot helper, and safe Content-Disposition", () => {
    const longText = "x".repeat(MAX_PROJECT_ATTACHMENT_TEXT_PER_FILE_MCP + 500);
    const payload = buildMcpProjectAttachmentPayload(
      [
        {
          id: "att-1",
          filename: "wireframe.png",
          mimeType: "image/png",
          kind: "image",
          sizeBytes: 1200,
          createdAt: "2026-11-30T00:00:00.000Z",
          dataBase64: "AQID",
          textContent: null,
        },
        {
          id: "att-2",
          filename: "prd-draft.md",
          mimeType: "text/markdown",
          kind: "text",
          sizeBytes: 25000,
          createdAt: "2026-11-30T00:01:00.000Z",
          dataBase64: null,
          textContent: longText,
        },
      ],
      { source: "idea" },
    );

    expect(payload.items).toHaveLength(2);
    expect(payload.items[0]).toMatchObject({
      id: "att-1",
      source: "idea",
      has_image_block: true,
    });
    expect(payload.items[1]).toMatchObject({
      id: "att-2",
      source: "idea",
      truncated: true,
    });
    expect(payload.items[1]?.text_content).toHaveLength(
      MAX_PROJECT_ATTACHMENT_TEXT_PER_FILE_MCP,
    );
    expect(payload.imageBlocks).toEqual([
      { type: "image", data: "AQID", mimeType: "image/png" },
    ]);

    expect(computeRemainingAttachmentSlots(3, 1)).toBe(
      MAX_PROJECT_ATTACHMENTS - 4,
    );
    expect(computeRemainingAttachmentSlots(5, 2)).toBe(0);

    expect(sanitizeAttachmentFilename('../evil\r\n"name?.pdf')).toBe(
      "evilname.pdf",
    );
    expect(
      formatAttachmentContentDisposition("inline", 'foto "utama".png'),
    ).toContain('filename="foto utama.png"');

    expect(
      validateClientSelectedAttachmentFile({
        name: "draft.pdf",
        size: 1024,
        type: "application/pdf",
      }),
    ).toEqual({ ok: true, kind: "text" });
    expect(
      validateClientSelectedAttachmentFile({
        name: "bad.exe",
        size: 100,
        type: "application/x-msdownload",
      }).ok,
    ).toBe(false);
    expect(formatAttachmentExtensionLabel("schema.sql")).toBe("SQL");
  });

  it("normalizes text/x-sql to application/sql for .sql files", async () => {
    const sqlRes = await validateAndExtractProjectAttachment({
      filename: "schema.sql",
      mimeType: "text/x-sql",
      bytes: strToU8("CREATE TABLE users (id UUID PRIMARY KEY);"),
    });
    expect(sqlRes.ok).toBe(true);
    if (sqlRes.ok) {
      expect(sqlRes.mimeType).toBe("application/sql");
    }
  });

  it("rejects disallowed file extensions even when Content-Type is text/plain", async () => {
    const exeRes = await validateAndExtractProjectAttachment({
      filename: "payload.exe",
      mimeType: "text/plain",
      bytes: strToU8("echo evil"),
    });
    expect(exeRes.ok).toBe(false);

    const shRes = await validateAndExtractProjectAttachment({
      filename: "script.sh",
      mimeType: "text/plain",
      bytes: strToU8("#!/bin/sh\nrm -rf /"),
    });
    expect(shRes.ok).toBe(false);
  });
});
