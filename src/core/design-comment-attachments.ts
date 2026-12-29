import {
  formatReferenceBytes,
  sanitizeReferenceFilename,
} from "@/core/design-references";
import { extractXlsxText } from "@/core/project-attachments";
import { unzipEntriesStreaming } from "@/core/zip-safe";

export const MAX_COMMENT_ATTACHMENTS = 3;
export const MAX_COMMENT_ATTACHMENTS_PER_PROJECT = 30;
export const MAX_COMMENT_ATTACHMENTS_PROJECT_BYTES = 30 * 1024 * 1024; // 30 MB per project
export const MAX_COMMENT_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES = 12 * 1024 * 1024; // 12 MB per request
export const MAX_COMMENT_ATTACHMENT_TEXT_CHARS = 60_000;
export const MAX_COMMENT_ATTACHMENT_TEXT_MCP = 15_000;
const MAX_OOXML_UNZIP_BYTES = 15 * 1024 * 1024;
const MAX_OOXML_UNZIP_ENTRIES = 100;
const MAX_FALLBACK_TEXT_PROBE_BYTES = 512 * 1024;

export type DesignAttachmentKind = "image" | "text" | "document" | "binary";

export interface DesignCommentAttachmentMeta {
  id: string;
  filename: string;
  mimeType: string;
  kind: DesignAttachmentKind;
  sizeBytes: number;
  createdAt: string;
  hasBinaryBlob?: boolean;
}

export interface DesignCommentAttachmentRecord extends DesignCommentAttachmentMeta {
  commentId: string;
  projectId: string;
  dataBase64: string | null;
  textContent: string | null;
}

const IMAGE_MIME_MAP = new Map<string, string>([
  ["image/png", "image/png"],
  ["image/jpeg", "image/jpeg"],
  ["image/jpg", "image/jpeg"],
  ["image/webp", "image/webp"],
  ["image/gif", "image/gif"],
]);

const IMAGE_EXT_MAP = new Map<string, string>([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".gif", "image/gif"],
]);

const TEXT_MIME_MAP = new Map<string, string>([
  ["text/plain", "text/plain"],
  ["text/markdown", "text/markdown"],
  ["text/x-markdown", "text/markdown"],
  ["text/csv", "text/csv"],
  ["text/tab-separated-values", "text/tab-separated-values"],
  ["text/html", "text/html"],
  ["text/css", "text/css"],
  ["text/xml", "application/xml"],
  ["application/xml", "application/xml"],
  ["application/json", "application/json"],
  ["application/yaml", "application/yaml"],
  ["text/yaml", "application/yaml"],
  ["image/svg+xml", "image/svg+xml"],
  ["application/javascript", "text/javascript"],
  ["text/javascript", "text/javascript"],
  ["application/typescript", "text/typescript"],
  ["application/sql", "application/sql"],
]);

const TEXT_EXT_MAP = new Map<string, string>([
  [".txt", "text/plain"],
  [".log", "text/plain"],
  [".md", "text/markdown"],
  [".markdown", "text/markdown"],
  [".csv", "text/csv"],
  [".tsv", "text/tab-separated-values"],
  [".json", "application/json"],
  [".yaml", "application/yaml"],
  [".yml", "application/yaml"],
  [".xml", "application/xml"],
  [".svg", "image/svg+xml"],
  [".html", "text/html"],
  [".htm", "text/html"],
  [".css", "text/css"],
  [".scss", "text/css"],
  [".js", "text/javascript"],
  [".jsx", "text/javascript"],
  [".mjs", "text/javascript"],
  [".ts", "text/typescript"],
  [".tsx", "text/typescript"],
  [".sql", "application/sql"],
  [".ini", "text/plain"],
  [".toml", "text/plain"],
  [".py", "text/plain"],
  [".go", "text/plain"],
  [".rs", "text/plain"],
  [".java", "text/plain"],
  [".sh", "text/plain"],
]);

