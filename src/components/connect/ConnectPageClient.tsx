"use client";

import { Check, Copy, Download, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HarnessGuideTabs } from "./HarnessGuideTabs";
import { TokenManager, type TokenListItem } from "./TokenManager";

interface ConnectProjectOption {
  id: string;
  title: string;
}

interface ConnectPageClientProps {
  mcpUrl: string;
  initialTokens: TokenListItem[];
  projects: ConnectProjectOption[];
  initialProjectId?: string;
}

export function ConnectPageClient({
  mcpUrl,
  initialTokens,
  projects,
  initialProjectId,
}: ConnectPageClientProps) {
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    initialProjectId && projects.some((p) => p.id === initialProjectId)
      ? initialProjectId
      : (projects[0]?.id ?? ""),
  );
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const starterPrompt = selectedProjectId
    ? `Gunakan tool VibeKit. Lanjutkan project ${selectedProjectId}: panggil get_project_status, lalu ikuti LANGKAH_BERIKUTNYA.`
    : `Gunakan tool VibeKit untuk memulai project baru: <tulis idemu di sini>. Panggil start_project lalu ikuti LANGKAH_BERIKUTNYA.`;

  async function copyStarterPrompt() {
    try {
      await navigator.clipboard.writeText(starterPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Hubungkan Agent AI ke VibeKit
        </h1>
        <p className="mt-1 text-sm text-muted">
          Setup cukup sekali per perangkat agar AI agent kamu dapat membaca dan
          mengupdate project secara otomatis.
        </p>
      </div>

      <TokenManager
        initialTokens={initialTokens}
        onTokenCreated={(plaintext) => setActiveToken(plaintext)}
      />

      <HarnessGuideTabs mcpUrl={mcpUrl} activeToken={activeToken} />

      <Card className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-4 w-4 text-accent" />
            Langkah 3 · Prompt Awal & File Aturan Agent
          </h2>
          <p className="mt-1 text-xs text-muted">
            Unduh file aturan ke root repo proyekmu agar agent selalu konsisten
            mengikuti alur VibeKit antar sesi.
          </p>
        </div>

        {projects.length > 0 && (
          <div>
            <label
              htmlFor="connect-project-select"
              className="mb-1.5 block text-xs font-medium text-muted"
            >
              Pilih Project
            </label>
            <select
              id="connect-project-select"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="h-10 w-full max-w-md rounded-[12px] border border-border bg-background px-3 text-sm text-foreground"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="rounded-[10px] border border-border bg-background p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted">
              Prompt awal siap tempel ke chat agent:
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={copyStarterPrompt}
              className="h-7 px-2.5 text-xs"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5 text-success" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Salin Prompt
                </>
              )}
            </Button>
          </div>
          <code className="block font-mono text-xs text-foreground break-words select-all">
            {starterPrompt}
          </code>
        </div>

        {selectedProjectId && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(
              [
                { format: "agents", label: "Unduh AGENTS.md" },
                { format: "claude", label: "Unduh CLAUDE.md" },
                { format: "gemini", label: "Unduh GEMINI.md" },
              ] as const
            ).map((btn) => (
              <a
                key={btn.format}
                href={`/api/app/projects/${selectedProjectId}/agent-rules?format=${btn.format}`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <Download className="h-3.5 w-3.5" />
                {btn.label}
              </a>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

