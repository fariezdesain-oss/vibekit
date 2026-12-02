import { describe, expect, it } from "vitest";
import {
  assertAllowedDesignStage,
  canCompleteDesignWorkspace,
  canModifyDesignSetup,
  DESIGN_PROJECT_STATUSES,
  findUnlinkedDesignPages,
  inferDefaultDesignPlatform,
  resolveDesignPagePlatform,
} from "@/core/design-state";

describe("DesignKit state machine", () => {
  it("defines the 4 ordered design project statuses", () => {
    expect(DESIGN_PROJECT_STATUSES).toEqual([
      "planning",
      "plan_ready",
      "building",
      "done",
    ]);
  });

  it("enforces allowed stages for DesignKit MCP tools", () => {
    expect(assertAllowedDesignStage("not_started", "get_design_status").allowed).toBe(true);
    expect(assertAllowedDesignStage("not_started", "get_design_context").allowed).toBe(false);
    expect(assertAllowedDesignStage("planning", "get_design_context").allowed).toBe(true);
    expect(assertAllowedDesignStage("planning", "save_design_plan").allowed).toBe(true);
    expect(assertAllowedDesignStage("plan_ready", "save_design_plan").allowed).toBe(true);
    expect(assertAllowedDesignStage("building", "save_design_plan").allowed).toBe(false);
    expect(assertAllowedDesignStage("planning", "add_design_page").allowed).toBe(false);
    expect(assertAllowedDesignStage("plan_ready", "add_design_page").allowed).toBe(true);
    expect(assertAllowedDesignStage("building", "add_design_page").allowed).toBe(true);
    expect(assertAllowedDesignStage("done", "add_design_page").allowed).toBe(false);
    expect(assertAllowedDesignStage("planning", "add_design_pages").allowed).toBe(false);
    expect(assertAllowedDesignStage("plan_ready", "add_design_pages").allowed).toBe(true);
    expect(assertAllowedDesignStage("building", "add_design_pages").allowed).toBe(true);
    expect(assertAllowedDesignStage("done", "add_design_pages").allowed).toBe(false);
    expect(assertAllowedDesignStage("plan_ready", "get_next_design_work").allowed).toBe(false);
    expect(assertAllowedDesignStage("building", "get_next_design_work").allowed).toBe(true);
    expect(assertAllowedDesignStage("building", "save_design_page").allowed).toBe(true);
    expect(assertAllowedDesignStage("done", "save_design_page").allowed).toBe(false);
    expect(assertAllowedDesignStage("not_started", "update_design_tokens")).toMatchObject({
      allowed: false,
      code: "DESIGN_NOT_READY",
    });
    expect(assertAllowedDesignStage("planning", "update_design_tokens")).toMatchObject({
      allowed: false,
      code: "FORBIDDEN_STAGE",
    });
    expect(assertAllowedDesignStage("plan_ready", "update_design_tokens").allowed).toBe(true);
    expect(assertAllowedDesignStage("building", "update_design_tokens").allowed).toBe(true);
    expect(assertAllowedDesignStage("done", "update_design_tokens")).toMatchObject({
      allowed: false,
      code: "FORBIDDEN_STAGE",
    });
    expect(assertAllowedDesignStage("building", "unknown_future_tool")).toMatchObject({
      allowed: false,
      code: "FORBIDDEN_STAGE",
    });
  });

  it("locks design setup once any page is drafted and infers/resolves platform including both", () => {
    expect(canModifyDesignSetup(0)).toBe(true);
    expect(canModifyDesignSetup(1)).toBe(false);
    expect(inferDefaultDesignPlatform(["mobile"])).toBe("mobile");
    expect(inferDefaultDesignPlatform(["web", "mobile"])).toBe("both");
    expect(inferDefaultDesignPlatform(["desktop", "mobile"])).toBe("both");
    expect(inferDefaultDesignPlatform(["web", "desktop"])).toBe("web");
    expect(inferDefaultDesignPlatform([])).toBe("web");

    expect(resolveDesignPagePlatform("mobile", "web")).toBe("web");
    expect(resolveDesignPagePlatform("web", "mobile")).toBe("mobile");
    expect(resolveDesignPagePlatform("mobile", "both")).toBe("mobile");
    expect(resolveDesignPagePlatform("web", "both")).toBe("web");
    expect(resolveDesignPagePlatform(null, "both")).toBe("web");
  });

  it("finds unlinked DesignKit pages cleanly and deduplicates repeated page keys", () => {
    expect(
      findUnlinkedDesignPages(
        ["beranda", "kasir", "laporan", "kasir"],
        [null, undefined, "beranda"],
      ),
    ).toEqual(["kasir", "laporan"]);

    expect(
      findUnlinkedDesignPages(["beranda", "kasir"], ["beranda", "kasir"]),
    ).toEqual([]);
  });

  it("only allows completing workspace when every page is drafted/approved and openCommentCount is 0", () => {
    expect(
      canCompleteDesignWorkspace({
        status: "building",
        pages: [{ status: "revising" }, { status: "approved" }],
        openCommentCount: 0,
      }),
    ).toBe(false);

    expect(
      canCompleteDesignWorkspace({
        status: "building",
        pages: [{ status: "planned" }, { status: "drafted" }],
        openCommentCount: 0,
      }),
    ).toBe(false);

    expect(
      canCompleteDesignWorkspace({
        status: "building",
        pages: [{ status: "drafted" }, { status: "approved" }],
        openCommentCount: 1,
      }),
    ).toBe(false);

    expect(
      canCompleteDesignWorkspace({
        status: "building",
        pages: [{ status: "drafted" }, { status: "approved" }],
        openCommentCount: 0,
      }),
    ).toBe(true);
  });
});

