"use client";

import { Check, Copy, Terminal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type HarnessTab = "claude" | "codex" | "ide" | "bridge";

interface HarnessGuideTabsProps {
  mcpUrl: string;
  activeToken: string | null;
}

export function HarnessGuideTabs({
  mcpUrl,
  activeToken,
}: HarnessGuideTabsProps) {
  const [tab, setTab] = useState<HarnessTab>("claude");
  const [copied, setCopied] = useState(false);

  const tokenDisplay = activeToken ?? "<TOKEN_API_KAMU>";

  const snippets: Record<HarnessTab, { label: string; note: string; code: string }> = {
    claude: {
      label: "Claude Code",
      note: "Jalankan perintah berikut di terminal repo proyek kamu:",
      code: `claude mcp add --transport http vibekit ${mcpUrl} --header "Authorization: Bearer ${tokenDisplay}"`,
    },
    codex: {
      label: "Codex CLI",
      note: "Tambahkan ke ~/.codex/config.toml (sesuaikan dengan versi Codex terpasang):",
      code: `[mcp_servers.vibekit]\nurl = "${mcpUrl}"\nbearer_token_env_var = "VIBEKIT_TOKEN"\n\n# Di shell sebelum menjalankan codex:\nexport VIBEKIT_TOKEN="${tokenDisplay}"`,
    },
    ide: {
      label: "Antigravity / IDE",
      note: "Tambahkan server MCP bertipe Streamable HTTP (stateless POST-only) pada konfigurasi MCP harness kamu:",
      code: `{\n  "mcpServers": {\n    "vibekit": {\n      "url": "${mcpUrl}",\n      "headers": {\n        "Authorization": "Bearer ${tokenDisplay}"\n      }\n    }\n  }\n}`,
    },
    bridge: {
      label: "Jembatan mcp-remote",
      note: "Gunakan ini bila harness belum mendukung Streamable HTTP atau header custom secara langsung:",
      code: `{\n  "mcpServers": {\n    "vibekit": {\n      "command": "npx",\n      "args": [\n        "-y",\n        "mcp-remote",\n        "${mcpUrl}",\n        "--transport",\n        "http-only",\n        "--header",\n        "Authorization: Bearer ${tokenDisplay}"\n      ]\n    }\n  }\n}`,
    },
  };

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippets[tab].code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Terminal className="h-4 w-4 text-accent" />
          Langkah 2 · Hubungkan Agent Harness
        </h2>
        <p className="mt-1 text-xs text-muted">
          Pilih aplikasi AI agent yang kamu gunakan lalu salin konfigurasi MCP di
          bawah ini.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(snippets) as HarnessTab[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              tab === key
                ? "border-accent bg-accent/15 text-accent"
                : "border-border bg-background text-muted hover:text-foreground",
            )}
          >
            {snippets[key].label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-xs text-muted">{snippets[tab].note}</p>
        <div className="relative rounded-[10px] border border-border bg-background p-4">
          <Button
            size="sm"
            variant="secondary"
            onClick={copySnippet}
            className="absolute right-3 top-3 h-7 px-2.5 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin
              </>
            )}
          </Button>
          <pre className="overflow-x-auto pr-20 font-mono text-xs text-foreground leading-relaxed">
            {snippets[tab].code}
          </pre>
        </div>
      </div>
    </Card>
  );
}

