import { describe, expect, it } from "vitest";
import { compileFullPrdMarkdown } from "@/db/repositories/prd-repo";

describe("PRD markdown compiler", () => {
  it("compiles all 7 PRD sections in canonical order", () => {
    const md = compileFullPrdMarkdown("Kasir Sederhana", [
      { section: "tech_stack", content: "Next.js + PostgreSQL" },
      { section: "overview", content: "Ringkasan aplikasi kasir." },
    ]);

    const idxOverview = md.indexOf("## 1. Overview");
    const idxReq = md.indexOf("## 2. Requirements");
    const idxTech = md.indexOf("## 7. Tech Stack");

    expect(md).toContain("# PRD — Kasir Sederhana");
    expect(idxOverview).toBeGreaterThan(-1);
    expect(idxReq).toBeGreaterThan(idxOverview);
    expect(idxTech).toBeGreaterThan(idxReq);
    expect(md).toContain("Ringkasan aplikasi kasir.");
    expect(md).toContain("Next.js + PostgreSQL");
    expect(md).toContain("_Belum ditulis._");
  });
});

