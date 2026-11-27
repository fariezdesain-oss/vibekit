import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RouteLoadingView } from "@/components/navigation/RouteLoadingView";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import {
  getNavigationLabel,
  shouldTrackLinkClick,
  startNavigation,
  stopNavigation,
  subscribeNavigation,
} from "@/lib/navigation-progress";

const baseClick = {
  href: "/app",
  currentUrl: "https://vibekit.local/",
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  target: null,
  hasDownload: false,
};

describe("navigation-progress core helpers", () => {
  it("tracks valid internal navigations across VibeKit and DesignKit", () => {
    expect(shouldTrackLinkClick({ ...baseClick, href: "/app" })).toBe(true);
    expect(
      shouldTrackLinkClick({
        ...baseClick,
        currentUrl: "https://vibekit.local/app",
        href: "/designkit/p/123e4567-e89b-12d3-a456-426614174000",
      }),
    ).toBe(true);
    expect(
      shouldTrackLinkClick({
        ...baseClick,
        currentUrl: "https://vibekit.local/app",
        href: "/app/connect?projectId=abc",
      }),
    ).toBe(true);
    expect(
      shouldTrackLinkClick({
        ...baseClick,
        href: "https://vibekit.local/login",
      }),
    ).toBe(true);
  });

  it("ignores external links, modifiers, downloads, non-self targets, hashes, and identical URLs", () => {
    expect(
      shouldTrackLinkClick({ ...baseClick, href: "https://example.com/docs" }),
    ).toBe(false);
    expect(
      shouldTrackLinkClick({ ...baseClick, href: "mailto:hello@vibekit.id" }),
    ).toBe(false);
    expect(shouldTrackLinkClick({ ...baseClick, target: "_blank" })).toBe(
      false,
    );
    expect(shouldTrackLinkClick({ ...baseClick, hasDownload: true })).toBe(
      false,
    );
    expect(shouldTrackLinkClick({ ...baseClick, ctrlKey: true })).toBe(false);
    expect(shouldTrackLinkClick({ ...baseClick, metaKey: true })).toBe(false);
    expect(shouldTrackLinkClick({ ...baseClick, shiftKey: true })).toBe(false);
    expect(shouldTrackLinkClick({ ...baseClick, altKey: true })).toBe(false);
    expect(shouldTrackLinkClick({ ...baseClick, button: 1 })).toBe(false);
    expect(
      shouldTrackLinkClick({ ...baseClick, defaultPrevented: true }),
    ).toBe(false);
    expect(shouldTrackLinkClick({ ...baseClick, href: "#fitur" })).toBe(false);
    expect(
      shouldTrackLinkClick({
        ...baseClick,
        currentUrl: "https://vibekit.local/app/connect?projectId=abc",
        href: "/app/connect?projectId=abc",
      }),
    ).toBe(false);
    expect(
      shouldTrackLinkClick({
        ...baseClick,
        href: "/api/designkit/projects/123/export.zip",
      }),
    ).toBe(false);
    expect(
      shouldTrackLinkClick({
        ...baseClick,
        href: "/api/app/projects/123/prd.md",
      }),
    ).toBe(false);
  });

  it("maps VibeKit and DesignKit routes to specific Indonesian labels", () => {
    expect(getNavigationLabel("/designkit/p/123")).toBe(
      "Menyiapkan kanvas DesignKit...",
    );
    expect(getNavigationLabel("/designkit/connect")).toBe(
      "Membuka koneksi DesignKit...",
    );
    expect(getNavigationLabel("/designkit")).toBe(
      "Membuka proyek DesignKit...",
    );
    expect(getNavigationLabel("/app/p/123/questions")).toBe(
      "Membuka pertanyaan klarifikasi...",
    );
    expect(getNavigationLabel("/app/p/123/map")).toBe(
      "Membuka peta fitur...",
    );
    expect(getNavigationLabel("/app/p/123/prd")).toBe(
      "Membuka dokumen PRD...",
    );
    expect(getNavigationLabel("/app/p/123/tasks")).toBe(
      "Membuka papan Kanban...",
    );
    expect(getNavigationLabel("/app/connect?projectId=123")).toBe(
      "Membuka koneksi agent...",
    );
    expect(getNavigationLabel("/app/settings")).toBe(
      "Membuka pengaturan akun...",
    );
    expect(getNavigationLabel("/app")).toBe("Membuka dashboard VibeKit...");
    expect(getNavigationLabel("/login")).toBe("Membuka halaman masuk...");
    expect(getNavigationLabel("/register")).toBe("Membuka halaman daftar...");
    expect(getNavigationLabel("/")).toBe("Memuat halaman...");
  });

  it("publishes programmatic navigation start and stop events and unsubscribes cleanly", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeNavigation(listener);

    startNavigation("/designkit/p/abc");
    stopNavigation();
    unsubscribe();
    startNavigation("/app");

    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenNthCalledWith(1, {
      type: "start",
      href: "/designkit/p/abc",
    });
    expect(listener).toHaveBeenNthCalledWith(2, { type: "stop" });
  });
});

describe("RouteLoadingView and PageSkeleton SSR", () => {
  it("renders all 4 route loading variants cleanly with accessibility status attributes", () => {
    const cases = [
      { variant: "default" as const, expected: "Memuat halaman VibeKit..." },
      {
        variant: "project" as const,
        expected: "Memuat ruang kerja proyek...",
      },
      {
        variant: "designkit-home" as const,
        expected: "Memuat proyek DesignKit...",
      },
      {
        variant: "designkit-workspace" as const,
        expected: "Menyiapkan kanvas DesignKit...",
      },
    ];

    for (const item of cases) {
      const html = renderToStaticMarkup(
        createElement(RouteLoadingView, { variant: item.variant }),
      );
      expect(html).toContain('role="status"');
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain(item.expected);
    }

    const skeletonHtml = renderToStaticMarkup(createElement(PageSkeleton));
    expect(skeletonHtml).toContain("Memuat halaman VibeKit...");
  });
});
