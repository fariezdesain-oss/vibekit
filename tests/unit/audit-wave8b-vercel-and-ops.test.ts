import { describe, expect, it } from "vitest";
import { createChunkedByteStream } from "@/lib/stream-response";
import { listDesignCommentsSchema } from "@/lib/schemas/design";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("Audit Wave 8B: streaming, comment pagination, and ops safety", () => {
  it("streams multi-chunk byte buffers intact without truncation or corruption", async () => {
    const source = new Uint8Array(200_000);
    for (let i = 0; i < source.length; i += 1) {
      source[i] = i % 251;
    }

    const stream = createChunkedByteStream(source, 65_536);
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    expect(chunks.length).toBeGreaterThanOrEqual(4);
    const combined = Buffer.concat(chunks);
    expect(combined.byteLength).toBe(source.byteLength);
    expect(Buffer.compare(combined, Buffer.from(source))).toBe(0);
  });

  it("validates listDesignCommentsSchema pagination bounds cleanly", () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    expect(
      listDesignCommentsSchema.safeParse({
        project_id: projectId,
        limit: 200,
        offset: 4_000,
      }).success,
    ).toBe(true);
    expect(
      listDesignCommentsSchema.safeParse({
        project_id: projectId,
        limit: 201,
      }).success,
    ).toBe(false);
    expect(
      listDesignCommentsSchema.safeParse({
        project_id: projectId,
        offset: -1,
      }).success,
    ).toBe(false);
  });

  it("deletes user row before calling signOut in DELETE /api/app/account", () => {
    const src = readFileSync(
      path.resolve(process.cwd(), "src/app/api/app/account/route.ts"),
      "utf8",
    );
    const deleteIdx = src.indexOf("getDb().delete(users)");
    const signOutIdx = src.indexOf("getAuth().api.signOut");
    expect(deleteIdx).toBeGreaterThan(-1);
    expect(signOutIdx).toBeGreaterThan(deleteIdx);
  });
});
