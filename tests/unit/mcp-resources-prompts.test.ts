import { describe, expect, it } from "vitest";
import { getVibeKitPrompt, listVibeKitPrompts } from "@/mcp/prompts";
import { listVibeKitResourceTemplates } from "@/mcp/resources";

describe("MCP resources and prompts", () => {
  it("exposes the 3 read-only project resource templates", () => {
    const templates = listVibeKitResourceTemplates();
    const uris = templates.map((t) => t.uriTemplate);
    expect(uris).toContain("vibekit://project/{project_id}/prd");
    expect(uris).toContain("vibekit://project/{project_id}/structure");
    expect(uris).toContain("vibekit://project/{project_id}/tasks");
  });

  it("exposes mulai-project prompt and renders exact user message", () => {
    const prompts = listVibeKitPrompts();
    expect(prompts.map((p) => p.name)).toContain("mulai-project");

    const prompt = getVibeKitPrompt("mulai-project", {
      idea: "Aplikasi catatan harian",
    });
    expect(prompt.messages[0]?.content.text).toContain(
      "Aplikasi catatan harian",
    );
    expect(prompt.messages[0]?.content.text).toContain("LANGKAH_BERIKUTNYA");
  });
});

