import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("PrdViewer scroll reset on section switch", () => {
  const source = readFileSync(
    path.resolve(process.cwd(), "src/components/prd/PrdViewer.tsx"),
    "utf8",
  );

  it("resets scroll to top on desktop and to the section heading on mobile when selecting a PRD section", () => {
    expect(source).toContain("contentCardRef");
    expect(source).toContain("min-w-0 scroll-mt-16 sm:scroll-mt-20");
    expect(source).toContain("window.requestAnimationFrame");
    expect(source).toContain("window.cancelAnimationFrame");
    expect(source).toContain("window.innerWidth < 768");
    expect(source).toContain("scrollIntoView");
    expect(source).toContain('window.scrollTo({ top: 0, left: 0, behavior: "auto" })');
    expect(source).toMatch(
      /function handleSelectSection[\s\S]*?scrollToSectionTop\(\);/,
    );
  });
});
