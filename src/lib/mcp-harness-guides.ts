export type HarnessTab = "claude" | "codex" | "ide" | "bridge";

export type McpServerName = "vibekit" | "designkit";

export const HARNESS_TAB_ORDER: readonly HarnessTab[] = [
  "claude",
  "codex",
  "ide",
  "bridge",
] as const;

export interface HarnessSnippetItem {
  label: string;
  note: string;
  code: string;
}

export interface ResolveConnectOriginInput {
  envAppUrl?: string | null;
  envAuthUrl?: string | null;
  requestHost?: string | null;
  requestProto?: string | null;
}

/**
 * Normalizes an app origin or endpoint URL by trimming whitespace and stripping trailing slashes.
 */
export function normalizeAppOrigin(urlOrOrigin: string): string {
  return urlOrOrigin.trim().replace(/\/+$/, "");
}

/**
 * Resolves the canonical public origin for `/app/connect` and `/designkit/connect`
 * from configured env URLs or incoming request proxy headers.
 */
export function resolveConnectAppOrigin(
  input: ResolveConnectOriginInput,
): string {
  const configured =
    input.envAppUrl?.trim() || input.envAuthUrl?.trim() || "";
  if (configured) {
    return normalizeAppOrigin(configured);
  }
  const host = input.requestHost?.trim() || "localhost:3000";
  const proto = input.requestProto?.split(",")[0]?.trim() || "http";
  return normalizeAppOrigin(`${proto}://${host}`);
}

/**
 * Builds complete 4-harness MCP registration snippets for either `vibekit` or `designkit`.
 */
export function buildMcpHarnessSnippets(params: {
  serverName: McpServerName;
  mcpUrl: string;
  activeToken: string | null;
}): Record<HarnessTab, HarnessSnippetItem> {
  const { serverName } = params;
  const cleanUrl = normalizeAppOrigin(params.mcpUrl);
  const tokenDisplay = params.activeToken?.trim() || "<TOKEN_API_KAMU>";
  const isDesignKit = serverName === "designkit";

  const ideConfig = {
    mcpServers: {
      [serverName]: {
        url: cleanUrl,
        headers: {
          Authorization: `Bearer ${tokenDisplay}`,
        },
      },
    },
  };

  const bridgeConfig = {
    mcpServers: {
      [serverName]: {
        command: "npx",
        args: [
          "-y",
          "mcp-remote",
          cleanUrl,
          "--transport",
          "http-only",
          "--header",
          `Authorization: Bearer ${tokenDisplay}`,
        ],
      },
    },
  };

  return {
    claude: {
      label: "Claude Code",
      note: "Jalankan perintah berikut di terminal repo proyek kamu:",
      code: `claude mcp add --transport http ${serverName} ${cleanUrl} --header "Authorization: Bearer ${tokenDisplay}"`,
    },
    codex: {
      label: "Codex CLI",
      note: isDesignKit
        ? "Tambahkan ke ~/.codex/config.toml (memakai VIBEKIT_TOKEN yang sama bila token dual-scope):"
        : "Tambahkan ke ~/.codex/config.toml (sesuaikan dengan versi Codex terpasang):",
      code: [
        `[mcp_servers.${serverName}]`,
        `url = "${cleanUrl}"`,
        'bearer_token_env_var = "VIBEKIT_TOKEN"',
        "",
        isDesignKit
          ? "# Di shell sebelum menjalankan codex (pakai token dual-scope yang sama dengan vibekit):"
          : "# Di shell sebelum menjalankan codex:",
        `export VIBEKIT_TOKEN="${tokenDisplay}"`,
      ].join("\n"),
    },
    ide: {
      label: "Antigravity / IDE",
      note: isDesignKit
        ? 'Tambahkan entri "designkit" ini berdampingan dengan "vibekit" di dalam objek "mcpServers":'
        : "Tambahkan server MCP bertipe Streamable HTTP (stateless POST-only) pada konfigurasi MCP harness kamu:",
      code: JSON.stringify(ideConfig, null, 2),
    },
    bridge: {
      label: "Jembatan mcp-remote",
      note: isDesignKit
        ? 'Gunakan ini bila harness belum mendukung Streamable HTTP langsung (gabungkan "designkit" di "mcpServers"):'
        : "Gunakan ini bila harness belum mendukung Streamable HTTP atau header custom secara langsung:",
      code: JSON.stringify(bridgeConfig, null, 2),
    },
  };
}
