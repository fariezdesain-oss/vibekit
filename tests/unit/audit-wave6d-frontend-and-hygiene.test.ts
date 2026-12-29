import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectProjectAuthPolicy } from "@/core/auth-policy";
import {
  EMPTY_NAV_MEMORY,
  resolveMobileNavTargets,
} from "@/lib/mobile-nav-memory";
import { pingTool } from "@/mcp/tools/ping";

describe("Wave 6D & 6E — Frontend UX, SW offline safety, and domain hygiene", () => {
  it("routes MobileBottomNav slot 1 on /app without active project to /designkit instead of self-linking /app", () => {
    const targets = resolveMobileNavTargets({
      pathname: "/app",
      memory: EMPTY_NAV_MEMORY,
    });
    expect(targets.switcherHref).toBe("/designkit");
  });

  it("detects explicit auth provider override even when idea omits generic login/auth keywords", () => {
    const policy = detectProjectAuthPolicy({
      idea: "Aplikasi catatan pribadi pakai Clerk untuk manajemen pengguna.",
    });
    expect(policy.requiresAuth).toBe(true);
    expect(policy.enforced).toBe(false);
    expect(policy.provider).toBe("explicit_override");
    expect(policy.explicitProviderName).toBe("Clerk");
  });

  it("guards public/sw.js stale-while-revalidate against resolving undefined offline and uses event.waitUntil", () => {
    const swPath = path.resolve(process.cwd(), "public", "sw.js");
    const content = fs.readFileSync(swPath, "utf8");
    expect(content).not.toMatch(/\.catch\(\(\) => cached\s*\)/);
    expect(content).toContain("cached || Response.error()");
    expect(content).toContain("event.waitUntil(");
  });

  it("reports ctx.serverName in pingTool (vibekit-all on combined MCP, fallback vibekit)", async () => {
    const baseCtx = {
      auth: {
        userId: "user-1",
        tokenId: "tok-1",
        scopedProjectId: null,
        scopes: ["vibekit" as const],
      },
      appBaseUrl: "http://localhost:3000",
      deps: {} as never,
    };

    const combinedRes = await pingTool.execute({}, {
      ...baseCtx,
      serverName: "vibekit-all",
    });
    const combinedText =
      combinedRes.content[0]?.type === "text" ? combinedRes.content[0].text : "";
    expect(combinedText).toContain('"server":"vibekit-all"');

    const defaultRes = await pingTool.execute({}, baseCtx);
    const defaultText =
      defaultRes.content[0]?.type === "text" ? defaultRes.content[0].text : "";
    expect(defaultText).toContain('"server":"vibekit"');
  });
});
