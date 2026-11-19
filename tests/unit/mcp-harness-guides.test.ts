import { describe, expect, it } from "vitest";
import {
  buildMcpHarnessSnippets,
  HARNESS_TAB_ORDER,
  normalizeAppOrigin,
} from "@/lib/mcp-harness-guides";

describe("MCP harness snippet builder (VibeKit & DesignKit)", () => {
  it("normalizes trailing slashes from app origins", () => {
    expect(normalizeAppOrigin("http://localhost:3000///")).toBe(
      "http://localhost:3000",
    );
    expect(normalizeAppOrigin(" https://app.vibekit.id/ ")).toBe(
      "https://app.vibekit.id",
    );
  });

  it("builds all 4 harness snippets for vibekit with placeholder and active token", () => {
    const withPlaceholder = buildMcpHarnessSnippets({
      serverName: "vibekit",
      mcpUrl: "http://localhost:3000/api/mcp",
      activeToken: null,
    });

    expect(HARNESS_TAB_ORDER).toEqual(["claude", "codex", "ide", "bridge"]);
    expect(withPlaceholder.claude.code).toBe(
      'claude mcp add --transport http vibekit http://localhost:3000/api/mcp --header "Authorization: Bearer <TOKEN_API_KAMU>"',
    );
    expect(withPlaceholder.codex.code).toContain("[mcp_servers.vibekit]");
    expect(withPlaceholder.codex.code).toContain('url = "http://localhost:3000/api/mcp"');
    expect(withPlaceholder.codex.code).toContain('bearer_token_env_var = "VIBEKIT_TOKEN"');
    expect(withPlaceholder.codex.code).toContain('export VIBEKIT_TOKEN="<TOKEN_API_KAMU>"');

    const withToken = buildMcpHarnessSnippets({
      serverName: "vibekit",
      mcpUrl: "http://localhost:3000/api/mcp/",
      activeToken: "vk_secret_123",
    });

    const ideJson = JSON.parse(withToken.ide.code) as {
      mcpServers: {
        vibekit: { url: string; headers: { Authorization: string } };
      };
    };
    expect(ideJson.mcpServers.vibekit).toEqual({
      url: "http://localhost:3000/api/mcp",
      headers: { Authorization: "Bearer vk_secret_123" },
    });

    const bridgeJson = JSON.parse(withToken.bridge.code) as {
      mcpServers: {
        vibekit: { command: string; args: string[] };
      };
    };
    expect(bridgeJson.mcpServers.vibekit.command).toBe("npx");
    expect(bridgeJson.mcpServers.vibekit.args).toEqual([
      "-y",
      "mcp-remote",
      "http://localhost:3000/api/mcp",
      "--transport",
      "http-only",
      "--header",
      "Authorization: Bearer vk_secret_123",
    ]);
  });

  it("builds all 4 harness snippets for designkit sharing VIBEKIT_TOKEN in Codex CLI", () => {
    const snippets = buildMcpHarnessSnippets({
      serverName: "designkit",
      mcpUrl: "https://demo.vibekit.test/api/designkit/mcp/",
      activeToken: "vk_dual_456",
    });

    expect(snippets.claude.code).toBe(
      'claude mcp add --transport http designkit https://demo.vibekit.test/api/designkit/mcp --header "Authorization: Bearer vk_dual_456"',
    );
    expect(snippets.codex.code).toContain("[mcp_servers.designkit]");
    expect(snippets.codex.code).toContain(
      'url = "https://demo.vibekit.test/api/designkit/mcp"',
    );
    expect(snippets.codex.code).toContain('bearer_token_env_var = "VIBEKIT_TOKEN"');
    expect(snippets.codex.code).toContain('export VIBEKIT_TOKEN="vk_dual_456"');

    const ideJson = JSON.parse(snippets.ide.code) as {
      mcpServers: {
        designkit: { url: string; headers: { Authorization: string } };
      };
    };
    expect(ideJson.mcpServers.designkit).toEqual({
      url: "https://demo.vibekit.test/api/designkit/mcp",
      headers: { Authorization: "Bearer vk_dual_456" },
    });

    const bridgeJson = JSON.parse(snippets.bridge.code) as {
      mcpServers: {
        designkit: { command: string; args: string[] };
      };
    };
    expect(bridgeJson.mcpServers.designkit.args).toEqual([
      "-y",
      "mcp-remote",
      "https://demo.vibekit.test/api/designkit/mcp",
      "--transport",
      "http-only",
      "--header",
      "Authorization: Bearer vk_dual_456",
    ]);
  });
});
