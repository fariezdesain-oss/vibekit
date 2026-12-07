import { describe, expect, it } from "vitest";
import {
  buildPluginContractPromptLines,
  buildPluginsMarkdownSection,
  collectPluginProductionPackages,
  DESIGN_PLUGIN_IDS,
  isDesignPluginId,
  listDesignPlugins,
  normalizeDesignPluginIds,
} from "@/design/plugins/registry";
import {
  designTokensOverrideSchema,
  saveDesignPlanSchema,
  updateDesignTokensSchema,
} from "@/lib/schemas/design";

describe("DesignKit plugin registry & schemas", () => {
  it("lists all 5 built-in interactive plugins with directives and production packages", () => {
    const plugins = listDesignPlugins();
    expect(plugins.map((p) => p.id)).toEqual([...DESIGN_PLUGIN_IDS]);
    for (const plugin of plugins) {
      expect(plugin.directives.length).toBeGreaterThan(0);
      expect(plugin.productionPackages.length).toBeGreaterThan(0);
      expect(plugin.bundlePath).toBe(`/vk-plugins/${plugin.id}.js`);
    }
  });

  it("normalizes and deduplicates plugin IDs and collects production packages", () => {
    expect(isDesignPluginId("carousel")).toBe(true);
    expect(isDesignPluginId("unknown-plugin")).toBe(false);

    const normalized = normalizeDesignPluginIds([
      "carousel",
      "invalid",
      "CAROUSEL",
      "charts",
    ]);
    expect(normalized).toEqual(["carousel", "charts"]);

    const pkgs = collectPluginProductionPackages(normalized);
    expect(pkgs).toContain("embla-carousel-react");
    expect(pkgs).toContain("recharts");
  });

  it("formats MCP contract prompt lines and DESIGN.md section", () => {
    const lines = buildPluginContractPromptLines(["portfolio"], "id");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("data-vk-filter-group");

    const md = buildPluginsMarkdownSection(["carousel", "scrollytelling"]);
    expect(md).toContain("Carousel Interaktif");
    expect(md).toContain("Scrollytelling");
    expect(md).toContain("embla-carousel-react");
    expect(md).toContain("gsap");
  });

  it("validates enabledPlugins and sandboxMode in design schemas", () => {
    const overrideParsed = designTokensOverrideSchema.safeParse({
      enabledPlugins: ["carousel", "portfolio"],
      sandboxMode: "open_sandbox",
      sandboxDependencies: { three: "^0.170.0" },
    });
    expect(overrideParsed.success).toBe(true);

    const invalidDep = designTokensOverrideSchema.safeParse({
      sandboxDependencies: { "bad package!": "1.0.0" },
    });
    expect(invalidDep.success).toBe(false);

    const planParsed = saveDesignPlanSchema.safeParse({
      project_id: "550e8400-e29b-41d4-a716-446655440000",
      pages: [
        {
          key: "landing-utama",
          title: "Landing Utama",
          purpose: "Menampilkan penawaran produk utama secara jelas.",
          route: "/",
          feature_keys: ["fitur-utama"],
          sections: ["Hero", "Carousel fitur"],
        },
      ],
      enabled_plugins: ["carousel", "bento-effects"],
    });
    expect(planParsed.success).toBe(true);

    const tokenUpdateParsed = updateDesignTokensSchema.safeParse({
      project_id: "550e8400-e29b-41d4-a716-446655440000",
      enabled_plugins: ["charts"],
    });
    expect(tokenUpdateParsed.success).toBe(true);
  });
});
