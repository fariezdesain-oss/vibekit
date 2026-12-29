import { describe, expect, it } from "vitest";
import { pickReadableContrast } from "@/design/contrast";
import {
  DESIGN_PLUGIN_CATALOG,
  resolveDesignPlugins,
} from "@/design/plugins/registry";
import {
  findBuiltInTemplatePackBySlug,
  listBuiltInTemplatePacks,
} from "@/design/templates/catalog";
import {
  normalizeTemplatePackSlug,
  parseAndSanitizeTemplatePackJson,
  serializeProjectToTemplatePack,
} from "@/design/templates/packs";
import { isCuratedGoogleFont } from "@/design/typography";
import { updateDesignSetupSchema } from "@/lib/schemas/design";

describe("design template pack library & importer", () => {
  it("provides 7 built-in starter packs with valid schema, curated fonts, readable contrast, and plugin metadata", () => {
    const packs = listBuiltInTemplatePacks();
    expect(packs).toHaveLength(7);
    for (const pack of packs) {
      const parsed = parseAndSanitizeTemplatePackJson(pack.payload);
      expect(parsed.ok).toBe(true);
      const resolvedPlugins = resolveDesignPlugins(
        pack.payload.enabledPlugins ?? [],
      );
      expect(resolvedPlugins.length).toBe(
        (pack.payload.enabledPlugins ?? []).length,
      );
      if (pack.payload.typography) {
        expect(isCuratedGoogleFont(pack.payload.typography.display)).toBe(true);
        expect(isCuratedGoogleFont(pack.payload.typography.body)).toBe(true);
        expect(isCuratedGoogleFont(pack.payload.typography.mono)).toBe(true);
      }
      if (pack.payload.customPalette) {
        const contrast = pickReadableContrast(
          pack.payload.customPalette.primary,
        );
        expect(contrast.ok).toBe(true);
      }
      expect((pack.payload.suggestedPages ?? []).length).toBeGreaterThanOrEqual(2);
      const validDirectives = new Set(
        DESIGN_PLUGIN_CATALOG.flatMap((plugin) => [...plugin.directives]),
      );
      const mentionedDirectives =
        pack.payload.userBrief?.match(/\bdata-vk-[a-z-]+/g) ?? [];
      for (const directive of mentionedDirectives) {
        expect(validDirectives.has(directive)).toBe(true);
      }
    }
    const sandboxStarter = findBuiltInTemplatePackBySlug("3d-sandbox-showcase");
    expect(sandboxStarter?.payload.sandboxMode).toBe("open_sandbox");
    expect(sandboxStarter?.payload.sandboxDependencies?.three).toBeDefined();
    const luxury3dStarter = findBuiltInTemplatePackBySlug("luxury-3d-scrollytelling");
    expect(luxury3dStarter?.payload.sandboxMode).toBe("open_sandbox");
    expect(luxury3dStarter?.payload.sandboxDependencies?.three).toBe("0.170.0");
    expect(luxury3dStarter?.payload.sandboxDependencies?.gsap).toBeDefined();
    expect(luxury3dStarter?.payload.sandboxDependencies?.lenis).toBeDefined();
  });

  it("sanitizes sharedCss and rejects invalid JSON template pack payloads", () => {
    const bad = parseAndSanitizeTemplatePackJson({ name: "x" });
    expect(bad.ok).toBe(false);

    const dirtyCssPack = serializeProjectToTemplatePack({
      name: "My Custom Agency Pack!",
      sharedCss:
        ".hero{color:var(--vk-color-primary);background-image:url(https://evil.example/a.png);}",
      enabledPlugins: ["carousel", "charts"],
      colorMode: "dark",
    });
    const parsed = parseAndSanitizeTemplatePackJson(dirtyCssPack);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.slug).toBe("my-custom-agency-pack");
      expect(parsed.payload.sharedCss).not.toContain("evil.example");
      expect(parsed.payload.enabledPlugins).toEqual(["carousel", "charts"]);
    }
    expect(normalizeTemplatePackSlug("___")).toBe("template-kustom");
  });

  it("validates clear_tokens on updateDesignSetupSchema so installed packs can be cleanly detached", () => {
    const parsed = updateDesignSetupSchema.safeParse({
      tokens_override: {
        enabledPlugins: [],
        sandboxMode: "standard",
      },
      clear_tokens: {
        templatePackId: true,
        customPalette: true,
        typography: true,
        sharedCss: true,
        enabledPlugins: true,
        sandboxDependencies: true,
      },
    });
    expect(parsed.success).toBe(true);
  });
});
