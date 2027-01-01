/**
 * Streams a byte buffer through a Web ReadableStream in bounded chunks so
 * downloads exceeding serverless buffered response caps transfer smoothly.
 */
export function createChunkedByteStream(
  bytes: Uint8Array,
  chunkSize = 65_536,
): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      const end = Math.min(offset + chunkSize, bytes.byteLength);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
    },
  });
}
