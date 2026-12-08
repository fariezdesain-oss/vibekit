import { Unzip, UnzipInflate } from "fflate";
import { extractText } from "unpdf";
import {
  ACCEPT_PROJECT_ATTACHMENT_ATTR,
  computeRemainingAttachmentSlots,
  formatAttachmentBytes,
  MAX_OFFICE_UNZIPPED_BYTES,
  MAX_PROJECT_ATTACHMENT_BYTES,
  MAX_PROJECT_ATTACHMENT_TEXT_CHARS,
  MAX_PROJECT_ATTACHMENT_TEXT_PER_FILE_MCP,
  MAX_PROJECT_ATTACHMENTS,
  type ProjectAttachmentKind,
  type ProjectAttachmentMeta,
  type ProjectAttachmentRecord,
  sanitizeAttachmentFilename,
} from "./project-attachment-meta";

export {
  ACCEPT_PROJECT_ATTACHMENT_ATTR,
  computeRemainingAttachmentSlots,
  formatAttachmentBytes,
  MAX_OFFICE_UNZIPPED_BYTES,
  MAX_PROJECT_ATTACHMENT_BYTES,
  MAX_PROJECT_ATTACHMENT_TEXT_CHARS,
  MAX_PROJECT_ATTACHMENT_TEXT_PER_FILE_MCP,
  MAX_PROJECT_ATTACHMENTS,
  type ProjectAttachmentKind,
  type ProjectAttachmentMeta,
  type ProjectAttachmentRecord,
  sanitizeAttachmentFilename,
};

type FormatFamily = "image" | "text" | "docx" | "xlsx" | "pdf";

interface AllowedAttachmentSpec {
  mimeType: string;
  kind: ProjectAttachmentKind;
  family: FormatFamily;
}

const MIME_SPEC_MAP = new Map<string, AllowedAttachmentSpec>([
  ["image/png", { mimeType: "image/png", kind: "image", family: "image" }],
  ["image/jpeg", { mimeType: "image/jpeg", kind: "image", family: "image" }],
  ["image/jpg", { mimeType: "image/jpeg", kind: "image", family: "image" }],
  ["image/webp", { mimeType: "image/webp", kind: "image", family: "image" }],
  ["text/plain", { mimeType: "text/plain", kind: "text", family: "text" }],
  ["text/markdown", { mimeType: "text/markdown", kind: "text", family: "text" }],
  ["text/x-markdown", { mimeType: "text/markdown", kind: "text", family: "text" }],
  ["text/csv", { mimeType: "text/csv", kind: "text", family: "text" }],
  ["application/csv", { mimeType: "text/csv", kind: "text", family: "text" }],
  ["application/json", { mimeType: "application/json", kind: "text", family: "text" }],
  ["text/yaml", { mimeType: "text/yaml", kind: "text", family: "text" }],
  ["application/x-yaml", { mimeType: "text/yaml", kind: "text", family: "text" }],
  ["application/yaml", { mimeType: "text/yaml", kind: "text", family: "text" }],
  ["application/sql", { mimeType: "application/sql", kind: "text", family: "text" }],
  ["text/x-sql", { mimeType: "application/sql", kind: "text", family: "text" }],
  ["text/html", { mimeType: "text/html", kind: "text", family: "text" }],
  ["text/css", { mimeType: "text/css", kind: "text", family: "text" }],
  ["image/svg+xml", { mimeType: "image/svg+xml", kind: "text", family: "text" }],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    {
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      kind: "text",
      family: "docx",
    },
  ],
  [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    {
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      kind: "text",
      family: "xlsx",
    },
  ],
  [
    "application/pdf",
    { mimeType: "application/pdf", kind: "text", family: "pdf" },
  ],
]);

