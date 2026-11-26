import { afterEach, describe, expect, it, vi } from "vitest";
import { buildStitchAgentPrompt } from "@/design/canvas-flow";
import { submitAreaComment } from "@/design/comment-api";
import { parseCreateDesignCommentPayload } from "@/lib/schemas/design";

describe("DesignKit multi-area comment schemas, prompt builder, and client submit", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("parses both legacy single-target and new multi-target batch comment payloads", () => {
    const single = parseCreateDesignCommentPayload({
      vk_id: "v2",
      tag: "header",
      text_snippet: "Header Utama",
      rect: { x: 0, y: 0, width: 1200, height: 64 },
      text: "Buat header lebih ringkas.",
    });
    expect(single.success).toBe(true);
    if (single.success) {
      expect(single.data.targets).toHaveLength(1);
      expect(single.data.targets[0]?.vk_id).toBe("v2");
    }

    const batch = parseCreateDesignCommentPayload({
      targets: [
        {
          vk_id: "v2",
          tag: "header",
          text_snippet: "Header",
          rect: { x: 0, y: 0, width: 1200, height: 64 },
        },
        {
          vk_id: "v9",
          tag: "button",
          text_snippet: "Simpan",
          rect: { x: 20, y: 120, width: 140, height: 40 },
        },
      ],
      text: "Samakan kontras dan jarak antar elemen.",
    });
    expect(batch.success).toBe(true);
    if (batch.success) {
      expect(batch.data.targets).toHaveLength(2);
      expect(batch.data.targets.map((t) => t.vk_id)).toEqual(["v2", "v9"]);
    }

    expect(
      parseCreateDesignCommentPayload({
        targets: [],
        text: "Komentar tanpa area",
      }).success,
    ).toBe(false);

    expect(
      parseCreateDesignCommentPayload({
        targets: Array.from({ length: 11 }, (_, idx) => ({
          vk_id: `v${idx + 1}`,
          tag: "div",
          text_snippet: "",
          rect: { x: 0, y: 0, width: 10, height: 10 },
        })),
        text: "Terlalu banyak area",
      }).success,
    ).toBe(false);
  });

  it("formats buildStitchAgentPrompt clearly for multiple selected areas", () => {
    const prompt = buildStitchAgentPrompt({
      projectId: "proj-123",
      pageKey: "dashboard",
      pageTitle: "Dashboard Utama",
      areaLabels: ["Area Header", "Tombol: Simpan", "Area Kartu"],
      instruction: "Rapikan spasi dan warna aksen",
    });

    expect(prompt).toContain("pada 3 area (Area Header, Tombol: Simpan, Area Kartu)");
    expect(prompt).toContain("Rapikan spasi dan warna aksen");
  });

  it("submits batch targets via JSON and FormData when multiple areas are selected", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ comments: [] }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const elements = [
      {
        type: "vk-select" as const,
        vk_id: "v3",
        tag: "h1",
        text: "Judul",
        rect: { x: 10, y: 20, width: 300, height: 40 },
      },
      {
        type: "vk-select" as const,
        vk_id: "v7",
        tag: "button",
        text: "Mulai",
        rect: { x: 10, y: 80, width: 120, height: 44 },
      },
    ];

    const jsonRes = await submitAreaComment({
      projectId: "proj-1",
      pageKey: "landing",
      elements,
      text: "Perbesar kontras dua area ini",
    });
    expect(jsonRes.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const jsonBody = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"),
    );
    expect(jsonBody.targets).toHaveLength(2);
    expect(jsonBody.targets.map((t: { vk_id: string }) => t.vk_id)).toEqual([
      "v3",
      "v7",
    ]);

    const file = new File(["hello"], "ref.png", { type: "image/png" });
    const formRes = await submitAreaComment({
      projectId: "proj-1",
      pageKey: "landing",
      elements,
      text: "Ikuti contoh lampiran",
      files: [file],
    });
    expect(formRes.ok).toBe(true);
    const formBody = fetchMock.mock.calls[1]?.[1]?.body as FormData;
    expect(formBody).toBeInstanceOf(FormData);
    expect(JSON.parse(String(formBody.get("targets")))).toHaveLength(2);
    expect(formBody.getAll("files")).toHaveLength(1);
  });
});
