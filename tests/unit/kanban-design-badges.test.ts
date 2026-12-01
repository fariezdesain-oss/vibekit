import { describe, expect, it } from "vitest";
import {
  buildUnlinkedDesignPagesPrompt,
  deriveKanbanDesignBanner,
} from "@/lib/agent-progress";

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

  it("shows unlinked warning when DesignKit is done and has pages not linked to any task", () => {
    const banner = deriveKanbanDesignBanner({
      designSummary: {
        status: "done",
        approvedPages: 3,
        totalPages: 3,
      },
      designPages: [
        { key: "kasir" },
        { key: "riwayat-transaksi" },
        { key: "pengaturan-toko" },
      ],
      tasks: [{ designPageKey: "kasir", designStale: false }],
    });
    expect(banner).not.toBeNull();
    expect(banner?.kind).toBe("unlinked");
    expect(banner?.unlinkedPages).toEqual([
      "riwayat-transaksi",
      "pengaturan-toko",
    ]);

    const prompt = buildUnlinkedDesignPagesPrompt(
      "proj-1",
      banner?.unlinkedPages ?? [],
    );
    expect(prompt).toContain("proj-1");
    expect(prompt).toContain("riwayat-transaksi");
    expect(prompt).toContain("pengaturan-toko");
    expect(prompt).toContain("create_tasks");
  });

  it("keeps in_progress banner visible while DesignKit is building even if tasks list has unlinked pages", () => {
    const banner = deriveKanbanDesignBanner({
      designSummary: {
        status: "building",
        approvedPages: 2,
        totalPages: 5,
      },
      designPages: [{ key: "kasir" }, { key: "riwayat-transaksi" }],
      tasks: [{ designPageKey: "kasir", designStale: false }],
    });
    expect(banner).not.toBeNull();
    expect(banner?.kind).toBe("in_progress");
    expect(banner?.title).toContain("2/5");
  });

  it("returns null when DesignKit is done and every page is linked without stale tasks", () => {
    const banner = deriveKanbanDesignBanner({
      designSummary: {
        status: "done",
        approvedPages: 2,
        totalPages: 2,
      },
      designPages: [{ key: "kasir" }, { key: "stok" }],
      tasks: [
        { designPageKey: "kasir", designStale: false },
        { designPageKey: "stok", designStale: false },
      ],
    });
    expect(banner).toBeNull();
  });
});
