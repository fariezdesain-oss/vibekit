import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildStitchQueuePrompt } from "@/design/canvas-flow";
import { reopenDesignSchema } from "@/lib/schemas/design";

const requireSessionMock = vi.fn();
const completeOrReopenDesignTxMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/design-pages-repo", () => ({
  completeOrReopenDesignTx: completeOrReopenDesignTxMock,
}));

const VALID_ID = "11111111-1111-4111-8111-111111111111";

function makeSameOriginReopenRequest(body?: string) {
  return new Request(`http://localhost/api/designkit/projects/${VALID_ID}/reopen`, {
    method: "POST",
    headers: {
      "Sec-Fetch-Site": "same-origin",
      Origin: "http://localhost",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body } : {}),
  });
}

describe("Selective DesignKit reopen schema, API route, and queue prompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
  });

  it("validates reopenDesignSchema inputs", () => {
    expect(
      reopenDesignSchema.safeParse({
        page_keys: ["kasir", "stok"],
        note: "  Rapikan tombol aksi  ",
      }),
    ).toMatchObject({
      success: true,
      data: {
        page_keys: ["kasir", "stok"],
        note: "Rapikan tombol aksi",
      },
    });

    expect(
      reopenDesignSchema.safeParse({
        page_keys: ["kasir"],
        note: "   ",
      }),
    ).toMatchObject({
      success: true,
      data: {
        page_keys: ["kasir"],
        note: undefined,
      },
    });

    expect(reopenDesignSchema.safeParse({ page_keys: [] }).success).toBe(false);
    expect(
      reopenDesignSchema.safeParse({ page_keys: ["kasir"], note: "a" }).success,
    ).toBe(false);
  });

  it("POST /reopen supports empty body (legacy) and forwards selective page_keys + note", async () => {
    const { POST } = await import(
      "@/app/api/designkit/projects/[id]/reopen/route"
    );
    const ctx = { params: Promise.resolve({ id: VALID_ID }) };

    completeOrReopenDesignTxMock.mockResolvedValueOnce({
      ok: true,
      design: { id: "dp-1", status: "building" },
      revisedPages: [],
    });
    const emptyRes = await POST(makeSameOriginReopenRequest(), ctx);
    expect(emptyRes.status).toBe(200);
    expect(completeOrReopenDesignTxMock).toHaveBeenCalledWith({
      userId: "u-1",
      projectId: VALID_ID,
      action: "reopen",
    });

    const malformedRes = await POST(makeSameOriginReopenRequest("{bad-json"), ctx);
    expect(malformedRes.status).toBe(400);

    const emptyKeysRes = await POST(
      makeSameOriginReopenRequest(JSON.stringify({ page_keys: [] })),
      ctx,
    );
    expect(emptyKeysRes.status).toBe(400);

    completeOrReopenDesignTxMock.mockResolvedValueOnce({
      ok: false,
      code: "VALIDATION_FAILED",
      message: "Halaman desain tidak ditemukan: tidak-ada.",
    });
    const unknownPageRes = await POST(
      makeSameOriginReopenRequest(JSON.stringify({ page_keys: ["tidak-ada"] })),
      ctx,
    );
    expect(unknownPageRes.status).toBe(400);

    completeOrReopenDesignTxMock.mockResolvedValueOnce({
      ok: true,
      design: { id: "dp-1", status: "building" },
      revisedPages: ["kasir", "laporan"],
    });
    const selectiveRes = await POST(
      makeSameOriginReopenRequest(
        JSON.stringify({
          page_keys: ["kasir", "laporan"],
          note: "Perjelas kontras kartu utama.",
        }),
      ),
      ctx,
    );
    expect(selectiveRes.status).toBe(200);
    expect(completeOrReopenDesignTxMock).toHaveBeenLastCalledWith({
      userId: "u-1",
      projectId: VALID_ID,
      action: "reopen",
      pageKeys: ["kasir", "laporan"],
      note: "Perjelas kontras kartu utama.",
    });
    await expect(selectiveRes.json()).resolves.toMatchObject({
      design: { id: "dp-1", status: "building" },
      revisedPages: ["kasir", "laporan"],
    });
  });

  it("buildStitchQueuePrompt includes revisingCount when there are no open comments yet", () => {
    const prompt = buildStitchQueuePrompt({
      projectId: VALID_ID,
      openCommentCount: 0,
      revisingCount: 2,
      plannedCount: 0,
    });
    expect(prompt).toContain("2 halaman revisi");
    expect(prompt).toContain(VALID_ID);
  });
});