const DOCUMENT_MIME_MAP = new Map<string, string>([
  ["application/pdf", "application/pdf"],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  [
    "application/vnd.oasis.opendocument.text",
    "application/vnd.oasis.opendocument.text",
  ],
]);

const DOCUMENT_EXT_MAP = new Map<string, string>([
  [".pdf", "application/pdf"],
  [
    ".docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  [
    ".xlsx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  [
    ".pptx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  [".odt", "application/vnd.oasis.opendocument.text"],
]);

function startsWithBytes(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  return prefix.every((val, idx) => bytes[idx] === val);
}

function detectImageSignatureMime(bytes: Uint8Array): string | null {
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes.length >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return "image/gif";
  }
  return null;
}

function getExtensionLower(filename: string): string {
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  return dotIdx >= 0 ? lower.slice(dotIdx) : "";
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    });
}

function stripXmlToReadableText(xml: string): string {
  const withBreaks = xml
    .replace(/<\/(?:w:p|p|w:tr|tr|row|text:p|text:h|a:p)>/gi, "\n")
    .replace(/<(?:w:tab|tab)\s*\/?>/gi, "\t")
    .replace(/<[^>]+>/g, " ");
  return decodeXmlEntities(withBreaks)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

function extractOoxmlOrOdfText(bytes: Uint8Array, ext: string): string | null {
  if (!startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    return null;
  }

  try {
    const unzipped = unzipEntriesStreaming(bytes, {
      maxEntries: MAX_OOXML_UNZIP_ENTRIES,
      maxDecompressedBytes: MAX_OOXML_UNZIP_BYTES,
      shouldInclude(entryName) {
        const n = entryName.toLowerCase();
        if (ext === ".docx") {
          return (
            n === "word/document.xml" ||
            /^word\/(?:header|footer)\d*\.xml$/.test(n)
          );
        }
        if (ext === ".xlsx") {
          return (
            n === "xl/sharedstrings.xml" ||
            /^xl\/worksheets\/sheet\d+\.xml$/.test(n)
          );
        }
        if (ext === ".pptx") {
          return /^ppt\/slides\/slide\d+\.xml$/.test(n);
        }
        if (ext === ".odt") {
          return n === "content.xml";
        }
        return false;
      },
    });
    if (!unzipped.ok) {
      return null;
    }

    let combined = "";
    if (ext === ".xlsx") {
      combined = extractXlsxText(unzipped.files).trim();
    } else {
      const chunks: string[] = [];
      const sortedNames = Object.keys(unzipped.files).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true }),
      );
      for (const name of sortedNames) {
        const content = unzipped.files[name];
        if (!content) continue;
        const xml = new TextDecoder("utf-8", { fatal: false }).decode(content);
        const plain = stripXmlToReadableText(xml);
        if (plain) {
          chunks.push(plain);
        }
      }
      combined = chunks.join("\n\n").trim();
    }
    if (!combined) return null;
    return combined.slice(0, MAX_COMMENT_ATTACHMENT_TEXT_CHARS);
  } catch {
    return null;
  }
}

function extractBestEffortPdfText(bytes: Uint8Array): string | null {
  if (!startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return null;
  }
  const latin1 = new TextDecoder("latin1", { fatal: false }).decode(bytes);
  const literalMatches: string[] = [];
  const parenRe = /\(([^()\\]{2,200}(?:\\.[^()\\]{0,200})*)\)\s*(?:Tj|'|")/g;
  let match: RegExpExecArray | null = parenRe.exec(latin1);
  while (match && literalMatches.length < 1500) {
    const raw = match[1]!
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, " ")
      .replace(/\\t/g, "\t")
      .replace(/\\([()\\])/g, "$1")
      .replace(/[^\x20-\x7E\n\t\u00C0-\u024F]/g, " ")
      .trim();
    if (/[A-Za-z0-9]{2,}/.test(raw)) {
      literalMatches.push(raw);
    }
    match = parenRe.exec(latin1);
  }
  const combined = literalMatches.join(" ").replace(/\s+/g, " ").trim();
  if (combined.length < 16) return null;
  return combined.slice(0, MAX_COMMENT_ATTACHMENT_TEXT_CHARS);
}