const EXT_SPEC_MAP = new Map<string, AllowedAttachmentSpec>([
  [".png", { mimeType: "image/png", kind: "image", family: "image" }],
  [".jpg", { mimeType: "image/jpeg", kind: "image", family: "image" }],
  [".jpeg", { mimeType: "image/jpeg", kind: "image", family: "image" }],
  [".webp", { mimeType: "image/webp", kind: "image", family: "image" }],
  [".txt", { mimeType: "text/plain", kind: "text", family: "text" }],
  [".log", { mimeType: "text/plain", kind: "text", family: "text" }],
  [".md", { mimeType: "text/markdown", kind: "text", family: "text" }],
  [".markdown", { mimeType: "text/markdown", kind: "text", family: "text" }],
  [".csv", { mimeType: "text/csv", kind: "text", family: "text" }],
  [".json", { mimeType: "application/json", kind: "text", family: "text" }],
  [".yaml", { mimeType: "text/yaml", kind: "text", family: "text" }],
  [".yml", { mimeType: "text/yaml", kind: "text", family: "text" }],
  [".sql", { mimeType: "application/sql", kind: "text", family: "text" }],
  [".html", { mimeType: "text/html", kind: "text", family: "text" }],
  [".htm", { mimeType: "text/html", kind: "text", family: "text" }],
  [".css", { mimeType: "text/css", kind: "text", family: "text" }],
  [".svg", { mimeType: "image/svg+xml", kind: "text", family: "text" }],
  [
    ".docx",
    {
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      kind: "text",
      family: "docx",
    },
  ],
  [
    ".xlsx",
    {
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      kind: "text",
      family: "xlsx",
    },
  ],
  [
    ".pdf",
    { mimeType: "application/pdf", kind: "text", family: "pdf" },
  ],
]);

function resolveExtension(filename: string): string {
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf(".");
  return dot >= 0 ? lower.slice(dot) : "";
}

function resolveAllowedAttachmentType(
  mimeType: string,
  filename: string,
): AllowedAttachmentSpec | null {
  const extSpec = EXT_SPEC_MAP.get(resolveExtension(filename));
  const normalizedMime = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  const mimeSpec = MIME_SPEC_MAP.get(normalizedMime);

  if (extSpec && mimeSpec && extSpec.mimeType !== mimeSpec.mimeType) {
    // Allow browsers reporting generic text/plain or octet-stream for text/sql/yaml/md extensions
    if (
      extSpec.kind === "text" &&
      (normalizedMime === "text/plain" ||
        normalizedMime === "application/octet-stream")
    ) {
      return extSpec;
    }
    if (
      extSpec.family === "pdf" ||
      extSpec.family === "docx" ||
      extSpec.family === "xlsx"
    ) {
      if (normalizedMime === "application/octet-stream") {
        return extSpec;
      }
    }
    return null;
  }

  if (extSpec) return extSpec;
  if (mimeSpec) return mimeSpec;
  return null;
}

function startsWithBytes(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

function hasPkZipHeader(bytes: Uint8Array): boolean {
  return startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]);
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff
        ? String.fromCodePoint(cp)
        : "";
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff
        ? String.fromCodePoint(cp)
        : "";
    })
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

function stripXmlTags(xml: string): string {
  return decodeXmlEntities(xml.replace(/<[^>]+>/g, ""));
}

const MAX_OFFICE_UNZIP_ENTRIES = 500;

function unzipOfficeDocument(
  bytes: Uint8Array,
): { ok: true; files: Record<string, Uint8Array> } | { ok: false; message: string } {
  const files: Record<string, Uint8Array> = {};
  let entryCount = 0;
  let declaredTotal = 0;
  let actualTotal = 0;
  let bombError = false;
  let parseError = false;

  const unzipper = new Unzip((file) => {
    if (bombError || parseError) return;
    entryCount += 1;
    if (entryCount > MAX_OFFICE_UNZIP_ENTRIES) {
      parseError = true;
      return;
    }
    if (typeof file.originalSize === "number" && file.originalSize > 0) {
      declaredTotal += file.originalSize;
      if (declaredTotal > MAX_OFFICE_UNZIPPED_BYTES) {
        bombError = true;
        return;
      }
    }

    const chunks: Uint8Array[] = [];
    let fileBytes = 0;
    file.ondata = (err, data, final) => {
      if (bombError || parseError) return;
      if (err) {
        parseError = true;
        return;
      }
      if (data && data.byteLength > 0) {
        actualTotal += data.byteLength;
        if (actualTotal > MAX_OFFICE_UNZIPPED_BYTES) {
          bombError = true;
          chunks.length = 0;
          return;
        }
        chunks.push(data);
        fileBytes += data.byteLength;
      }
      if (final) {
        const merged = new Uint8Array(fileBytes);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        files[file.name] = merged;
      }
    };
    file.start();
  });
  unzipper.register(UnzipInflate);

  try {
    const SLICE_SIZE = 65_536;
    for (let pos = 0; pos < bytes.byteLength; pos += SLICE_SIZE) {
      if (bombError || parseError) break;
      const end = Math.min(pos + SLICE_SIZE, bytes.byteLength);
      unzipper.push(bytes.subarray(pos, end), end >= bytes.byteLength);
    }
  } catch {
    parseError = true;
  }

  if (bombError) {
    return {
      ok: false,
      message: "Ukuran isi dokumen Office setelah diekstrak melebihi batas aman 10 MB.",
    };
  }
  if (parseError || entryCount === 0) {
    return {
      ok: false,
      message: "Arsip dokumen Office rusak atau tidak dapat dibuka.",
    };
  }

  return { ok: true, files };
}

