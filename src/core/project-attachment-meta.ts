export const MAX_PROJECT_ATTACHMENTS = 5;
export const MAX_PROJECT_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_PROJECT_ATTACHMENT_TEXT_CHARS = 50_000;
export const MAX_PROJECT_ATTACHMENT_TEXT_PER_FILE_MCP = 12_000;
export const MAX_OFFICE_UNZIPPED_BYTES = 10 * 1024 * 1024; // 10 MB anti zip-bomb

export type ProjectAttachmentKind = "image" | "text";

export interface ProjectAttachmentMeta {
  id: string;
  filename: string;
  mimeType: string;
  kind: ProjectAttachmentKind;
  sizeBytes: number;
  createdAt: string;
}

export interface ProjectAttachmentRecord extends ProjectAttachmentMeta {
  dataBase64: string | null;
  textContent: string | null;
}

export const ACCEPT_PROJECT_ATTACHMENT_ATTR =
  "image/png,image/jpeg,image/webp,image/svg+xml,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain,text/markdown,text/csv,application/json,text/yaml,application/sql,text/html,text/css,.pdf,.docx,.xlsx,.md,.markdown,.txt,.csv,.json,.yaml,.yml,.sql,.html,.htm,.css,.svg";

const ALLOWED_CLIENT_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".txt",
  ".log",
  ".md",
  ".markdown",
  ".csv",
  ".json",
  ".yaml",
  ".yml",
  ".sql",
  ".html",
  ".htm",
  ".css",
  ".svg",
  ".docx",
  ".xlsx",
  ".pdf",
]);

const IMAGE_CLIENT_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

export function formatAttachmentBytes(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeAttachmentFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "lampiran";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "lampiran").slice(0, 120);
}

export function computeRemainingAttachmentSlots(
  currentCount: number,
  uploadingCount: number,
  maxAttachments = MAX_PROJECT_ATTACHMENTS,
): number {
  return Math.max(
    0,
    maxAttachments - Math.max(0, currentCount) - Math.max(0, uploadingCount),
  );
}

export function inferClientAttachmentKind(
  filename: string,
  mimeType: string,
): ProjectAttachmentKind {
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf(".");
  const ext = dot >= 0 ? lower.slice(dot) : "";
  const normalizedMime = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (
    normalizedMime === "image/png" ||
    normalizedMime === "image/jpeg" ||
    normalizedMime === "image/jpg" ||
    normalizedMime === "image/webp" ||
    IMAGE_CLIENT_EXTENSIONS.has(ext)
  ) {
    return "image";
  }
  return "text";
}

export function validateClientSelectedAttachmentFile(file: {
  name: string;
  size: number;
  type: string;
}): { ok: true; kind: ProjectAttachmentKind } | { ok: false; message: string } {
  const safeName = sanitizeAttachmentFilename(file.name);
  if (file.size === 0) {
    return {
      ok: false,
      message: `File "${safeName}" kosong (0 byte). Pilih file yang berisi konten.`,
    };
  }
  if (file.size > MAX_PROJECT_ATTACHMENT_BYTES) {
    return {
      ok: false,
      message: `File "${safeName}" (${formatAttachmentBytes(file.size)}) melebihi batas maksimal 2 MB per file.`,
    };
  }

  const lower = safeName.toLowerCase();
  const dot = lower.lastIndexOf(".");
  const ext = dot >= 0 ? lower.slice(dot) : "";
  if (ext && !ALLOWED_CLIENT_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      message: `Format file "${safeName}" belum didukung. Gunakan PNG, JPEG, WebP, PDF, DOCX, XLSX, MD, TXT, CSV, JSON, YAML, SQL, HTML, CSS, atau SVG.`,
    };
  }

  return {
    ok: true,
    kind: inferClientAttachmentKind(safeName, file.type),
  };
}

export function formatAttachmentExtensionLabel(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot < 0) return "FILE";
  const ext = filename.slice(dot + 1).trim().toUpperCase();
  return ext ? ext.slice(0, 6) : "FILE";
}
