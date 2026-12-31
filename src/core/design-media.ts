export const MAX_DESIGN_MEDIA_ASSETS = 24;
export const MAX_DESIGN_MEDIA_BYTES = 1024 * 1024; // 1 MB per raster image asset
export const MAX_DESIGN_MEDIA_GLB_BYTES = 2 * 1024 * 1024; // 2 MB per .glb 3D model asset
export const MAX_DESIGN_MEDIA_GLB_ASSETS = 3;
export const MAX_DESIGN_MEDIA_PROJECT_BYTES = 16 * 1024 * 1024; // 16 MB total per project
export const VK_ASSET_URI_PREFIX = "vk-asset://";
export const SAFE_VK_ASSET_URI_RE =
  /^vk-asset:\/\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export type DesignMediaMimeType =
  | "image/png"
  | "image/jpeg"
  | "image/webp"
  | "model/gltf-binary";

export function isDesignMediaModelMimeType(mimeType: string): boolean {
  return mimeType === "model/gltf-binary";
}

export interface DesignMediaAssetMeta {
  id: string;
  slug: string;
  filename: string;
  altText: string;
  mimeType: DesignMediaMimeType;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: string;
}

export interface DesignMediaAssetRecord extends DesignMediaAssetMeta {
  dataBase64: string;
}

const MIME_MAP = new Map<string, DesignMediaMimeType>([
  ["image/png", "image/png"],
  ["image/jpeg", "image/jpeg"],
  ["image/jpg", "image/jpeg"],
  ["image/webp", "image/webp"],
  ["model/gltf-binary", "model/gltf-binary"],
]);

const EXT_MAP = new Map<string, DesignMediaMimeType>([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".glb", "model/gltf-binary"],
]);

export const ACCEPT_DESIGN_MEDIA_ATTR =
  "image/png,image/jpeg,image/webp,model/gltf-binary,.png,.jpg,.jpeg,.webp,.glb";

export function mimeTypeToExtension(mimeType: DesignMediaMimeType): string {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "model/gltf-binary":
      return "glb";
    case "image/jpeg":
    default:
      return "jpg";
  }
}

export function normalizeMediaSlug(rawInput: string): string {
  const withoutExt = rawInput.replace(/\.[a-z0-9]{1,8}$/i, "");
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned.length >= 2 ? cleaned : "media-aset";
}

function startsWithBytes(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  return prefix.every((val, idx) => bytes[idx] === val);
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  if (offset + 2 > bytes.length) return 0;
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  if (offset + 2 > bytes.length) return 0;
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function readUint24LE(bytes: Uint8Array, offset: number): number {
  if (offset + 3 > bytes.length) return 0;
  return bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  );
}

export function extractImageDimensions(
  bytes: Uint8Array,
  mimeType: DesignMediaMimeType,
): { width: number; height: number } | null {
  if (mimeType === "image/png") {
    if (bytes.length < 24) return null;
    const width = readUint32BE(bytes, 16);
    const height = readUint32BE(bytes, 20);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (mimeType === "image/jpeg") {
    let i = 2;
    while (i + 8 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i += 1;
        continue;
      }
      while (i < bytes.length && bytes[i] === 0xff) {
        i += 1;
      }
      if (i >= bytes.length) break;
      const marker = bytes[i]!;
      // Standalone markers without payload: TEM (0x01), RST0..RST7 (0xD0..0xD7), SOI (0xD8), EOI (0xD9)
      if (
        marker === 0x01 ||
        (marker >= 0xd0 && marker <= 0xd9)
      ) {
        i += 1;
        continue;
      }
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && i + 7 < bytes.length) {
        const height = readUint16BE(bytes, i + 4);
        const width = readUint16BE(bytes, i + 6);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      if (i + 2 >= bytes.length) break;
      const segLen = readUint16BE(bytes, i + 1);
      if (segLen < 2) break;
      i += 1 + segLen;
    }
    return null;
  }

  if (mimeType === "image/webp" && bytes.length >= 30) {
    const chunk =
      String.fromCharCode(bytes[12]!, bytes[13]!, bytes[14]!, bytes[15]!);
    if (chunk === "VP8 " && bytes.length >= 30) {
      const width = readUint16LE(bytes, 26) & 0x3fff;
      const height = readUint16LE(bytes, 28) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const b0 = bytes[21]!;
      const b1 = bytes[22]!;
      const b2 = bytes[23]!;
      const b3 = bytes[24]!;
      const width = 1 + (b0 | ((b1 & 0x3f) << 8));
      const height = 1 + (((b1 & 0xc0) >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10));
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8X" && bytes.length >= 30) {
      const width = 1 + readUint24LE(bytes, 24);
      const height = 1 + readUint24LE(bytes, 27);
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }

  return null;
}

export function resolveDesignMediaMimeType(
  rawMimeType: string,
  filename: string,
): DesignMediaMimeType | null {
  const normalized = rawMimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (
    normalized &&
    normalized !== "application/octet-stream" &&
    normalized !== "binary/octet-stream"
  ) {
    return MIME_MAP.get(normalized) ?? null;
  }
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx < 0) return null;
  return EXT_MAP.get(lower.slice(dotIdx)) ?? null;
}

