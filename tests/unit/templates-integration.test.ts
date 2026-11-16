import { describe, expect, it } from "vitest";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";

describe("Starter templates catalog", () => {
  it("contains the 3 default starter templates from PRD §21 & §23-E", () => {
    const slugs = DEFAULT_STARTER_TEMPLATES.map((t) => t.slug);
    expect(slugs).toEqual([
      "nextjs-fullstack",
      "expo-mobile",
      "monorepo-express-tanstack",
    ]);
    for (const tpl of DEFAULT_STARTER_TEMPLATES) {
      expect(tpl.isFree).toBe(true);
      expect(tpl.stack.items.length).toBeGreaterThanOrEqual(3);
      expect(tpl.repoUrl).toMatch(/^https:\/\//);
    }
  });
});

