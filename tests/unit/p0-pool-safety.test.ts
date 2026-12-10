import { beforeEach, describe, expect, it, vi } from "vitest";
import { designFoundations, designPages, designProjects, oauthClients, projects } from "@/db/schema";
import { PRD_SECTION_ORDER } from "@/lib/schemas/prd";

const txTracker = vi.hoisted(() => ({
  inTx: false,
  getDbCalledInTx: false,
  fetchCalledInTx: false,
  txMarker: { __isTx: true },
}));

const { mockGetDb, mockTxExecute, mockTxSelect, mockTxUpdate, mockTxInsert } = vi.hoisted(() => ({
  mockGetDb: vi.fn(),
  mockTxExecute: vi.fn(),
  mockTxSelect: vi.fn(),
  mockTxUpdate: vi.fn(),
  mockTxInsert: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: mockGetDb,
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
    txTracker.inTx = true;
    try {
      return await fn({
        __isTx: true,
        execute: mockTxExecute,
        select: mockTxSelect,
        update: mockTxUpdate,
        insert: mockTxInsert,
      });
    } finally {
      txTracker.inTx = false;
    }
  },
}));

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]),
}));

import { startDesignProjectTx } from "@/db/repositories/design-projects-repo";
import { refreshOAuthTokenTx } from "@/db/repositories/oauth-repo";
import { claimNextTaskTx } from "@/db/repositories/tasks-repo";