function tryDecodeUtf8Text(bytes: Uint8Array): string | null {
  if (bytes.includes(0)) return null;
  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return decoded.slice(0, MAX_COMMENT_ATTACHMENT_TEXT_CHARS);
  } catch {
    return null;
  }
}

export type ParsedCommentAttachmentResult =
  | {
      ok: true;
      filename: string;
      mimeType: string;
      kind: DesignAttachmentKind;
      sizeBytes: number;
      dataBase64: string | null;
      textContent: string | null;
    }
  | {
      ok: false;
      code: "VALIDATION_FAILED";
      message: string;
    };

/**
 * Classifies and validates any uploaded revision attachment safely so images,
 * documents, source/text specs, and arbitrary design files can be stored and
 * delivered cleanly to DesignKit MCP agents.
 */
export function validateAndExtractCommentAttachment(params: {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}): ParsedCommentAttachmentResult {
  const safeName = sanitizeReferenceFilename(params.filename || "lampiran");
  if (params.bytes.byteLength === 0) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `File "${safeName}" kosong (0 byte). Pilih file yang berisi konten.`,
    };
  }
  if (params.bytes.byteLength > MAX_COMMENT_ATTACHMENT_BYTES) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `File "${safeName}" (${formatReferenceBytes(params.bytes.byteLength)}) melebihi batas maksimal 5 MB per lampiran.`,
    };
  }

  const rawMime = params.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  const normalizedMime = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(
    rawMime,
  )
    ? rawMime
    : "";
  const ext = getExtensionLower(safeName);

  // 1. Check raster images (verify magic bytes before trusting image classification)
  const expectedImageMime =
    IMAGE_MIME_MAP.get(normalizedMime) ?? IMAGE_EXT_MAP.get(ext) ?? null;
  if (expectedImageMime) {
    const detectedMime = detectImageSignatureMime(params.bytes);
    if (!detectedMime) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi file "${safeName}" tidak cocok dengan format gambar asli (${expectedImageMime}).`,
      };
    }
    return {
      ok: true,
      filename: safeName,
      mimeType: detectedMime,
      kind: "image",
      sizeBytes: params.bytes.byteLength,
      dataBase64: Buffer.from(params.bytes).toString("base64"),
      textContent: null,
    };
  }

  // 2. Check structured documents (PDF, DOCX, XLSX, PPTX, ODT)
  const docMime =
    DOCUMENT_MIME_MAP.get(normalizedMime) ?? DOCUMENT_EXT_MAP.get(ext) ?? null;
  if (docMime) {
    const resolvedDocExt =
      ext ||
      (docMime === "application/pdf"
        ? ".pdf"
        : docMime.includes("wordprocessingml")
          ? ".docx"
          : docMime.includes("spreadsheetml")
            ? ".xlsx"
            : docMime.includes("presentationml")
              ? ".pptx"
              : ".odt");
    const extracted =
      resolvedDocExt === ".pdf"
        ? extractBestEffortPdfText(params.bytes)
        : extractOoxmlOrOdfText(params.bytes, resolvedDocExt);

    return {
      ok: true,
      filename: safeName,
      mimeType: docMime,
      kind: "document",
      sizeBytes: params.bytes.byteLength,
      dataBase64: Buffer.from(params.bytes).toString("base64"),
      textContent: extracted,
    };
  }

  // 3. Check explicit text/code files (or any small valid UTF-8 text without null bytes)
  const knownTextMime =
    TEXT_MIME_MAP.get(normalizedMime) ??
    TEXT_EXT_MAP.get(ext) ??
    (normalizedMime.startsWith("text/") ? normalizedMime : null);
  if (knownTextMime) {
    const decoded = tryDecodeUtf8Text(params.bytes);
    if (decoded === null) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `File teks "${safeName}" mengandung karakter biner atau encoding non-UTF-8.`,
      };
    }
    return {
      ok: true,
      filename: safeName,
      mimeType: knownTextMime,
      kind: "text",
      sizeBytes: params.bytes.byteLength,
      dataBase64: null,
      textContent: decoded,
    };
  }

  if (
    (!normalizedMime ||
      normalizedMime === "application/octet-stream" ||
      normalizedMime === "binary/octet-stream") &&
    params.bytes.byteLength <= MAX_FALLBACK_TEXT_PROBE_BYTES
  ) {
    const probeText = tryDecodeUtf8Text(params.bytes);
    if (probeText !== null) {
      return {
        ok: true,
        filename: safeName,
        mimeType: "text/plain",
        kind: "text",
        sizeBytes: params.bytes.byteLength,
        dataBase64: null,
        textContent: probeText,
      };
    }
  }

  // 4. Fallback: store any arbitrary binary file safely
  return {
    ok: true,
    filename: safeName,
    mimeType: normalizedMime || "application/octet-stream",
    kind: "binary",
    sizeBytes: params.bytes.byteLength,
    dataBase64: Buffer.from(params.bytes).toString("base64"),
    textContent: null,
  };
}

export interface McpCommentAttachmentItem {
  id: string;
  filename: string;
  mime_type: string;
  kind: DesignAttachmentKind;
  size_bytes: number;
  has_image_block: boolean;
  text_content?: string;
  truncated?: boolean;
  extraction_note?: string;
  resource_uri: string;
}

export interface McpCommentAttachmentContentBlock {
  commentId: string;
  filename: string;
  imageBlock: {
    type: "image";
    data: string;
    mimeType: string;
  };
}

export function buildMcpCommentAttachmentPayload(
  attachments: ReadonlyArray<DesignCommentAttachmentRecord>,
  projectId: string,
): {
  byCommentId: Map<string, McpCommentAttachmentItem[]>;
  imageEntries: McpCommentAttachmentContentBlock[];
} {
  const byCommentId = new Map<string, McpCommentAttachmentItem[]>();
  const imageEntries: McpCommentAttachmentContentBlock[] = [];

  for (const att of attachments) {
    const resourceUri = `vibekit://project/${projectId}/design/comment-attachments/${att.id}`;
    const hasImageBlock = att.kind === "image" && Boolean(att.dataBase64);
    const item: McpCommentAttachmentItem = {
      id: att.id,
      filename: att.filename,
      mime_type: att.mimeType,
      kind: att.kind,
      size_bytes: att.sizeBytes,
      has_image_block: hasImageBlock,
      resource_uri: resourceUri,
    };

    if (att.textContent !== null && att.textContent.length > 0) {
      if (att.textContent.length > MAX_COMMENT_ATTACHMENT_TEXT_MCP) {
        item.text_content = att.textContent.slice(
          0,
          MAX_COMMENT_ATTACHMENT_TEXT_MCP,
        );
        item.truncated = true;
      } else {
        item.text_content = att.textContent;
      }
    } else if (att.kind === "document") {
      item.extraction_note =
        "Teks dokumen tidak dapat diekstrak penuh secara otomatis (mis. PDF hasil pindaian/terkompresi). File asli tersimpan di resource_uri.";
    } else if (att.kind === "binary") {
      item.extraction_note =
        "File biner terlampir; gunakan nama/tipe file sebagai referensi atau baca resource_uri jika diperlukan.";
    }

    const list = byCommentId.get(att.commentId) ?? [];
    list.push(item);
    byCommentId.set(att.commentId, list);

    if (hasImageBlock && att.dataBase64) {
      imageEntries.push({
        commentId: att.commentId,
        filename: att.filename,
        imageBlock: {
          type: "image",
          data: att.dataBase64,
          mimeType: att.mimeType,
        },
      });
    }
  }

  return { byCommentId, imageEntries };
}
