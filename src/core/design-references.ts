export const DESIGN_BRIEF_MAX_LENGTH = 4_000;
export const MAX_DESIGN_REFERENCES = 5;
export const MAX_DESIGN_REFERENCE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_DESIGN_REFERENCE_TEXT_CHARS = 50_000;
export const MAX_DESIGN_REFERENCE_TEXT_PER_FILE_MCP = 12_000;

export type DesignReferenceKind = "image" | "text" | "binary";

export interface DesignReferenceMeta {
  id: string;
  filename: string;
  mimeType: string;
  kind: DesignReferenceKind;
  sizeBytes: number;
  createdAt: string;
}

export interface DesignReferenceRecord extends DesignReferenceMeta {
  dataBase64: string | null;
  textContent: string | null;
}

interface AllowedTypeSpec {
  mimeType: string;
  kind: DesignReferenceKind;
}

const MIME_SPEC_MAP = new Map<string, AllowedTypeSpec>([
  ["image/png", { mimeType: "image/png", kind: "image" }],
  ["image/jpeg", { mimeType: "image/jpeg", kind: "image" }],
  ["image/jpg", { mimeType: "image/jpeg", kind: "image" }],
  ["image/webp", { mimeType: "image/webp", kind: "image" }],
  ["text/plain", { mimeType: "text/plain", kind: "text" }],
  ["text/markdown", { mimeType: "text/markdown", kind: "text" }],
  ["text/x-markdown", { mimeType: "text/markdown", kind: "text" }],
  ["text/html", { mimeType: "text/html", kind: "text" }],
  ["text/css", { mimeType: "text/css", kind: "text" }],
  ["application/json", { mimeType: "application/json", kind: "text" }],
  ["image/svg+xml", { mimeType: "image/svg+xml", kind: "text" }],
]);

const EXT_SPEC_MAP = new Map<string, AllowedTypeSpec>([
  [".png", { mimeType: "image/png", kind: "image" }],
  [".jpg", { mimeType: "image/jpeg", kind: "image" }],
  [".jpeg", { mimeType: "image/jpeg", kind: "image" }],
  [".webp", { mimeType: "image/webp", kind: "image" }],
  [".txt", { mimeType: "text/plain", kind: "text" }],
  [".log", { mimeType: "text/plain", kind: "text" }],
  [".md", { mimeType: "text/markdown", kind: "text" }],
  [".markdown", { mimeType: "text/markdown", kind: "text" }],
  [".html", { mimeType: "text/html", kind: "text" }],
  [".htm", { mimeType: "text/html", kind: "text" }],
  [".css", { mimeType: "text/css", kind: "text" }],
  [".json", { mimeType: "application/json", kind: "text" }],
  [".svg", { mimeType: "image/svg+xml", kind: "text" }],
]);

export const ACCEPT_REFERENCE_FILE_ATTR =
  "image/png,image/jpeg,image/webp,image/svg+xml,text/plain,text/markdown,text/html,text/css,application/json,.md,.markdown,.txt,.html,.htm,.css,.json,.svg";