function extractDocxText(files: Record<string, Uint8Array>): string {
  const docEntry = files["word/document.xml"];
  if (!docEntry) return "";
  const xml = new TextDecoder("utf-8", { fatal: false }).decode(docEntry);

  const paragraphs = xml.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
  const lines: string[] = [];

  for (const para of paragraphs) {
    const tokens =
      para.match(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>/g) ??
      [];
    const text = tokens
      .map((tok) => {
        if (/^<w:tab\b/.test(tok)) return "\t";
        if (/^<w:br\b/.test(tok)) return "\n";
        return stripXmlTags(tok);
      })
      .join("")
      .trim();
    if (text) {
      lines.push(text);
    }
  }

  if (lines.length === 0) {
    return stripXmlTags(xml).replace(/\s+/g, " ").trim();
  }
  return lines.join("\n");
}

function extractXlsxText(files: Record<string, Uint8Array>): string {
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const sharedStrings: string[] = [];

  const sharedEntry = files["xl/sharedStrings.xml"];
  if (sharedEntry) {
    const ssXml = decoder.decode(sharedEntry);
    const items = ssXml.match(/<si\b[\s\S]*?<\/si>/g) ?? [];
    for (const item of items) {
      const texts = item.match(/<t(?:\s[^>]*)?>[\s\S]*?<\/t>/g) ?? [];
      sharedStrings.push(texts.map((t) => stripXmlTags(t)).join(""));
    }
  }

  const sheetPaths = Object.keys(files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = Number.parseInt(a.match(/(\d+)/)?.[1] ?? "0", 10);
      const numB = Number.parseInt(b.match(/(\d+)/)?.[1] ?? "0", 10);
      return numA - numB;
    });

  const sections: string[] = [];
  for (const sheetPath of sheetPaths) {
    const sheetBytes = files[sheetPath];
    if (!sheetBytes) continue;
    const sheetXml = decoder.decode(sheetBytes);
    const rows = sheetXml.match(/<row\b[\s\S]*?<\/row>/g) ?? [];
    const rowLines: string[] = [];

    for (const rowXml of rows) {
      const cells =
        rowXml.match(
          /<c\b(?:[^>"'/]|"[^"]*"|'[^']*'|\/(?!>))*(?:\/>|>[\s\S]*?<\/c>)/g,
        ) ?? [];
      const values: string[] = [];
      for (const cellXml of cells) {
        if (/\/>$/.test(cellXml)) {
          values.push("");
          continue;
        }
        const typeMatch = /\bt="([^"]+)"/.exec(cellXml);
        const cellType = typeMatch?.[1] ?? "";
        if (cellType === "inlineStr") {
          const isMatch = /<is>[\s\S]*?<\/is>/.exec(cellXml);
          values.push(isMatch ? stripXmlTags(isMatch[0]).trim() : "");
          continue;
        }
        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(cellXml);
        const rawVal = vMatch ? decodeXmlEntities(vMatch[1]!).trim() : "";
        if (cellType === "s") {
          const idx = Number.parseInt(rawVal, 10);
          values.push(
            Number.isFinite(idx) && sharedStrings[idx] !== undefined
              ? sharedStrings[idx]!
              : rawVal,
          );
        } else {
          values.push(rawVal);
        }
      }
      if (values.some((v) => v.length > 0)) {
        rowLines.push(values.join(" | "));
      }
    }

    if (rowLines.length > 0) {
      const sheetName = sheetPath.split("/").pop() ?? sheetPath;
      sections.push(`[${sheetName}]\n${rowLines.join("\n")}`);
    }
  }

  return sections.join("\n\n");
}

