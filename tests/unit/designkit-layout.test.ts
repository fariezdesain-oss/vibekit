import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { resolveDesignTokens } from "@/design/tokens";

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
import { DesignSetupEditorModal } from "@/components/design/workspace/DesignSetupEditorModal";
import { DesignStyleReferenceModal } from "@/components/design/workspace/DesignStyleReferenceModal";
import { DesignWorkspaceHeader } from "@/components/design/workspace/DesignWorkspaceHeader";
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
    const wrapperEl = childrenArr[1] as ReactElement<{
      className?: string;
      children?: unknown;
    }>;
    expect(wrapperEl.props.className).toContain(
      "pb-[calc(4.5rem+env(safe-area-inset-bottom))]",
    );
    expect(wrapperEl.props.children).toBe(marker);
  });
});

describe("DesignKit post-draft theme editor and style reference modal", () => {
  it("shows Palet & Tema button in DesignWorkspaceHeader for Custom Mode and Palet & Pola for preset styles when canEditSetup is false", () => {
    const baseProps = {
      projectId: "11111111-1111-4111-8111-111111111111",
      platform: "web" as const,
      effectivePlatformFilter: "all" as const,
      status: "building" as const,
      tab: "canvas" as const,
      pageCount: 2,
      viewport: "desktop" as const,
      busy: false,
      canEditSetup: false,
      canComplete: true,
      styleRefOpen: false,
      setupEditorOpen: false,
      patternEditorOpen: false,
      onSelectTab: vi.fn(),
      onChangeViewport: vi.fn(),
      onOpenStyleRef: vi.fn(),
      onToggleSetupEditor: vi.fn(),
      onTogglePatternEditor: vi.fn(),
      onReopenDesign: vi.fn(),
      onCompleteDesign: vi.fn(),
      onDeleteDesign: vi.fn(),
    };

    const customHtml = renderToStaticMarkup(
      createElement(DesignWorkspaceHeader, { ...baseProps, isCustomStyle: true }),
    );
    expect(customHtml).toContain("Palet &amp; Tema");

    const presetHtml = renderToStaticMarkup(
      createElement(DesignWorkspaceHeader, { ...baseProps, isCustomStyle: false }),
    );
    expect(presetHtml).toContain("Palet &amp; Pola");
  });

  it("renders DesignSetupEditorModal in theme mode with palette picker and light/dark toggle while hiding BackgroundPatternPicker in Custom Mode", () => {
    const foundations = DEFAULT_DESIGN_FOUNDATIONS.slice(0, 2);
    const tokens = resolveDesignTokens(foundations[0]!, null, "custom");

    const html = renderToStaticMarkup(
      createElement(DesignSetupEditorModal, {
        mode: "theme",
        platform: "web",
        uiStyle: "custom",
        foundations,
        tokensOverride: null,
        catalogFontsHref: null,
        busy: false,
        overriddenPageCount: 0,
        draftFoundationSlug: foundations[0]!.slug,
        draftUiStyle: "custom",
        draftBackgroundPatternId: "none",
        draftBackgroundPatternTone: "neutral",
        draftPatternCombo: [],
        draftColorMode: "light",
        draftFoundation: foundations[0]!,
        draftPreviewTokens: tokens,
        isDraftCustomStyle: true,
        onChangeDraftFoundationSlug: vi.fn(),
        onSelectDraftStyle: vi.fn(),
        onChangeDraftBackgroundPattern: vi.fn(),
        onChangeDraftBackgroundPatternTone: vi.fn(),
        onChangeDraftPatternCombo: vi.fn(),
        onChangeDraftColorMode: vi.fn(),
        onCancel: vi.fn(),
        onSave: vi.fn(),
      }),
    );

    expect(html).toContain(foundations[0]!.name);
    expect(html).toContain("Terang");
    expect(html).toContain("Gelap");
    expect(html).toContain("Simpan Tema");
    expect(html).not.toContain("Ubah Pola Latar Proyek");
  });

  it("renders active typography summary (Display, Body, Mono) in DesignStyleReferenceModal for Custom Mode", () => {
    const tokens = resolveDesignTokens(
      null,
      {
        typography: {
          display: "Sora",
          body: "Plus Jakarta Sans",
          mono: "Fira Code",
        },
      },
      "custom",
    );

    const html = renderToStaticMarkup(
      createElement(DesignStyleReferenceModal, {
        open: true,
        uiStyle: "custom",
        uiStyleName: "Bebas (Arahan & Referensi)",
        foundationName: "Bebas (Ikuti Referensi)",
        isCustomStyle: true,
        activeProjectFoundation: null,
        activeProjectTokens: tokens,
        activeProjectPatternId: "none",
        platform: "web",
        tokensOverride: null,
        onClose: vi.fn(),
      }),
    );

    expect(html).toContain("Sora");
    expect(html).toContain("Plus Jakarta Sans");
    expect(html).toContain("Fira Code");
  });
});