describe("P0-1: no inner getDb() or outbound HTTP inside withTransaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txTracker.inTx = false;
    txTracker.getDbCalledInTx = false;
    txTracker.fetchCalledInTx = false;
  });

  it("claimNextTaskTx queries designFoundations via tx/db cleanly without calling getDb() inside withTransaction", async () => {
    mockGetDb.mockImplementation(() => {
      if (txTracker.inTx) {
        txTracker.getDbCalledInTx = true;
        throw new Error("getDb() must not be called inside withTransaction");
      }
      return {
        select: mockTxSelect,
      };
    });

    mockTxSelect.mockImplementation(() => ({
      from: (table: unknown) => {
        if (table === projects) {
          return {
            where: () => ({
              limit: async () => [
                {
                  id: "proj-1",
                  userId: "u-1",
                  title: "Kasir",
                  stage: "tasks",
                  executionApprovedAt: new Date(),
                },
              ],
            }),
          };
        }
        if (table === designProjects) {
          return {
            where: () => ({
              limit: async () => [
                {
                  id: "dp-1",
                  projectId: "proj-1",
                  platform: "web",
                  foundationSlug: "netral-bersih",
                  uiStyle: "neo-brutalism",
                  tokensOverride: null,
                  designNotes: null,
                },
              ],
            }),
          };
        }
        if (table === designPages) {
          return {
            where: () => ({
              orderBy: async () => [
                {
                  id: "p-1",
                  key: "kasir",
                  title: "Kasir",
                  route: "/kasir",
                  sections: ["Header"],
                  states: ["empty"],
                  status: "approved",
                  version: 1,
                  html: "<main>ok</main>",
                  position: 0,
                },
              ],
            }),
          };
        }
        if (table === designFoundations) {
          return {
            where: () => ({
              orderBy: async () => [],
            }),
          };
        }
        return {
          where: async () => [],
        };
      },
    }));

    mockTxExecute.mockImplementation(async () => ({
      rows: [
        {
          id: "t-1",
          project_id: "proj-1",
          key: "T-001",
          title: "Buat halaman kasir",
          description: "Detail",
          feature_key: "kasir",
          sub_feature_key: null,
          phase: 1,
          priority: "high",
          status: "todo",
          depends_on: [],
          acceptance_criteria: ["Done"],
          claimed_at: null,
          attempts: 0,
          retryable: true,
          design_page_key: "kasir",
          design_version: 1,
          design_stale: false,
        },
      ],
    }));

    mockTxUpdate.mockImplementation(() => ({
      set: () => ({
        where: () => ({
          returning: async () => [{ id: "t-1", key: "T-001", status: "in_progress" }],
        }),
      }),
    }));

    mockTxInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));

    const res = await claimNextTaskTx("u-1", "proj-1");
    expect(res.ok).toBe(true);
    expect(txTracker.getDbCalledInTx).toBe(false);
    if (res.ok && res.context) {
      expect(res.context.design).not.toBeNull();
    }
  });

  it("startDesignProjectTx passes tx to PRD completeness and foundation ensure without calling getDb() inside tx", async () => {
    mockGetDb.mockImplementation(() => {
      if (txTracker.inTx) {
        txTracker.getDbCalledInTx = true;
        throw new Error("getDb() called inside startDesignProjectTx transaction");
      }
      return {
        select: () => ({
          from: () => ({
            where: () => ({
              orderBy: async () => [],
            }),
          }),
        }),
      };
    });

    mockTxSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1", userId: "u-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [] };
          }
          // prdSections completeness check
          return Promise.resolve(
            PRD_SECTION_ORDER.map((section) => ({ section })),
          );
        },
      }),
    }));

    mockTxInsert.mockImplementation((table: unknown) => ({
      values: () => {
        if (table === designFoundations) {
          return { onConflictDoNothing: async () => [] };
        }
        return {
          returning: async () => [{ id: "dp-1", projectId: "proj-1", status: "planning" }],
        };
      },
    }));

    const res = await startDesignProjectTx({
      userId: "u-1",
      projectId: "proj-1",
      platform: "web",
      foundationSlug: "netral-bersih",
    });

    expect(res.ok).toBe(true);
    expect(txTracker.getDbCalledInTx).toBe(false);
  });

  it("refreshOAuthTokenTx does not perform outbound CIMD fetch inside withTransaction", async () => {
    const mockFetch = vi.fn(async () => {
      if (txTracker.inTx) {
        txTracker.fetchCalledInTx = true;
      }
      return new Response(
        JSON.stringify({
          client_id: "https://client.example/meta.json",
          client_name: "Test Client",
          redirect_uris: ["https://client.example/cb"],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    try {
      mockGetDb.mockImplementation(() => ({
        execute: async () => ({
          rows: [{ client_id: "https://client.example/meta.json" }],
        }),
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-1",
                        clientId: "https://client.example/meta.json",
                        registrationType: "cimd",
                        clientName: "Test Client",
                        clientSecretHash: null,
                        redirectUris: ["https://client.example/cb"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "none",
                        metadataFetchedAt: new Date(0), // expired cache -> forces fetch
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
        insert: () => ({
          values: () => ({
            onConflictDoUpdate: () => ({
              returning: async () => [
                {
                  id: "c-1",
                  clientId: "https://client.example/meta.json",
                  registrationType: "cimd",
                  clientName: "Test Client",
                  clientSecretHash: null,
                  redirectUris: ["https://client.example/cb"],
                  grantTypes: ["authorization_code", "refresh_token"],
                  tokenEndpointAuthMethod: "none",
                  metadataFetchedAt: new Date(),
                  createdAt: new Date(),
                },
              ],
            }),
          }),
        }),
      }));

      mockTxExecute.mockImplementation(async () => ({
        rows: [
          {
            id: "tok-1",
            client_id: "https://client.example/meta.json",
            client_name: "Test Client",
            user_id: "u-1",
            scopes: ["vibekit"],
            resource: "https://vibekit.app/api/oauth/mcp",
            refresh_expires_at: new Date(Date.now() + 60_000),
            revoked_at: null,
          },
        ],
      }));
      mockTxSelect.mockImplementation(() => ({
        from: () => ({
          where: () => ({
            limit: async () => [
              {
                id: "c-1",
                clientId: "https://client.example/meta.json",
                registrationType: "cimd",
                clientName: "Test Client",
                clientSecretHash: null,
                redirectUris: ["https://client.example/cb"],
                grantTypes: ["authorization_code", "refresh_token"],
                tokenEndpointAuthMethod: "none",
                metadataFetchedAt: new Date(),
                createdAt: new Date(),
              },
            ],
          }),
        }),
      }));
      mockTxUpdate.mockImplementation(() => ({
        set: () => ({
          where: async () => [],
        }),
      }));
      mockTxInsert.mockImplementation(() => ({
        values: async () => [],
      }));

      await refreshOAuthTokenTx({
        refreshToken: "vkr_dummy_token",
        clientResolveOptions: {
          dnsLookup: async () => [{ address: "93.184.216.34", family: 4 }],
          fetcher: mockFetch,
        },
      });
      expect(txTracker.fetchCalledInTx).toBe(false);
    } finally {
      vi.clearAllMocks();
    }
  });
});
