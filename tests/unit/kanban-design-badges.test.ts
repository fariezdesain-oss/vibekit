import { describe, expect, it } from "vitest";
import { deriveKanbanDesignBanner } from "@/lib/agent-progress";

describe("Kanban DesignKit banner & stale badge helpers", () => {
  it("returns null when project has no DesignKit setup", () => {
    expect(
      deriveKanbanDesignBanner({
        designSummary: null,
        tasks: [{ designPageKey: null, designStale: false }],
      }),
    ).toBeNull();
  });

  it("returns informative non-blocking banner while DesignKit is not done", () => {
    const banner = deriveKanbanDesignBanner({
      designSummary: {
        status: "building",
        approvedPages: 2,
        totalPages: 5,
      },
      tasks: [{ designPageKey: "kasir", designStale: false }],
    });
    expect(banner).not.toBeNull();
    expect(banner?.kind).toBe("in_progress");
    expect(banner?.title).toContain("2/5");
  });

  it("returns informative non-blocking banner even when Kanban tasks list is empty", () => {
    const banner = deriveKanbanDesignBanner({
      designSummary: {
        status: "building",
        approvedPages: 1,
        totalPages: 3,
      },
      tasks: [],
    });
    expect(banner).not.toBeNull();
    expect(banner?.kind).toBe("in_progress");
    expect(banner?.title).toContain("1/3");
  });

  it("prioritizes stale warning when tasks are marked designStale", () => {
    const banner = deriveKanbanDesignBanner({
      designSummary: {
        status: "done",
        approvedPages: 5,
        totalPages: 5,
      },
      tasks: [
        { designPageKey: "kasir", designStale: true },
        { designPageKey: "stok", designStale: true },
        { designPageKey: "laporan", designStale: false },
      ],
    });
    expect(banner).not.toBeNull();
    expect(banner?.kind).toBe("stale");
    expect(banner?.staleCount).toBe(2);
    expect(banner?.title).toContain("2");
  });
});
