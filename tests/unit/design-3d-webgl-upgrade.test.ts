import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  buildMcpMediaAssetPayload,
  isDesignMediaModelMimeType,
  MAX_DESIGN_MEDIA_ASSETS,
  MAX_DESIGN_MEDIA_BYTES,
  MAX_DESIGN_MEDIA_GLB_ASSETS,
  MAX_DESIGN_MEDIA_GLB_BYTES,
  MAX_DESIGN_MEDIA_PROJECT_BYTES,
  mimeTypeToExtension,
  validateAndExtractDesignMediaAsset,
} from "@/core/design-media";
import {
  getCraftGuideMarkdown,
  listCraftGuideResourceUris,
} from "@/design/craft-guides";
import { buildDesignExportZip } from "@/design/export";
import {
  buildOpenSandboxImportMap,
  renderOpenSandboxFrameHtml,
} from "@/design/sandbox/open-sandbox";
import {
  buildFoundationDesignRules,
  buildTaskUiImplementationRules,
  hasWebgl3dStack,
} from "@/design/task-handoff";
import {
  findBuiltInTemplatePackBySlug,
  listBuiltInTemplatePacks,
} from "@/design/templates/catalog";
import { resolveDesignTokens } from "@/design/tokens";
import {
  MAX_SANDBOX_CODE_CHARS,
  MAX_SANDBOX_DEPENDENCIES,
} from "@/lib/schemas/design";

function buildMinimalGlbBytes(options?: {
  version?: number;
  declaredLength?: number;
  magic?: readonly [number, number, number, number];
}): Uint8Array {
  const bytes = new Uint8Array(20);
  const view = new DataView(bytes.buffer);
  const magic = options?.magic ?? [0x67, 0x6c, 0x54, 0x46]; // "glTF"
  bytes[0] = magic[0];
  bytes[1] = magic[1];
  bytes[2] = magic[2];
  bytes[3] = magic[3];
  view.setUint32(4, options?.version ?? 2, true);
  view.setUint32(8, options?.declaredLength ?? bytes.byteLength, true);
  view.setUint32(12, 0, true); // JSON chunk length
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  return bytes;
}

