import { Unzip, UnzipInflate } from "fflate";

export interface SafeUnzipOptions {
  maxEntries: number;
  maxDecompressedBytes: number;
  shouldInclude?: (entryName: string, entryOriginalSize: number) => boolean;
}

export type SafeUnzipResult =
  | { ok: true; files: Record<string, Uint8Array> }
  | { ok: false; reason: "bomb" | "invalid" };

const STREAM_CHUNK_BYTES = 65_536;

/**
 * Streams ZIP/OOXML/ODF entries with live decompressed byte accounting so forged
 * header sizes (`originalSize = 0`) still abort before exhausting memory.
 */
export function unzipEntriesStreaming(
  bytes: Uint8Array,
  options: SafeUnzipOptions,
): SafeUnzipResult {
  const files: Record<string, Uint8Array> = Object.create(null) as Record<
    string,
    Uint8Array
  >;
  const maxRawEntries = Math.max(options.maxEntries * 10, 2_000);
  let rawEntryCount = 0;
  let includedEntryCount = 0;
  let declaredTotal = 0;
  let actualTotal = 0;
  let bombError = false;
  let parseError = false;

  const unzipper = new Unzip((file) => {
    if (bombError || parseError) return;
    rawEntryCount += 1;
    if (rawEntryCount > maxRawEntries) {
      parseError = true;
      return;
    }

    const declaredSize =
      typeof file.originalSize === "number" && file.originalSize > 0
        ? file.originalSize
        : 0;

    if (options.shouldInclude && !options.shouldInclude(file.name, declaredSize)) {
      return;
    }

    includedEntryCount += 1;
    if (includedEntryCount > options.maxEntries) {
      parseError = true;
      return;
    }

    if (declaredSize > 0) {
      declaredTotal += declaredSize;
      if (declaredTotal > options.maxDecompressedBytes) {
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
        if (actualTotal > options.maxDecompressedBytes) {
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
    for (let pos = 0; pos < bytes.byteLength; pos += STREAM_CHUNK_BYTES) {
      if (bombError || parseError) break;
      const end = Math.min(pos + STREAM_CHUNK_BYTES, bytes.byteLength);
      unzipper.push(bytes.subarray(pos, end), end >= bytes.byteLength);
    }
  } catch {
    parseError = true;
  }

  if (bombError) {
    return { ok: false, reason: "bomb" };
  }
  if (parseError || rawEntryCount === 0) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, files };
}
