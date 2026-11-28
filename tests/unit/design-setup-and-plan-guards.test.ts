import { beforeEach, describe, expect, it, vi } from "vitest";
import { designPages, designProjects, projects } from "@/db/schema";

const {
  mockSelect,
  mockDelete,
  mockInsert,
  mockUpdate,
  mockGetPrdCompleteness,
  mockEnsureFoundation,
} = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockDelete: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockGetPrdCompleteness: vi.fn(),
  mockEnsureFoundation: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      delete: mockDelete,
      insert: mockInsert,
      update: mockUpdate,
    }),
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  getPrdCompletenessForProject: mockGetPrdCompleteness,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: vi.fn().mockResolvedValue({
    slug: "netral-bersih",
    name: "Netral Bersih",
    description: "Bersih",
    platform: "both",
    tokens: {
      mode: "light",
      color: {
        bg: "#FFFFFF",
        surface: "#F7F7F8",
        surfaceAlt: "#EEF0F3",
        text: "#111827",
        muted: "#6B7280",
        border: "#E5E7EB",
        primary: "#2563EB",
        primaryContrast: "#FFFFFF",
        accent: "#0EA5E9",
        success: "#15803D",
        warning: "#B45309",
        danger: "#B91C1C",
      },
      font: { display: "Inter", body: "Inter", mono: "JetBrains Mono" },
      radius: { sm: 8, md: 12, lg: 16 },
      space: [4, 8, 12, 16, 24, 32, 48, 64],
      shadow: { s1: "none", s2: "none" },
      text: { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, "2xl": 32, "3xl": 44 },
    },
    rulesMd: "- Bersih",
    sortOrder: 0,
    active: true,
  }),
  ensureFoundationRowInDb: mockEnsureFoundation,
}));

import { saveDesignPlanTx } from "@/db/repositories/design-pages-repo";
import {
  startDesignProjectTx,
  updateDesignSetupTx,
} from "@/db/repositories/design-projects-repo";

const VALID_PAGES = [
  {
    key: "beranda",
    title: "Beranda",
    purpose: "Ringkasan aktivitas utama pengguna.",
    route: "/",
    feature_keys: ["layar-kasir"],
    sections: ["Header", "Ringkasan"],
    states: ["empty" as const],
  },
  {
    key: "kasir",
    title: "Kasir",
    purpose: "Mencatat transaksi penjualan harian.",
    route: "/kasir",
    feature_keys: ["layar-kasir"],
    sections: ["Keranjang"],
    states: ["empty" as const],
  },
  {
    key: "riwayat",
    title: "Riwayat",
    purpose: "Daftar transaksi yang sudah selesai.",
    route: "/riwayat",
    feature_keys: ["layar-kasir"],
    sections: ["Tabel"],
    states: ["empty" as const],
  },
];

