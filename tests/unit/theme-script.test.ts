import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUseServerInsertedHTML, capturedCallbacks } = vi.hoisted(() => {
  const callbacks: Array<() => unknown> = [];
  return {
    capturedCallbacks: callbacks,
    mockUseServerInsertedHTML: vi.fn((cb: () => unknown) => {
      callbacks.push(cb);
    }),
  };
});

vi.mock("next/navigation", () => ({
  useServerInsertedHTML: mockUseServerInsertedHTML,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useRef: <T,>(initialValue: T) => ({ current: initialValue }),
    useState: <T,>(initialValue: T | (() => T)) => [
      typeof initialValue === "function"
        ? (initialValue as () => T)()
        : initialValue,
      vi.fn(),
    ],
    useLayoutEffect: vi.fn(),
  };
});

import { THEME_INIT_SCRIPT, ThemeScript } from "@/components/layout/ThemeScript";

describe("ThemeScript React 19 / Next.js 16 SSR injection", () => {
  beforeEach(() => {
    capturedCallbacks.length = 0;
    vi.clearAllMocks();
  });

  it("returns null from component render and injects theme init script once via useServerInsertedHTML", () => {
    const rendered = ThemeScript();
    expect(rendered).toBeNull();
    expect(mockUseServerInsertedHTML).toHaveBeenCalledTimes(1);

    const callback = capturedCallbacks[0];
    expect(callback).toBeTypeOf("function");

    const firstFlush = callback?.() as ReactElement<{
      id?: string;
      dangerouslySetInnerHTML?: { __html: string };
    }>;
    expect(firstFlush).not.toBeNull();
    expect(firstFlush.type).toBe("script");
    expect(firstFlush.props.id).toBe("vibekit-theme-init");
    expect(firstFlush.props.dangerouslySetInnerHTML?.__html).toBe(
      THEME_INIT_SCRIPT,
    );

    const secondFlush = callback?.();
    expect(secondFlush).toBeNull();
  });
});