function normalizeExtractedText(raw: string): string {
  const clean = raw
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (clean.length <= MAX_PROJECT_ATTACHMENT_TEXT_CHARS) {
    return clean;
  }
  return `${clean.slice(0, MAX_PROJECT_ATTACHMENT_TEXT_CHARS)}\n...[teks dipotong pada batas ${MAX_PROJECT_ATTACHMENT_TEXT_CHARS.toLocaleString("id-ID")} karakter]`;
}

export type ParsedProjectAttachmentResult =
  | {
      ok: true;
      filename: string;
      mimeType: string;
      kind: ProjectAttachmentKind;
      sizeBytes: number;
      dataBase64: string | null;
      textContent: string | null;
    }
  | {
      ok: false;
      code: "VALIDATION_FAILED";
      message: string;
    };

export async function validateAndExtractProjectAttachment(params: {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}): Promise<ParsedProjectAttachmentResult> {
  const safeName = sanitizeAttachmentFilename(params.filename);

  if (params.bytes.byteLength === 0) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `File "${safeName}" kosong (0 byte). Pilih file yang berisi konten.`,
    };
  }

  if (params.bytes.byteLength > MAX_PROJECT_ATTACHMENT_BYTES) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `File "${safeName}" (${formatAttachmentBytes(params.bytes.byteLength)}) melebihi batas maksimal 2 MB per file.`,
    };
  }

  const spec = resolveAllowedAttachmentType(params.mimeType, safeName);
  if (!spec) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `Format file "${safeName}" belum didukung. Gunakan PNG, JPEG, WebP, PDF, DOCX, XLSX, MD, TXT, CSV, JSON, YAML, SQL, HTML, CSS, atau SVG.`,
    };
  }

  if (spec.family === "image") {
    if (spec.mimeType === "image/png") {
      if (
        !startsWithBytes(
          params.bytes,
          [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
        )
      ) {
        return {
          ok: false,
          code: "VALIDATION_FAILED",
          message: `Isi file "${safeName}" tidak cocok dengan format PNG asli.`,
        };
      }
    } else if (spec.mimeType === "image/jpeg") {
      if (!startsWithBytes(params.bytes, [0xff, 0xd8, 0xff])) {
        return {
          ok: false,
          code: "VALIDATION_FAILED",
          message: `Isi file "${safeName}" tidak cocok dengan format JPEG asli.`,
        };
      }
    } else if (spec.mimeType === "image/webp") {
      const isRiff = startsWithBytes(params.bytes, [0x52, 0x49, 0x46, 0x46]);
      const isWebp =
        params.bytes.length >= 12 &&
        params.bytes[8] === 0x57 &&
        params.bytes[9] === 0x45 &&
        params.bytes[10] === 0x42 &&
        params.bytes[11] === 0x50;
      if (!isRiff || !isWebp) {
        return {
          ok: false,
          code: "VALIDATION_FAILED",
          message: `Isi file "${safeName}" tidak cocok dengan format WebP asli.`,
        };
      }
    }

    return {
      ok: true,
      filename: safeName,
      mimeType: spec.mimeType,
      kind: "image",
      sizeBytes: params.bytes.byteLength,
      dataBase64: Buffer.from(params.bytes).toString("base64"),
      textContent: null,
    };
  }

  if (spec.family === "text") {
    if (params.bytes.includes(0)) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `File teks "${safeName}" mengandung byte biner yang tidak valid.`,
      };
    }
    let decoded = "";
    try {
      decoded = new TextDecoder("utf-8", { fatal: true }).decode(params.bytes);
    } catch {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `File "${safeName}" harus menggunakan encoding teks UTF-8.`,
      };
    }

    if (decoded.length > MAX_PROJECT_ATTACHMENT_TEXT_CHARS) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi teks file "${safeName}" (${decoded.length.toLocaleString("id-ID")} karakter) melebihi batas maksimal ${MAX_PROJECT_ATTACHMENT_TEXT_CHARS.toLocaleString("id-ID")} karakter.`,
      };
    }

    return {
      ok: true,
      filename: safeName,
      mimeType: spec.mimeType,
      kind: "text",
      sizeBytes: params.bytes.byteLength,
      dataBase64: null,
      textContent: decoded,
    };
  }

  if (spec.family === "docx" || spec.family === "xlsx") {
    if (!hasPkZipHeader(params.bytes)) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi file "${safeName}" tidak cocok dengan format dokumen ${spec.family.toUpperCase()} asli.`,
      };
    }
    const unzipped = unzipOfficeDocument(params.bytes);
    if (!unzipped.ok) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: unzipped.message,
      };
    }

    const extractedRaw =
      spec.family === "docx"
        ? extractDocxText(unzipped.files)
        : extractXlsxText(unzipped.files);
    const extracted = normalizeExtractedText(extractedRaw);
    if (extracted.length === 0) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Dokumen "${safeName}" tidak memiliki teks yang dapat diekstrak.`,
      };
    }

    return {
      ok: true,
      filename: safeName,
      mimeType: spec.mimeType,
      kind: "text",
      sizeBytes: params.bytes.byteLength,
      dataBase64: null,
      textContent: extracted,
    };
  }

  // PDF family
  if (!startsWithBytes(params.bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `Isi file "${safeName}" tidak cocok dengan format PDF asli.`,
    };
  }

  let pdfText = "";
  try {
    const result = await extractText(params.bytes, { mergePages: true });
    pdfText = normalizeExtractedText(result.text ?? "");
  } catch {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `PDF "${safeName}" tidak dapat dibaca (terenkripsi atau rusak). Unggah PDF tanpa sandi atau tangkapan layar PNG/JPEG.`,
    };
  }

  if (pdfText.length < 3) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `PDF "${safeName}" tidak mengandung teks yang dapat diekstrak (kemungkinan hasil scan gambar). Unggah tangkapan layar (PNG/JPEG) atau PDF berbasis teks.`,
    };
  }

  return {
    ok: true,
    filename: safeName,
    mimeType: spec.mimeType,
    kind: "text",
    sizeBytes: params.bytes.byteLength,
    dataBase64: null,
    textContent: pdfText,
  };
}

export interface McpProjectAttachmentItem {
  id: string;
  filename: string;
  mime_type: string;
  kind: ProjectAttachmentKind;
  size_bytes: number;
  has_image_block: boolean;
  source?: "idea" | "designkit";
  text_content?: string;
  truncated?: boolean;
}

export interface McpProjectImageBlock {
  type: "image";
  data: string;
  mimeType: string;
}

export function buildMcpProjectAttachmentPayload(
  attachments: ReadonlyArray<ProjectAttachmentRecord>,
  options?: {
    source?: "idea" | "designkit";
    maxTextCharsPerFile?: number;
  },
): {
  items: McpProjectAttachmentItem[];
  imageBlocks: McpProjectImageBlock[];
} {
  const maxChars =
    options?.maxTextCharsPerFile ?? MAX_PROJECT_ATTACHMENT_TEXT_PER_FILE_MCP;
  const items: McpProjectAttachmentItem[] = [];
  const imageBlocks: McpProjectImageBlock[] = [];

  for (const att of attachments) {
    const hasImageBlock = att.kind === "image" && Boolean(att.dataBase64);
    const item: McpProjectAttachmentItem = {
      id: att.id,
      filename: att.filename,
      mime_type: att.mimeType,
      kind: att.kind,
      size_bytes: att.sizeBytes,
      has_image_block: hasImageBlock,
      ...(options?.source ? { source: options.source } : {}),
    };

    if (att.kind === "text" && att.textContent !== null) {
      if (att.textContent.length > maxChars) {
        item.text_content = att.textContent.slice(0, maxChars);
        item.truncated = true;
      } else {
        item.text_content = att.textContent;
      }
    }

    items.push(item);

    if (hasImageBlock && att.dataBase64) {
      imageBlocks.push({
        type: "image",
        data: att.dataBase64,
        mimeType: att.mimeType,
      });
    }
  }

  return { items, imageBlocks };
}

export function formatAttachmentContentDisposition(
  disposition: "inline" | "attachment",
  filename: string,
): string {
  const safe = sanitizeAttachmentFilename(filename).replace(/["\\]/g, "_");
  const asciiFallback = safe.replace(/[^\x20-\x7e]/g, "_");
  const encoded = encodeURIComponent(safe);
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}