describe("DesignKit setup IDOR & plan edit guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDelete.mockImplementation(() => ({
      where: () => Promise.resolve([]),
    }));
  });

  it("returns NOT_FOUND before checking PRD completeness when non-owner calls startDesignProjectTx", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [] };
          }
          return { limit: async () => [] };
        },
      }),
    }));
    mockGetPrdCompleteness.mockResolvedValue({
      done: ["overview"],
      missing: ["requirements"],
    });

    const result = await startDesignProjectTx({
      userId: "attacker-user",
      projectId: "victim-project-id",
      platform: "web",
      foundationSlug: "netral-bersih",
    });

    expect(result).toEqual({
      ok: false,
      code: "NOT_FOUND",
      message: "Project tidak ditemukan.",
    });
    expect(mockGetPrdCompleteness).not.toHaveBeenCalled();
    expect(mockEnsureFoundation).not.toHaveBeenCalled();
  });

  it("rejects source='user' in saveDesignPlanTx with CONFLICT when design status is building", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                { id: "dp-1", projectId: "proj-1", platform: "web", status: "building" },
              ],
            };
          }
          if (table === designPages) {
            return Promise.resolve([{ status: "planned" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const result = await saveDesignPlanTx({
      userId: "user-1",
      projectId: "proj-1",
      pages: VALID_PAGES,
      source: "user",
    });

    expect(result.ok).toBe(false);
    expect(result.code).toBe("CONFLICT");
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("rejects source='user' in saveDesignPlanTx with CONFLICT when any page is already drafted or approved", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                { id: "dp-1", projectId: "proj-1", platform: "web", status: "plan_ready" },
              ],
            };
          }
          if (table === designPages) {
            return Promise.resolve([{ status: "planned" }, { status: "approved" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const result = await saveDesignPlanTx({
      userId: "user-1",
      projectId: "proj-1",
      pages: VALID_PAGES,
      source: "user",
    });

    expect(result.ok).toBe(false);
    expect(result.code).toBe("CONFLICT");
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("rejects colorMode changes in updateDesignSetupTx once any page is drafted, while allowing pattern-only updates", async () => {
    const existingDesign = {
      id: "dp-1",
      projectId: "proj-1",
      platform: "web" as const,
      foundationSlug: null,
      uiStyle: "neo-brutalism" as const,
      tokensOverride: {
        colorMode: "light" as const,
        effectLevel: "balanced" as const,
        backgroundPattern: "none",
      },
      userBrief: null,
      status: "building" as const,
    };

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [existingDesign] };
          }
          if (table === designPages) {
            return Promise.resolve([{ status: "draft" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockUpdate.mockImplementation(() => ({
      set: (values: Record<string, unknown>) => ({
        where: () => ({
          returning: async () => [{ ...existingDesign, ...values }],
        }),
      }),
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1", projectId: "proj-1" }],
      }),
    }));

    const rejected = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "dark",
        effectLevel: "balanced",
        backgroundPattern: "dots",
      },
    });

    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.code).toBe("CONFLICT");
    }

    const allowedPatternOnly = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        effectLevel: "balanced",
        backgroundPattern: "dots",
        backgroundPatternTone: "colored",
        pageBackgroundPatterns: {
          kasir: { pattern: "grid", tone: "neutral" },
        },
      },
    });

    expect(allowedPatternOnly.ok).toBe(true);
    if (allowedPatternOnly.ok) {
      expect(allowedPatternOnly.design.tokensOverride?.backgroundPattern).toBe("dots");
      expect(allowedPatternOnly.design.tokensOverride?.pageBackgroundPatterns?.kasir).toEqual({
        pattern: "grid",
        tone: "neutral",
      });
    }
  });

  it("merges pageBackgroundPatternPatch atomically and preserves existing pageBackgroundPatterns when tokensOverride omits it", async () => {
    const existingDesign = {
      id: "dp-1",
      projectId: "proj-1",
      platform: "web" as const,
      foundationSlug: null,
      uiStyle: "neo-brutalism" as const,
      tokensOverride: {
        colorMode: "light" as const,
        effectLevel: "balanced" as const,
        backgroundPattern: "none",
        pageBackgroundPatterns: {
          beranda: { pattern: "dots", tone: "neutral" as const },
        },
      },
      userBrief: null,
      status: "building" as const,
    };

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [existingDesign] };
          }
          if (table === designPages) {
            return Promise.resolve([
              { key: "beranda", status: "drafted" },
              { key: "kasir", status: "drafted" },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockUpdate.mockImplementation(() => ({
      set: (values: Record<string, unknown>) => ({
        where: () => ({
          returning: async () => [{ ...existingDesign, ...values }],
        }),
      }),
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1", projectId: "proj-1" }],
      }),
    }));

    const patchRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      pageBackgroundPatternPatch: {
        page_key: "kasir",
        entry: { pattern: "grid", tone: "colored" },
      },
    });
    expect(patchRes.ok).toBe(true);
    if (patchRes.ok) {
      expect(patchRes.design.tokensOverride?.pageBackgroundPatterns).toEqual({
        beranda: { pattern: "dots", tone: "neutral" },
        kasir: { pattern: "grid", tone: "colored" },
      });
    }

    const preserveRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        effectLevel: "balanced",
        backgroundPattern: "grid",
        backgroundPatternTone: "colored",
      },
    });
    expect(preserveRes.ok).toBe(true);
    if (preserveRes.ok) {
      expect(preserveRes.design.tokensOverride?.backgroundPattern).toBe("grid");
      expect(preserveRes.design.tokensOverride?.pageBackgroundPatterns).toEqual({
        beranda: { pattern: "dots", tone: "neutral" },
      });
    }

    const unknownPageRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      pageBackgroundPatternPatch: {
        page_key: "tidak-ada",
        entry: { pattern: "dots", tone: "neutral" },
      },
    });
    expect(unknownPageRes.ok).toBe(false);
    if (!unknownPageRes.ok) {
      expect(unknownPageRes.code).toBe("VALIDATION_FAILED");
    }
  });

  it("enforces post-draft lock on customPalette, preserves customPalette on pattern-only updates, validates primary contrast, and clears customPalette when switching to a preset foundation", async () => {
    const baseCustomPalette = {
      name: "Brand Kustom",
      mode: "light" as const,
      bg: "#FFFFFF",
      surface: "#F8FAFC",
      text: "#0F172A",
      primary: "#1D4ED8",
    };
    let currentDesign = {
      id: "dp-1",
      projectId: "proj-1",
      platform: "web" as const,
      foundationSlug: null as string | null,
      uiStyle: "custom" as const,
      tokensOverride: {
        colorMode: "light" as const,
        effectLevel: "balanced" as const,
        backgroundPattern: "none",
        customPalette: baseCustomPalette,
      },
      userBrief: null,
      status: "building" as const,
    };
    let pageStatuses = [{ key: "beranda", status: "drafted" }];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [currentDesign] };
          }
          if (table === designPages) {
            return Promise.resolve(pageStatuses);
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockUpdate.mockImplementation(() => ({
      set: (values: Record<string, unknown>) => ({
        where: () => ({
          returning: async () => [{ ...currentDesign, ...values }],
        }),
      }),
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1", projectId: "proj-1" }],
      }),
    }));

    const lowContrastRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        customPalette: { ...baseCustomPalette, primary: "#808080" },
      },
    });
    expect(lowContrastRes.ok).toBe(false);
    if (!lowContrastRes.ok) {
      expect(lowContrastRes.code).toBe("VALIDATION_FAILED");
    }

    const lockedPaletteRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        customPalette: { ...baseCustomPalette, primary: "#0F766E" },
      },
    });
    expect(lockedPaletteRes.ok).toBe(false);
    if (!lockedPaletteRes.ok) {
      expect(lockedPaletteRes.code).toBe("CONFLICT");
    }

    const patternPreservedRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        effectLevel: "balanced",
        backgroundPattern: "dots",
      },
    });
    expect(patternPreservedRes.ok).toBe(true);
    if (patternPreservedRes.ok) {
      expect(patternPreservedRes.design.tokensOverride?.customPalette).toEqual(
        baseCustomPalette,
      );
    }

    pageStatuses = [{ key: "beranda", status: "planned" }];
    currentDesign = { ...currentDesign, status: "plan_ready" as unknown as "building" };
    const switchedToPreset = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      foundationSlug: "netral-bersih",
    });
    expect(switchedToPreset.ok).toBe(true);
    if (switchedToPreset.ok) {
      expect(switchedToPreset.design.foundationSlug).toBe("netral-bersih");
      expect(
        switchedToPreset.design.tokensOverride?.customPalette,
      ).toBeUndefined();
    }
  });

  it("strips customPalette in startDesignProjectTx when a preset foundationSlug is provided", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [] };
          }
          return { limit: async () => [] };
        },
      }),
    }));
    mockGetPrdCompleteness.mockResolvedValue({
      done: ["overview", "target_users", "features", "user_flows", "data_model", "constraints", "success_metrics"],
      missing: [],
    });

    let insertedValues: Record<string, unknown> | null = null;
    mockInsert.mockImplementation((table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        if (table === designProjects) {
          insertedValues = values;
          return {
            returning: async () => [{ id: "dp-1", ...values }],
          };
        }
        return {
          returning: async () => [{ id: "ev-1", ...values }],
        };
      },
    }));

    const res = await startDesignProjectTx({
      userId: "user-1",
      projectId: "proj-1",
      platform: "web",
      foundationSlug: "netral-bersih",
      tokensOverride: {
        colorMode: "light",
        customPalette: {
          bg: "#FFFFFF",
          surface: "#F8FAFC",
          text: "#0F172A",
          primary: "#1D4ED8",
        },
      },
    });

    expect(res.ok).toBe(true);
    expect(insertedValues).not.toBeNull();
    expect(
      (insertedValues as unknown as { tokensOverride: Record<string, unknown> | null })
        .tokensOverride,
    ).toEqual({ colorMode: "light" });
  });

  it("preserves typography and sharedCss on non-structural pattern updates and locks them once pages are drafted", async () => {
    const typography = { display: "Instrument Serif" as const, body: "Inter" as const };
    const sharedCss = ".vkx-card{padding:16px}";
    let currentDesign = {
      id: "dp-1",
      projectId: "proj-1",
      platform: "web" as const,
      foundationSlug: null as string | null,
      uiStyle: "custom" as const,
      tokensOverride: {
        colorMode: "light" as const,
        effectLevel: "balanced" as const,
        typography,
        sharedCss,
      } as Record<string, unknown>,
      userBrief: "Clean studio",
      status: "building" as const,
      planApprovedAt: new Date(),
    };

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [currentDesign] };
          }
          if (table === designPages) {
            return [{ key: "beranda", status: "drafted" }];
          }
          return { limit: async () => [] };
        },
      }),
    }));
    mockUpdate.mockImplementation(() => ({
      set: (values: Record<string, unknown>) => ({
        where: () => ({
          returning: async () => {
            currentDesign = { ...currentDesign, ...values };
            return [currentDesign];
          },
        }),
      }),
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1", projectId: "proj-1" }],
      }),
    }));

    const lockedTypographyRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        typography: { display: "Sora", body: "Inter" },
      },
    });
    expect(lockedTypographyRes.ok).toBe(false);
    if (!lockedTypographyRes.ok) {
      expect(lockedTypographyRes.code).toBe("CONFLICT");
    }

    const lockedSharedCssRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        sharedCss: ".vkx-card { padding: 24px; }",
      },
    });
    expect(lockedSharedCssRes.ok).toBe(false);
    if (!lockedSharedCssRes.ok) {
      expect(lockedSharedCssRes.code).toBe("CONFLICT");
    }

    const preservedRes = await updateDesignSetupTx({
      userId: "user-1",
      projectId: "proj-1",
      tokensOverride: {
        colorMode: "light",
        effectLevel: "balanced",
        backgroundPattern: "dots",
      },
    });
    expect(preservedRes.ok).toBe(true);
    if (preservedRes.ok) {
      expect(preservedRes.design.tokensOverride?.typography).toEqual(typography);
      expect(preservedRes.design.tokensOverride?.sharedCss).toBe(sharedCss);
    }
  });
});
