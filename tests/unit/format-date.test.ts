import { describe, expect, it } from "vitest";
import { formatDateId, formatDateTimeId } from "@/lib/format-date";

describe("Deterministic WIB date formatting", () => {
  it("formats UTC ISO timestamps in WIB (UTC+7) including day rollover", () => {
    expect(formatDateId("2026-11-19T13:15:00.000Z")).toBe("19 Nov 2026");
    expect(formatDateTimeId("2026-11-19T13:15:00.000Z")).toBe(
      "19 Nov 2026, 20.15 WIB",
    );

    expect(formatDateId("2026-11-19T18:30:00.000Z")).toBe("20 Nov 2026");
    expect(formatDateTimeId("2026-11-19T18:30:00.000Z")).toBe(
      "20 Nov 2026, 01.30 WIB",
    );
  });

  it("accepts Date objects and handles Indonesian short month names", () => {
    expect(formatDateId(new Date("2026-08-05T02:04:00.000Z"))).toBe("5 Agu 2026");
    expect(formatDateTimeId(new Date("2026-08-05T02:04:00.000Z"))).toBe(
      "5 Agu 2026, 09.04 WIB",
    );
  });

  it("returns dash fallback for invalid dates", () => {
    expect(formatDateId("not-a-date")).toBe("-");
    expect(formatDateTimeId("not-a-date")).toBe("-");
  });
});
