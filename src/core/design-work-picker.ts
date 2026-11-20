import type { DesignPageStatus } from "@/lib/schemas/design";

export const STALE_DESIGN_CLAIM_MS = 10 * 60 * 1000; // 10 minutes (§9 get_next_design_work)

export interface DesignWorkCandidate {
  id: string;
  key: string;
  position: number;
  status: DesignPageStatus;
  claimedAt: Date | null;
  openCommentCount: number;
  oldestOpenCommentAt: Date | null;
}

export type DesignWorkPickResult =
  | { type: "revise" | "draft"; page: DesignWorkCandidate }
  | { type: null; reason: "waiting_review" | "design_done" };

export function isDesignClaimStale(
  claimedAt: Date | null,
  now: Date,
): boolean {
  if (!claimedAt) return true;
  return now.getTime() - claimedAt.getTime() > STALE_DESIGN_CLAIM_MS;
}

export function pickNextDesignWork(
  pages: readonly DesignWorkCandidate[],
  now: Date = new Date(),
): DesignWorkPickResult {
  if (pages.length === 0) {
    return { type: null, reason: "waiting_review" };
  }

  if (pages.every((p) => p.status === "approved" && p.openCommentCount === 0)) {
    return { type: null, reason: "design_done" };
  }

  const available = pages.filter((p) => isDesignClaimStale(p.claimedAt, now));

  const reviseCandidates = available
    .filter((p) => p.openCommentCount > 0 || p.status === "revising")
    .sort((a, b) => {
      const hasOpenA = a.openCommentCount > 0 ? 0 : 1;
      const hasOpenB = b.openCommentCount > 0 ? 0 : 1;
      if (hasOpenA !== hasOpenB) return hasOpenA - hasOpenB;
      const timeA = a.oldestOpenCommentAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const timeB = b.oldestOpenCommentAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      if (timeA !== timeB) return timeA - timeB;
      return a.position - b.position;
    });

  if (reviseCandidates.length > 0) {
    return { type: "revise", page: reviseCandidates[0]! };
  }

  const draftCandidates = available
    .filter((p) => p.status === "planned")
    .sort((a, b) => a.position - b.position);

  if (draftCandidates.length > 0) {
    return { type: "draft", page: draftCandidates[0]! };
  }

  return { type: null, reason: "waiting_review" };
}

