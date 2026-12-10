import { describe, expect, it, vi } from "vitest";
import { unzipSync } from "fflate";
import {
  buildMediaAssetDataUriMap,
  MAX_DESIGN_MEDIA_BYTES,
  normalizeMediaSlug,
  resolveVkAssetUrisInHtml,
  validateAndExtractDesignMediaAsset,
} from "@/core/design-media";
import { buildDesignExportZip } from "@/design/export";
import { renderFrameHtml } from "@/design/render";
import { resolveDesignTokens } from "@/design/tokens";

const TINY_PNG_BYTES = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  ),
);

describe("design media asset helpers", () => {
  it("normalizes media slugs safely", () => {
    expect(normalizeMediaSlug("Hero Banner 01.png")).toBe("hero-banner-01");
    expect(normalizeMediaSlug("___")).toBe("media-aset");
  });

  it("validates PNG bytes, extracts 1x1 dimensions, and rejects oversized or forged payloads", () => {
    const ok = validateAndExtractDesignMediaAsset({
      filename: "Hero Banner.png",
      mimeType: "image/png",
      bytes: TINY_PNG_BYTES,
      altText: "Hero banner",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.slug).toBe("hero-banner");
      expect(ok.width).toBe(1);
      expect(ok.height).toBe(1);
      expect(ok.altText).toBe("Hero banner");
    }

    const forged = validateAndExtractDesignMediaAsset({
      filename: "evil.png",
      mimeType: "image/png",
      bytes: Uint8Array.from([1, 2, 3, 4]),
    });
    expect(forged.ok).toBe(false);

    const oversized = validateAndExtractDesignMediaAsset({
      filename: "big.png",
      mimeType: "image/png",
      bytes: new Uint8Array(MAX_DESIGN_MEDIA_BYTES + 1),
    });
    expect(oversized.ok).toBe(false);
  });

  it("resolves vk-asset:// URIs in renderFrameHtml and writes physical assets/ files in ZIP export", () => {
    const assetRecord = {
      id: "asset-1",
      slug: "brand-logo",
      filename: "brand-logo.png",
      mimeType: "image/png" as const,
      sizeBytes: TINY_PNG_BYTES.byteLength,
      width: 1,
      height: 1,
      altText: "Brand logo",
      dataBase64: Buffer.from(TINY_PNG_BYTES).toString("base64"),
      createdAt: "2026-01-01T00:00:00Z",
    };
    const uriMap = buildMediaAssetDataUriMap([assetRecord]);
    expect(
      resolveVkAssetUrisInHtml(
        '<img src="vk-asset://brand-logo" alt="Logo">',
        uriMap,
      ),
    ).toContain("data:image/png;base64,");

    const foundation = null;
    const tokens = resolveDesignTokens(foundation, null, "custom");

    const rendered = renderFrameHtml({
      sanitizedHtml:
        '<main><img src="vk-asset://brand-logo" alt="Logo" width="1" height="1"></main>',
      tokens,
      platform: "web",
      uiStyle: "custom",
      mediaAssets: uriMap,
    });
    expect(rendered.html).toContain("data:image/png;base64,");
    expect(rendered.html).not.toContain("vk-asset://brand-logo");

    const zipBytes = buildDesignExportZip({
      projectTitle: "Media Test",
      platform: "web",
      foundation,
      uiStyle: "custom",
      tokens,
      mediaAssets: [assetRecord],
      pages: [
        {
          key: "home",
          title: "Home",
          route: "/",
          purpose: "Landing",
          status: "approved",
          version: 1,
          html: '<main><img src="vk-asset://brand-logo" alt="Logo" width="1" height="1"></main>',
        },
      ],
    });
    const unzipped = unzipSync(zipBytes);
    expect(unzipped["assets/brand-logo.png"]).toBeDefined();
    const homeHtml = Buffer.from(unzipped["pages/home.html"]).toString("utf8");
    expect(homeHtml).toContain("../assets/brand-logo.png");
    expect(homeHtml).not.toContain("vk-asset://brand-logo");
    const indexHtml = Buffer.from(unzipped["index.html"]).toString("utf8");
    expect(indexHtml).toContain('id="vk-shared-assets"');
    expect(indexHtml).toContain("brand-logo");
  });

  it("ignores prototype keys like vk-asset://constructor and avoids double hyphens on 42-char slug collision", async () => {
    const plainObjMap = {
      "brand-logo": "data:image/png;base64,AAAA",
    };
    expect(
      resolveVkAssetUrisInHtml(
        '<img src="vk-asset://constructor"><img src="vk-asset://tostring"><img src="vk-asset://brand-logo">',
        plainObjMap,
      ),
    ).toBe(
      '<img src="vk-asset://constructor"><img src="vk-asset://tostring"><img src="data:image/png;base64,AAAA">',
    );

    const slug42WithTrailingHyphen = `${"a".repeat(41)}-bcdef`;
    let insertedSlug = "";
    vi.resetModules();
    vi.doMock("@/db/client", () => ({
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        let selectIdx = 0;
        return fn({
          select: () => ({
            from: () => ({
              where: () => {
                selectIdx += 1;
                if (selectIdx === 1) {
                  return { limit: async () => [{ id: "proj-1" }] };
                }
                if (selectIdx === 2) {
                  return Promise.resolve([{ total: 1 }]);
                }
                return Promise.resolve([{ slug: slug42WithTrailingHyphen }]);
              },
            }),
          }),
          insert: () => ({
            values: (vals: { slug?: string }) => {
              if (vals.slug) insertedSlug = vals.slug;
              return {
                returning: async () => [
                  {
                    ...vals,
                    id: "media-2",
                    createdAt: new Date("2026-12-08T00:00:00Z"),
                  },
                ],
              };
            },
          }),
        });
      },
    }));

    try {
      const { addDesignMediaAssetTx } = await import(
        "@/db/repositories/design-media-repo"
      );
      const res = await addDesignMediaAssetTx({
        userId: "u-1",
        projectId: "proj-1",
        slug: slug42WithTrailingHyphen,
        filename: "test.png",
        altText: "Test",
        mimeType: "image/png",
        width: 1,
        height: 1,
        sizeBytes: 68,
        dataBase64: Buffer.from(TINY_PNG_BYTES).toString("base64"),
      });
      expect(res.ok).toBe(true);
      expect(insertedSlug).toBe(`${"a".repeat(41)}-2`);
      expect(insertedSlug).not.toContain("--");
    } finally {
      vi.doUnmock("@/db/client");
    }
  });
});