export type ParsedDesignMediaResult =
  | {
      ok: true;
      slug: string;
      filename: string;
      altText: string;
      mimeType: DesignMediaMimeType;
      width: number;
      height: number;
      sizeBytes: number;
      dataBase64: string;
    }
  | {
      ok: false;
      code: "VALIDATION_FAILED";
      message: string;
    };

export function validateAndExtractDesignMediaAsset(params: {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
  slug?: string;
  altText?: string;
}): ParsedDesignMediaResult {
  const safeName =
    params.filename.split(/[/\\]/).pop()?.trim().slice(0, 120) || "media.png";

  if (params.bytes.byteLength === 0) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `File media "${safeName}" kosong (0 byte).`,
    };
  }

  const mime = resolveDesignMediaMimeType(params.mimeType, safeName);
  if (!mime) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `Format "${safeName}" tidak didukung. Gunakan PNG, JPEG, WebP, atau model 3D GLB.`,
    };
  }

  const isModel = isDesignMediaModelMimeType(mime);
  const maxBytes = isModel ? MAX_DESIGN_MEDIA_GLB_BYTES : MAX_DESIGN_MEDIA_BYTES;
  if (params.bytes.byteLength > maxBytes) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: isModel
        ? `Model 3D "${safeName}" melebihi batas maksimal 2 MB per aset GLB.`
        : `Gambar "${safeName}" melebihi batas maksimal 1 MB per aset media.`,
    };
  }

  if (mime === "model/gltf-binary") {
    const hasGlbMagic = startsWithBytes(params.bytes, [0x67, 0x6c, 0x54, 0x46]);
    const glbVersion = readUint32LE(params.bytes, 4);
    const glbDeclaredLength = readUint32LE(params.bytes, 8);
    if (
      params.bytes.byteLength < 20 ||
      !hasGlbMagic ||
      glbVersion !== 2 ||
      glbDeclaredLength !== params.bytes.byteLength
    ) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi file "${safeName}" bukan model glTF 2.0 binary (.glb) yang valid.`,
      };
    }
  } else if (mime === "image/png") {
    if (
      !startsWithBytes(
        params.bytes,
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      )
    ) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi file "${safeName}" bukan PNG valid.`,
      };
    }
  } else if (mime === "image/jpeg") {
    if (!startsWithBytes(params.bytes, [0xff, 0xd8, 0xff])) {
      return {
        ok: false,
        code: "VALIDATION_FAILED",
        message: `Isi file "${safeName}" bukan JPEG valid.`,
      };
    }
  } else if (mime === "image/webp") {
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
        message: `Isi file "${safeName}" bukan WebP valid.`,
      };
    }
  }

  const dims = isModel ? null : extractImageDimensions(params.bytes, mime);
  const width = isModel ? 0 : (dims?.width ?? 800);
  const height = isModel ? 0 : (dims?.height ?? 600);
  const slug = normalizeMediaSlug(params.slug || safeName);
  const altText =
    params.altText?.trim().slice(0, 160) ||
    safeName.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ");

  return {
    ok: true,
    slug,
    filename: safeName,
    altText,
    mimeType: mime,
    width,
    height,
    sizeBytes: params.bytes.byteLength,
    dataBase64: Buffer.from(params.bytes).toString("base64"),
  };
}

export function buildMediaAssetDataUriMap(
  assets: ReadonlyArray<
    Pick<DesignMediaAssetRecord, "slug" | "mimeType" | "dataBase64">
  >,
  options?: { includeModels?: boolean },
): Record<string, string> {
  const includeModels = options?.includeModels ?? true;
  const map = Object.create(null) as Record<string, string>;
  for (const asset of assets) {
    if (!includeModels && isDesignMediaModelMimeType(asset.mimeType)) {
      continue;
    }
    if (asset.slug && asset.dataBase64) {
      map[asset.slug] = `data:${asset.mimeType};base64,${asset.dataBase64}`;
    }
  }
  return map;
}

export function resolveVkAssetUrisInHtml(
  html: string,
  mediaAssetsMap: Readonly<Record<string, string>> | null | undefined,
): string {
  if (!html || !mediaAssetsMap) return html;
  return html.replace(
    /vk-asset:\/\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.(?:glb|png|jpe?g|webp))?/gi,
    (full, slug: string) => {
      const key = slug.toLowerCase();
      return Object.hasOwn(mediaAssetsMap, key) ? mediaAssetsMap[key]! : full;
    },
  );
}

export function buildMcpMediaAssetPayload(
  assets: readonly DesignMediaAssetMeta[],
) {
  return assets.map((asset) => ({
    id: asset.id,
    slug: asset.slug,
    uri: `${VK_ASSET_URI_PREFIX}${asset.slug}`,
    filename: asset.filename,
    alt_text: asset.altText,
    mime_type: asset.mimeType,
    kind: isDesignMediaModelMimeType(asset.mimeType) ? "model" : "image",
    width: asset.width,
    height: asset.height,
    size_bytes: asset.sizeBytes,
  }));
}
