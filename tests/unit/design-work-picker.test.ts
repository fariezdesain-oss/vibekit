import { describe, expect, it } from "vitest";
import {
  pickNextDesignWork,
  type DesignWorkCandidate,
} from "@/core/design-work-picker";

describe("Design work picker & parallel concurrency", () => {
  const now = new Date("2026-11-19T10:00:00.000Z");

  it("prioritizes revise (oldest open comment) ahead of planned draft and respects stale 5m claims", () => {
    const sixMinAgo = new Date(now.getTime() - 6 * 60 * 1000);
    const twoMinAgo = new Date(now.getTime() - 2 * 60 * 1000);

    const pages: DesignWorkCandidate[] = [
      {
        id: "1",
        key: "halaman-1",
        position: 0,
        status: "planned",
        claimedAt: null,
        openCommentCount: 0,
        oldestOpenCommentAt: null,
      },
      {
        id: "2",
        key: "halaman-2",
        position: 1,
        status: "revising",
        claimedAt: twoMinAgo, // actively claimed (< 5 min)
        openCommentCount: 2,
        oldestOpenCommentAt: new Date("2026-11-19T08:00:00.000Z"),
      },
      {
        id: "3",
        key: "halaman-3",
        position: 2,
        status: "revising",
        claimedAt: sixMinAgo, // stale claim (> 5 min)
        openCommentCount: 1,
        oldestOpenCommentAt: new Date("2026-11-19T09:00:00.000Z"),
      },
    ];

    const picked = pickNextDesignWork(pages, now);
    expect(picked.type).toBe("revise");
    if (picked.type) {
      expect(picked.page.key).toBe("halaman-3");
    }
  });

  it("picks revising page without open comments as revise work ahead of planned draft", () => {
    const picked = pickNextDesignWork(
      [
        {
          id: "1",
          key: "halaman-planned",
          position: 0,
          status: "planned",
          claimedAt: null,
          openCommentCount: 0,
          oldestOpenCommentAt: null,
        },
        {
          id: "2",
          key: "halaman-revising-no-comment",
          position: 1,
          status: "revising",
          claimedAt: null,
          openCommentCount: 0,
          oldestOpenCommentAt: null,
        },
      ],
      now,
    );
    expect(picked.type).toBe("revise");
    if (picked.type) {
      expect(picked.page.key).toBe("halaman-revising-no-comment");
    }
  });

  it("returns design_done when all pages are approved with 0 open comments", () => {
    expect(
      pickNextDesignWork(
        [
          {
            id: "1",
            key: "a",
            position: 0,
            status: "approved",
            claimedAt: null,
            openCommentCount: 0,
            oldestOpenCommentAt: null,
          },
        ],
        now,
      ),
    ).toEqual({ type: null, reason: "design_done" });
  });
});

