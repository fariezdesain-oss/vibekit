import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRedirect, mockRequireSession } = vi.hoisted(() => ({
  mockRedirect: vi.fn((target: string) => {
    throw new Error(`NEXT_REDIRECT:${target}`);
  }),
  mockRequireSession: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("@/lib/auth", () => ({
  requireSession: mockRequireSession,
}));

import DesignKitLayout from "@/app/designkit/layout";
import { SessionExpiredModal } from "@/components/layout/SessionExpiredModal";
import { QueryProvider } from "@/components/providers/QueryProvider";

describe("DesignKitLayout provider and session guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitors to /login with next and session_expired reason", async () => {
    mockRequireSession.mockResolvedValue(null);

    await expect(DesignKitLayout({ children: "child-node" })).rejects.toThrow(
      "NEXT_REDIRECT:/login?next=%2Fdesignkit&reason=session_expired",
    );
    expect(mockRedirect).toHaveBeenCalledWith(
      "/login?next=%2Fdesignkit&reason=session_expired",
    );
  });

  it("wraps authenticated children with QueryProvider so useQuery hooks have a QueryClient", async () => {
    mockRequireSession.mockResolvedValue({ user: { id: "u-1" } });
    const marker = "designkit-children-marker";

    const element = (await DesignKitLayout({
      children: marker,
    })) as ReactElement<{ children?: unknown }>;

    expect(element.type).toBe(QueryProvider);
    const childrenArr = Array.isArray(element.props.children)
      ? (element.props.children as Array<unknown>)
      : [element.props.children];
    expect(
      childrenArr.some(
        (c) =>
          typeof c === "object" &&
          c !== null &&
          "type" in c &&
          (c as { type: unknown }).type === SessionExpiredModal,
      ),
    ).toBe(true);
    expect(childrenArr).toContain(marker);
  });
});