describe("DesignKit 3D WebGL & GLB upgrade", () => {
  it("raises media, GLB, and Open Sandbox limits safely", () => {
    expect(MAX_DESIGN_MEDIA_ASSETS).toBe(24);
    expect(MAX_DESIGN_MEDIA_BYTES).toBe(1024 * 1024);
    expect(MAX_DESIGN_MEDIA_GLB_BYTES).toBe(2 * 1024 * 1024);
    expect(MAX_DESIGN_MEDIA_GLB_ASSETS).toBe(3);
    expect(MAX_DESIGN_MEDIA_PROJECT_BYTES).toBe(16 * 1024 * 1024);
    expect(MAX_SANDBOX_DEPENDENCIES).toBe(16);
    expect(MAX_SANDBOX_CODE_CHARS).toBe(204_800);
  });

  it("validates glTF 2.0 binary (.glb) headers and rejects forged or oversized models", () => {
    const validGlb = buildMinimalGlbBytes();
    const ok = validateAndExtractDesignMediaAsset({
      filename: "Perfume Bottle.glb",
      mimeType: "model/gltf-binary",
      bytes: validGlb,
      altText: "Botol parfum 3D",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.mimeType).toBe("model/gltf-binary");
      expect(ok.slug).toBe("perfume-bottle");
      expect(ok.width).toBe(0);
      expect(ok.height).toBe(0);
      expect(isDesignMediaModelMimeType(ok.mimeType)).toBe(true);
      expect(mimeTypeToExtension(ok.mimeType)).toBe("glb");
    }

    const spoofedMagic = validateAndExtractDesignMediaAsset({
      filename: "fake.glb",
      mimeType: "model/gltf-binary",
      bytes: buildMinimalGlbBytes({ magic: [0x89, 0x50, 0x4e, 0x47] }),
    });
    expect(spoofedMagic.ok).toBe(false);

    const wrongVersion = validateAndExtractDesignMediaAsset({
      filename: "old.glb",
      mimeType: "model/gltf-binary",
      bytes: buildMinimalGlbBytes({ version: 1 }),
    });
    expect(wrongVersion.ok).toBe(false);

    const badLength = validateAndExtractDesignMediaAsset({
      filename: "truncated.glb",
      mimeType: "model/gltf-binary",
      bytes: buildMinimalGlbBytes({ declaredLength: 999 }),
    });
    expect(badLength.ok).toBe(false);

    const oversizedGlb = new Uint8Array(MAX_DESIGN_MEDIA_GLB_BYTES + 4);
    oversizedGlb.set(buildMinimalGlbBytes({ declaredLength: oversizedGlb.byteLength }));
    const tooBig = validateAndExtractDesignMediaAsset({
      filename: "huge.glb",
      mimeType: "model/gltf-binary",
      bytes: oversizedGlb,
    });
    expect(tooBig.ok).toBe(false);

    const mcpPayload = buildMcpMediaAssetPayload([
      {
        id: "m1",
        slug: "perfume-bottle",
        filename: "perfume-bottle.glb",
        altText: "Botol parfum 3D",
        mimeType: "model/gltf-binary",
        width: 0,
        height: 0,
        sizeBytes: validGlb.byteLength,
        createdAt: "2026-12-30T00:00:00Z",
      },
    ]);
    expect(mcpPayload[0]?.kind).toBe("model");
  });

  it("maps three/addons/ cleanly and allows data:/blob: connect-src in Open Sandbox CSP", () => {
    const map = buildOpenSandboxImportMap({
      three: "0.170.0",
      gsap: "3.15.1",
      lenis: "1.3.27",
    });
    expect(map.imports["three/addons/"]).toBe(
      "https://esm.sh/three@0.170.0/examples/jsm/",
    );
    expect(map.imports["three/addons/"]).not.toContain("?deps=");

    const tokens = resolveDesignTokens(null, null, "custom");
    const rendered = renderOpenSandboxFrameHtml({
      compiledJs: 'export default function App() { return "ok"; }',
      tokens,
      platform: "web",
      sandboxDependencies: { three: "0.170.0", gsap: "3.15.1", lenis: "1.3.27" },
    });
    expect(rendered.html).toContain(
      "connect-src https://esm.sh https://cdn.jsdelivr.net data: blob:",
    );
    expect(rendered.html).toContain('"three/addons/"');
  });

  it("registers webgl-3d craft guide and Luxury 3D Scrollytelling starter pack", () => {
    const uris = listCraftGuideResourceUris();
    expect(uris["webgl-3d"]).toBe("vibekit://designkit/craft-guides/webgl-3d");

    const guide = getCraftGuideMarkdown("webgl-3d");
    expect(guide).toBeTruthy();
    expect(guide).toContain("GLTFLoader");
    expect(guide).toContain("ScrollTrigger");
    expect(guide).toContain("dispose()");
    expect(guide).toContain("ssr: false");

    const packs = listBuiltInTemplatePacks();
    expect(packs.some((p) => p.id === "builtin-luxury-3d-scrollytelling")).toBe(true);
    const luxury = findBuiltInTemplatePackBySlug("luxury-3d-scrollytelling");
    expect(luxury?.payload.sandboxMode).toBe("open_sandbox");
    expect(luxury?.payload.sandboxDependencies?.three).toBe("0.170.0");
    expect(luxury?.payload.userBrief).toContain(
      "vibekit://designkit/craft-guides/webgl-3d",
    );
  });

  it("exports .glb models in ZIP assets/ with manifest kind='model' while keeping pages/*.html script-src 'none'", () => {
    const glbBytes = buildMinimalGlbBytes();
    const tokens = resolveDesignTokens(null, null, "custom");
    const zipBytes = buildDesignExportZip({
      projectTitle: "Atelier Parfum",
      platform: "web",
      foundation: null,
      uiStyle: "custom",
      sandboxMode: "open_sandbox",
      sandboxDependencies: {
        react: "19.0.0",
        "react-dom": "19.0.0",
        three: "0.170.0",
      },
      tokens,
      mediaAssets: [
        {
          id: "glb-1",
          slug: "flacon",
          filename: "flacon.glb",
          altText: "Flacon 3D",
          mimeType: "model/gltf-binary",
          width: 0,
          height: 0,
          sizeBytes: glbBytes.byteLength,
          dataBase64: Buffer.from(glbBytes).toString("base64"),
          createdAt: "2026-12-30T00:00:00Z",
        },
      ],
      pages: [
        {
          key: "home",
          title: "Home",
          route: "/",
          purpose: "Showcase 3D",
          status: "approved",
          version: 1,
          html: "<main><h1>Atelier</h1></main>",
          sandboxCode: 'export default function App(){ return null; }',
        },
      ],
    });
    const unzipped = unzipSync(zipBytes);
    expect(unzipped["assets/flacon.glb"]).toEqual(glbBytes);
    const manifest = JSON.parse(
      Buffer.from(unzipped["manifest.json"]).toString("utf8"),
    ) as { mediaAssets: Array<{ file: string; kind: string }> };
    expect(manifest.mediaAssets[0]?.file).toBe("assets/flacon.glb");
    expect(manifest.mediaAssets[0]?.kind).toBe("model");

    const homeHtml = Buffer.from(unzipped["pages/home.html"]).toString("utf8");
    expect(homeHtml).toContain("script-src 'none'");

    const designMd = Buffer.from(unzipped["DESIGN.md"]).toString("utf8");
    expect(designMd).toContain("vibekit://designkit/craft-guides/webgl-3d");
    expect(designMd).toContain("public/models/<slug>.glb");
  });

  it("emits Next.js 3D WebGL handoff rules when sandboxDependencies includes three", () => {
    expect(hasWebgl3dStack({ three: "0.170.0" })).toBe(true);
    expect(hasWebgl3dStack({ gsap: "3.15.1" })).toBe(false);

    const taskRules = buildTaskUiImplementationRules({
      language: "id",
      platforms: ["web"],
      designPlatform: "web",
      isCustomStyle: true,
      styleName: "Mode Bebas",
      effectLevel: "expressive",
      motionPackages: ["gsap", "motion", "lenis", "lucide-react"],
      sandboxDependencies: { three: "0.170.0" },
    });
    expect(taskRules.some((r) => r.includes("ssr: false"))).toBe(true);
    expect(taskRules.some((r) => r.includes("webgl-3d"))).toBe(true);

    const foundationRules = buildFoundationDesignRules({
      language: "en",
      platforms: ["web"],
      designPlatform: "web",
      isCustomStyle: true,
      styleName: "Custom",
      motionPackages: ["gsap", "motion", "lenis"],
      hasSharedCss: false,
      hasPatternCss: false,
      sandboxDependencies: { three: "0.170.0" },
    });
    expect(foundationRules.some((r) => r.includes("ssr: false"))).toBe(true);
    expect(foundationRules.some((r) => r.includes("public/models/"))).toBe(true);
  });
});
