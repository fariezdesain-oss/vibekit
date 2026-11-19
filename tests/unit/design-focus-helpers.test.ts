import { describe, expect, it } from "vitest";
import {
  computeScaledPinPosition,
  getDesignPageStatusLabel,
  getDesignProjectStatusLabel,
  summarizeLintIssues,
} from "@/design/focus-helpers";

describe("DesignKit focus modal & comment pin helpers", () => {
  it("scales element coordinates and clamps pins inside frame bounds", () => {
    expect(
      computeScaledPinPosition(
        { x: 200, y: 100, width: 120, height: 40 },
        0.5,
        720,
        450,
      ),
    ).toEqual({ left: 100, top: 50 });

    expect(
      computeScaledPinPosition(
        { x: -20, y: 2000, width: 50, height: 20 },
        0.5,
        300,
        400,
      ),
    ).toEqual({ left: 6, top: 372 });
  });

  it("summarizes lint errors, warnings, and info safely even when lint is null", () => {
    expect(summarizeLintIssues(null)).toEqual({
      errors: [],
      warnings: [],
      info: [],
      totalIssues: 0,
    });

    const summary = summarizeLintIssues({
      errors: [],
      warnings: [
        {
          rule: "L10",
          message: "Ditemukan 0 elemen <h1>.",
          count: 1,
          hint: "Tambahkan satu <h1>.",
        },
      ],
      info: [
        {
          rule: "L21",
          message: "1 atribut dibersihkan.",
          count: 1,
          hint: "Hindari atribut on*.",
        },
      ],
    });
    expect(summary.totalIssues).toBe(1);
    expect(summary.warnings).toHaveLength(1);
    expect(summary.info).toHaveLength(1);
  });

  it("maps DesignKit page and project statuses to Indonesian UI labels", () => {
    expect(getDesignPageStatusLabel("planned")).toBe("Direncanakan");
    expect(getDesignPageStatusLabel("drafted")).toBe("Draft siap");
    expect(getDesignPageStatusLabel("revising")).toBe("Perlu revisi");
    expect(getDesignPageStatusLabel("approved")).toBe("Disetujui");

    expect(getDesignProjectStatusLabel("not_started")).toBe("Belum dimulai");
    expect(getDesignProjectStatusLabel("planning")).toBe("Menyusun rencana");
    expect(getDesignProjectStatusLabel("plan_ready")).toBe("Rencana siap");
    expect(getDesignProjectStatusLabel("building")).toBe("Membangun halaman");
    expect(getDesignProjectStatusLabel("done")).toBe("Selesai");
  });
});