export function formatReferenceBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatContentDisposition(
  disposition: "inline" | "attachment",
  filename: string,
): string {
  const asciiFallback =
    filename
      .replace(/[^\x20-\x7E]/g, "_")
      .replace(/["\\]/g, "_")
      .trim() || "referensi";
  const encoded = encodeURIComponent(filename);
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export function sanitizeReferenceFilename(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop()?.trim() ?? "";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "referensi";
  }
  if (cleaned.length <= 120) {
    return cleaned;
  }
  const dotIdx = cleaned.lastIndexOf(".");
  if (dotIdx > 0 && cleaned.length - dotIdx <= 12) {
    const ext = cleaned.slice(dotIdx);
    return `${cleaned.slice(0, 120 - ext.length)}${ext}`;
  }
  return cleaned.slice(0, 120);
}

export function resolveAllowedReferenceType(
  rawMimeType: string,
  filename: string,
): AllowedTypeSpec | null {
  const lowerName = filename.toLowerCase();
  const dotIdx = lowerName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : "";
  if (ext && !EXT_SPEC_MAP.has(ext)) {
    return null;
  }

  const normalizedMime = rawMimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  const extSpec = ext ? EXT_SPEC_MAP.get(ext) ?? null : null;
  if (
    normalizedMime &&
    normalizedMime !== "application/octet-stream" &&
    normalizedMime !== "binary/octet-stream"
  ) {
    const mimeSpec = MIME_SPEC_MAP.get(normalizedMime) ?? null;
    if (!mimeSpec) return null;
    if (extSpec && mimeSpec.kind !== extSpec.kind) {
      return null;
    }
    return mimeSpec;
  }

  return extSpec;
}

function startsWithBytes(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  return prefix.every((val, idx) => bytes[idx] === val);
}

export type ParsedReferenceFileResult =
  | {
      ok: true;
      filename: string;
      mimeType: string;
      kind: DesignReferenceKind;
      sizeBytes: number;
      dataBase64: string | null;
      textContent: string | null;
    }
  | {
      ok: false;
      code: "VALIDATION_FAILED";
      message: string;
    };

export function validateAndExtractReferenceFile(params: {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}): ParsedReferenceFileResult {
  const safeName = sanitizeReferenceFilename(params.filename);

  if (params.bytes.byteLength === 0) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `File "${safeName}" kosong (0 byte). Pilih file referensi yang berisi konten.`,
    };
  }

  if (params.bytes.byteLength > MAX_DESIGN_REFERENCE_BYTES) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `File "${safeName}" (${formatReferenceBytes(params.bytes.byteLength)}) melebihi batas maksimal 2 MB per file.`,
    };
  }

  const spec = resolveAllowedReferenceType(params.mimeType, safeName);
  if (!spec) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `Format file "${safeName}" belum didukung. Gunakan PNG, JPEG, WebP, SVG, HTML, CSS, Markdown, TXT, atau JSON.`,
    };
  }

  if (spec.mimeType === "image/png") {
    const valid = startsWithBytes(
      params.bytes,
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    );
    if (!valid) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi file "${safeName}" tidak cocok dengan format PNG asli.`,
      };
    }
  } else if (spec.mimeType === "image/jpeg") {
    const valid = startsWithBytes(params.bytes, [0xff, 0xd8, 0xff]);
    if (!valid) {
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

  if (spec.kind === "text") {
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

    if (decoded.length > MAX_DESIGN_REFERENCE_TEXT_CHARS) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi teks file "${safeName}" (${decoded.length.toLocaleString("id-ID")} karakter) melebihi batas maksimal ${MAX_DESIGN_REFERENCE_TEXT_CHARS.toLocaleString("id-ID")} karakter.`,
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

  return {
    ok: true,
    filename: safeName,
    mimeType: spec.mimeType,
    kind: spec.kind,
    sizeBytes: params.bytes.byteLength,
    dataBase64: Buffer.from(params.bytes).toString("base64"),
    textContent: null,
  };
}

export interface McpDesignReferenceItem {
  id: string;
  filename: string;
  mime_type: string;
  kind: DesignReferenceKind;
  size_bytes: number;
  has_image_block: boolean;
  text_content?: string;
  truncated?: boolean;
  unreadable_binary?: boolean;
}

export interface McpDesignImageBlock {
  type: "image";
  data: string;
  mimeType: string;
}

export function buildMcpReferencePayload(
  references: ReadonlyArray<DesignReferenceRecord>,
): {
  items: McpDesignReferenceItem[];
  imageBlocks: McpDesignImageBlock[];
} {
  const items: McpDesignReferenceItem[] = [];
  const imageBlocks: McpDesignImageBlock[] = [];

  for (const ref of references) {
    const hasImageBlock = ref.kind === "image" && Boolean(ref.dataBase64);
    const item: McpDesignReferenceItem = {
      id: ref.id,
      filename: ref.filename,
      mime_type: ref.mimeType,
      kind: ref.kind,
      size_bytes: ref.sizeBytes,
      has_image_block: hasImageBlock,
    };

    if (ref.kind === "text" && ref.textContent !== null) {
      if (ref.textContent.length > MAX_DESIGN_REFERENCE_TEXT_PER_FILE_MCP) {
        item.text_content = ref.textContent.slice(
          0,
          MAX_DESIGN_REFERENCE_TEXT_PER_FILE_MCP,
        );
        item.truncated = true;
      } else {
        item.text_content = ref.textContent;
      }
    } else if (ref.kind === "binary") {
      item.unreadable_binary = true;
    }

    items.push(item);

    if (hasImageBlock && ref.dataBase64) {
      imageBlocks.push({
        type: "image",
        data: ref.dataBase64,
        mimeType: ref.mimeType,
      });
    }
  }

  return { items, imageBlocks };
}

export function computeRemainingReferenceSlots(
  currentCount: number,
  uploadingCount: number,
  maxReferences = MAX_DESIGN_REFERENCES,
): number {
  return Math.max(
    0,
    maxReferences - Math.max(0, currentCount) - Math.max(0, uploadingCount),
  );
}
