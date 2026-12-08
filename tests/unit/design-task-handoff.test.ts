import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import {
  buildDesignKitCssForTask,
  buildDesignMotionContractForTask,
  buildDesignPatternCssForPage,
  buildFoundationDesignRules,
  buildKitCssResourceUri,
  buildTaskCraftHandoff,
  buildTaskUiImplementationRules,
  isThemeOrFoundationTask,
} from "@/design/task-handoff";
import { resolveDesignTokens } from "@/design/tokens";
import { getTaskDesignSchema } from "@/lib/schemas/design";
import { EN_INSTRUCTIONS } from "@/mcp/instructions/en";
import { ID_INSTRUCTIONS } from "@/mcp/instructions/id";

describe("DesignKit -> Task handoff domain contract", () => {
  it("builds style_kit motion contract (gsap + motion + lenis + motion_css) for Neo-Brutalism", () => {
    const contract = buildDesignMotionContractForTask({
      uiStyle: "neo-brutalism",
      effectLevel: "balanced",
    });

    expect(contract.mode).toBe("style_kit");
    expect(contract.packages).toEqual(["gsap", "motion", "lenis"]);
    if (contract.mode === "style_kit") {
      expect(contract.profile.tier).toBe("expressive-graphic");
      expect(contract.profile.lenis.enabled).toBe(true);
      expect(contract.motion_css).toContain(":where(.vk-btn");
      expect(contract.motion_css).toContain("@keyframes vk-modal-in");
      expect(contract.selectors.cards).toContain(".nb-card");
      expect(contract.selectors.buttons).toContain(".nb-btn");
      expect(contract.required_primitives).toEqual([
        "MotionProvider",
        "SplitWordsHeading",
        "RevealCard",
        "RevealSection",
      ]);
      expect(contract.blueprint_resource_uri).toBe(
        "vibekit://designkit/craft-guides/motion",
      );
    }
  });

  it("builds unified custom_figma_grade contract (gsap + motion + lenis + lucide-react + primitives) for Mode Bebas", () => {
    const contract = buildDesignMotionContractForTask({
      uiStyle: "custom",
      effectLevel: "balanced",
    });

    expect(contract.mode).toBe("custom_figma_grade");
    expect(contract.packages).toEqual(["gsap", "motion", "lenis", "lucide-react"]);
    expect(contract.motion_css).toBeNull();
    if (contract.mode === "custom_figma_grade") {
      expect(contract.profile.tier).toBe("custom-modern");
      expect(contract.profile.lenis.enabled).toBe(true);
      expect(contract.profile.gsap_scroll_words.enabled).toBe(true);
      expect(contract.profile.motion_cards.hoverY).toBe(-3);
      expect(contract.selectors.headings).toContain('data-vk-reveal="words"');
      expect(contract.selectors.cards).toContain('data-vk-reveal="card"');
      expect(contract.required_primitives).toEqual([
        "MotionProvider",
        "SplitWordsHeading",
        "RevealCard",
        "RevealSection",
      ]);
      expect(contract.blueprint_resource_uri).toBe(
        "vibekit://designkit/craft-guides/motion",
      );
    }
  });

  it("generates pattern CSS for preset styles and null for custom mode", () => {
    const presetCss = buildDesignPatternCssForPage({
      uiStyle: "neo-brutalism",
      tokensOverride: {
        backgroundPattern: "dots",
        backgroundPatternTone: "colored",
      },
      pageKey: "kasir",
    });
    expect(presetCss).toContain('data-vk-pattern="dots"');

    const customCss = buildDesignPatternCssForPage({
      uiStyle: "custom",
      tokensOverride: { backgroundPattern: "dots" },
      pageKey: "kasir",
    });
    expect(customCss).toBeNull();
  });

  it("gives both 6 preset styles and Mode Bebas unified GSAP+Motion+Lenis web rules while keeping mobile Reanimated isolation", () => {
    const neoRules = buildTaskUiImplementationRules({
      language: "id",
      platforms: ["web"],
      designPlatform: "web",
      isCustomStyle: false,
      styleName: "1. Neo Brutalism",
      effectLevel: "balanced",
      motionPackages: ["gsap", "motion", "lenis"],
      pageKey: "kasir",
      htmlOmitted: true,
    });
    const joinedNeo = neoRules.join("\n");
    expect(joinedNeo).toContain("gsap + motion + lenis");
    expect(joinedNeo).toContain("Style DNA asli 1. Neo Brutalism");
    expect(joinedNeo).toContain("SplitWordsHeading");
    expect(joinedNeo).toContain("RevealCard");
    expect(joinedNeo).toContain("vibekit://designkit/craft-guides/motion");
    expect(joinedNeo).toContain("get_task_design");

    const customRules = buildTaskUiImplementationRules({
      language: "id",
      platforms: ["web"],
      designPlatform: "web",
      isCustomStyle: true,
      styleName: "Bebas (Arahan & Referensi)",
      effectLevel: "calm",
      motionPackages: ["gsap", "motion", "lenis", "lucide-react"],
      pageKey: "kasir",
    });
    const joinedCustom = customRules.join("\n");
    expect(joinedCustom).toContain("Mode Bebas / Setara Figma");
    expect(joinedCustom).toContain("gsap + motion + lenis");
    expect(joinedCustom).toContain("SplitWordsHeading");
    expect(joinedCustom).toContain("RevealCard");
    expect(joinedCustom).toContain("MotionProvider");
    expect(joinedCustom).toContain("vibekit://designkit/craft-guides/motion");
    expect(joinedCustom).toContain("shadcn/ui");

    const mobileRules = buildTaskUiImplementationRules({
      language: "en",
      platforms: ["mobile"],
      designPlatform: "mobile",
      isCustomStyle: false,
      styleName: "1. Neo Brutalism",
      effectLevel: "calm",
      motionPackages: ["gsap", "motion", "lenis"],
    });
    expect(mobileRules.join("\n")).toContain("React Native / Expo");
    expect(mobileRules.join("\n")).not.toContain("lenis");
  });

  it("identifies foundation/theme and shared UI component/page tasks while excluding pure backend tasks", () => {
    expect(
      isThemeOrFoundationTask({
        key: "T-001",
        title: "Setup proyek dan tema global",
        description: "Inisialisasi app shell dan token warna.",
        isFirstTask: false,
      }),
    ).toBe(true);
    expect(
      isThemeOrFoundationTask({
        key: "T-002",
        title: "Bangun komponen Navbar & ProductCard dengan animasi",
        description: "Komponen bersama header dan kartu produk.",
        isFirstTask: false,
      }),
    ).toBe(true);
    expect(
      isThemeOrFoundationTask({
        key: "T-004",
        title: "Buat halaman Katalog Produk",
        description: "Tampilkan grid kartu produk dan filter.",
        isFirstTask: false,
      }),
    ).toBe(true);
    expect(
      isThemeOrFoundationTask({
        key: "T-003",
        title: "Buat API POST /api/orders",
        description: "Validasi payload transaksi dan simpan ke PostgreSQL.",
        isFirstTask: false,
      }),
    ).toBe(false);
    expect(
      isThemeOrFoundationTask({
        key: "T-005",
        title: "Migrasi tabel database PostgreSQL orders",
        description: "Tambahkan index dan migration SQL.",
        isFirstTask: false,
      }),
    ).toBe(false);
    expect(
      isThemeOrFoundationTask({
        key: "T-001",
        title: "Inisialisasi skema DB",
        description: "Setup tabel awal.",
        isFirstTask: true,
      }),
    ).toBe(true);
  });

  it("builds unified foundation design rules (MotionProvider, SplitWordsHeading, RevealCard, RevealSection) for preset styles and Mode Bebas", () => {
    const neoFoundation = buildFoundationDesignRules({
      language: "id",
      isCustomStyle: false,
      styleName: "1. Neo Brutalism",
      motionPackages: ["gsap", "motion", "lenis"],
      hasSharedCss: true,
      hasPatternCss: true,
    }).join("\n");
    expect(neoFoundation).toContain("gsap, motion, lenis");
    expect(neoFoundation).toContain("shared_css, pattern_css, motion_css");
    expect(neoFoundation).toContain("SplitWordsHeading");
    expect(neoFoundation).toContain("RevealCard");
    expect(neoFoundation).toContain("vibekit://designkit/craft-guides/motion");

    const customFoundation = buildFoundationDesignRules({
      language: "en",
      isCustomStyle: true,
      styleName: "Bebas (Arahan & Referensi)",
      motionPackages: ["gsap", "motion", "lenis", "lucide-react"],
      hasSharedCss: true,
      hasPatternCss: false,
    }).join("\n");
    expect(customFoundation).toContain("gsap, motion, lenis, lucide-react");
    expect(customFoundation).toContain("MotionProvider");
    expect(customFoundation).toContain("SplitWordsHeading");
    expect(customFoundation).toContain("RevealCard");
    expect(customFoundation).toContain("RevealSection");
    expect(customFoundation).toContain("vibekit://designkit/craft-guides/motion");

    const mobileFoundation = buildFoundationDesignRules({
      language: "id",
      platforms: ["mobile"],
      designPlatform: "mobile",
      isCustomStyle: true,
      styleName: "Bebas (Arahan & Referensi)",
      motionPackages: ["gsap", "motion", "lenis", "lucide-react"],
      hasSharedCss: true,
      hasPatternCss: false,
    }).join("\n");
    expect(mobileFoundation).toContain("React Native / Expo");
    expect(mobileFoundation).not.toContain("SplitWordsHeading");
    expect(mobileFoundation).not.toContain("lenis");
  });

  it("keeps create_tasks instructions synced for with-DesignKit vs without-DesignKit projects", () => {
    const idWithDesign = ID_INSTRUCTIONS.prdReadyForTasksSteps(true).join("\n");
    expect(idWithDesign).toContain("motion_stack");
    expect(idWithDesign).toContain("gsap + motion + lenis");
    expect(idWithDesign).toContain("SplitWordsHeading");
    expect(idWithDesign).toContain("RevealCard");
    expect(idWithDesign).toContain("vibekit://designkit/craft-guides/motion");

    const idNoDesign = ID_INSTRUCTIONS.prdReadyForTasksSteps(false).join("\n");
    expect(idNoDesign).not.toContain("get_task_design");
    expect(idNoDesign).not.toContain("motion_stack");

    const enWithDesign = EN_INSTRUCTIONS.prdReadyForTasksSteps(true).join("\n");
    expect(enWithDesign).toContain("motion_stack.packages");
    expect(enWithDesign).toContain("SplitWordsHeading");
    expect(enWithDesign).toContain("RevealCard");
    expect(enWithDesign).toContain("vibekit://designkit/craft-guides/motion");
    expect(enWithDesign).toContain("pages[].sections/states");

    const parsed = getTaskDesignSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      include: ["design_md", "tokens", "motion", "references", "html", "kit_css"],
    });
    expect(parsed.success).toBe(true);
  });

  it("builds on-demand kit_css for official styles (null for Mode Bebas) and resolves task craft handoff metadata", () => {
    const tokens = resolveDesignTokens(DEFAULT_DESIGN_FOUNDATIONS[0], null, "neo-brutalism");
    const neoCss = buildDesignKitCssForTask({
      uiStyle: "neo-brutalism",
      platform: "web",
      tokens,
    });
    expect(neoCss).toBeTruthy();
    expect(neoCss).toContain(".nb-card");
    expect(neoCss).toContain(".nb-btn");

    const customCss = buildDesignKitCssForTask({
      uiStyle: "custom",
      platform: "web",
      tokens,
    });
    expect(customCss).toBeNull();

    const handoff = buildTaskCraftHandoff({
      uiStyle: "custom",
      tokensOverride: {
        designRead: "Kasir cepat berfokus efisiensi pemindaian.",
        pageSurfaceModes: { "layar-kasir": "operate" },
      },
      page: {
        key: "layar-kasir",
        title: "Layar Kasir",
        route: "/kasir",
        purpose: "Mencatat penjualan harian",
        lint: {
          errors: [],
          warnings: [],
          info: [],
          craftScore: {
            score: 96,
            grade: "A",
            surfaceMode: "operate",
            counts: { p0: 0, p1: 0, p2: 1 },
          },
        },
      },
      language: "id",
    });
    expect(handoff.surface_mode).toBe("operate");
    expect(handoff.design_read).toBe("Kasir cepat berfokus efisiensi pemindaian.");
    expect(handoff.craft_score?.grade).toBe("A");
    expect(handoff.craft_checklist.length).toBeGreaterThan(0);
    expect(handoff.guide_resource_uris.typography).toBe(
      "vibekit://designkit/craft-guides/typography",
    );

    const kitUri = buildKitCssResourceUri("11111111-1111-4111-8111-111111111111");
    expect(kitUri).toBe(
      "vibekit://project/11111111-1111-4111-8111-111111111111/design/kit-css",
    );

    const uiRules = buildTaskUiImplementationRules({
      language: "id",
      platforms: ["web"],
      designPlatform: "web",
      isCustomStyle: false,
      styleName: "1. Neo Brutalism",
      effectLevel: "balanced",
      motionPackages: ["gsap", "motion", "lenis"],
      surfaceMode: "operate",
      referenceCount: 2,
      kitCssResourceUri: kitUri,
    }).join("\n");
    expect(uiRules).toContain('surface_mode="operate"');
    expect(uiRules).toContain(kitUri);
    expect(uiRules).toContain('include=["references"]');

    const foundationRules = buildFoundationDesignRules({
      language: "id",
      isCustomStyle: false,
      styleName: "1. Neo Brutalism",
      motionPackages: ["gsap", "motion", "lenis"],
      hasSharedCss: true,
      hasPatternCss: true,
      kitCssResourceUri: kitUri,
      referenceCount: 1,
    }).join("\n");
    expect(foundationRules).toContain(kitUri);
    expect(foundationRules).toContain('include=["kit_css"]');
    expect(foundationRules).toContain('include=["references"]');

    const bothCustomRules = buildTaskUiImplementationRules({
      language: "en",
      platforms: ["web", "mobile"],
      designPlatform: "both",
      isCustomStyle: true,
      styleName: "Bebas (Arahan & Referensi)",
      effectLevel: "balanced",
      motionPackages: ["gsap", "motion", "lenis", "embla-carousel", "lucide-react"],
    }).join("\n");
    expect(bothCustomRules).toContain("embla-carousel");
    expect(bothCustomRules).toContain("SplitWordsHeading");
    expect(bothCustomRules).toContain("React Native / Expo");
  });
});
