import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const cur = argv[i];
    if (cur?.startsWith("--")) {
      const val = argv[i + 1];
      if (val && !val.startsWith("--")) {
        args[cur.slice(2)] = val;
        i += 1;
      }
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const baseUrl = (args.url ?? "http://localhost:3000").replace(/\/+$/, "");
  const token = args.token ?? process.env.VIBEKIT_SMOKE_TOKEN;
  if (!token) {
    console.error(
      "Usage: pnpm tsx scripts/smoke-design.ts --url http://localhost:3000 --token vk_...",
    );
    process.exit(1);
  }

  const designMcpUrl = `${baseUrl}/api/designkit/mcp`;
  const vibeMcpUrl = `${baseUrl}/api/mcp`;

  // 1. Unauthorized token must return 401
  const unauth = await fetch(designMcpUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "Bearer vk_invalid_smoke_design",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  assert.equal(unauth.status, 401, "Invalid token must return 401");

  // 2. Connect official MCP client to DesignKit
  const dkClient = new Client({ name: "designkit-smoke", version: "1.0.0" });
  await dkClient.connect(
    new StreamableHTTPClientTransport(new URL(designMcpUrl), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  const dkTools = await dkClient.listTools();
  const dkNames = new Set(dkTools.tools.map((t) => t.name));
  for (const name of [
    "get_design_status",
    "get_design_context",
    "save_design_plan",
    "get_next_design_work",
    "save_design_page",
    "get_design_page",
    "list_design_comments",
    "resolve_design_comment",
    "save_design_notes",
  ]) {
    assert.ok(dkNames.has(name), `Missing DesignKit tool ${name}`);
  }
  console.log(`[PASS] DesignKit MCP exposes all ${dkTools.tools.length} tools`);

  // 3. Connect official MCP client to VibeKit and verify new additive tools
  const vkClient = new Client({ name: "vibekit-smoke", version: "1.0.0" });
  await vkClient.connect(
    new StreamableHTTPClientTransport(new URL(vibeMcpUrl), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  const vkTools = await vkClient.listTools();
  const vkNames = new Set(vkTools.tools.map((t) => t.name));
  assert.ok(vkNames.has("get_task_design"), "Missing VibeKit tool get_task_design");
  assert.ok(
    vkNames.has("link_tasks_to_design"),
    "Missing VibeKit tool link_tasks_to_design",
  );
  console.log(`[PASS] VibeKit MCP exposes design sync tools (${vkTools.tools.length} total)`);

  await dkClient.close();
  await vkClient.close();
  console.log("[PASS] DesignKit dual-MCP smoke check succeeded!");
}

main().catch((err) => {
  console.error("[FAIL] smoke-design error:", err);
  process.exit(1);
});

