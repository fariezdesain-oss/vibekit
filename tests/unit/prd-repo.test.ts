import { describe, expect, it } from "vitest";
import {
  computePrdCompleteness,
  PRD_SECTION_ORDER,
} from "@/lib/schemas/prd";

describe("PRD sections completeness and schema", () => {
  it("tracks the exact 7 PRD sections in canonical order", () => {
    expect(PRD_SECTION_ORDER).toEqual([
      "overview",
      "requirements",
      "core_features",
      "user_flow",
      "architecture",
      "database_schema",
      "tech_stack",
    ]);
  });

  it("computes done and missing sections cleanly", () => {
    const result = computePrdCompleteness(["requirements", "overview"]);
    expect(result.done).toEqual(["overview", "requirements"]);
    expect(result.missing).toEqual([
      "core_features",
      "user_flow",
      "architecture",
      "database_schema",
      "tech_stack",
    ]);
  });
});

