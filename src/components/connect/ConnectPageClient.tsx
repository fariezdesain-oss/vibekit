"use client";

import { Check, Copy, Download, FolderGit2, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  buildConnectStarterPrompt,
  resolveInitialConnectProjectId,
} from "@/lib/agent-rules";
import { cn } from "@/lib/utils";
import { CloudConnectorCard } from "./CloudConnectorCard";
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
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() =>
    resolveInitialConnectProjectId(projects, initialProjectId),
  );
  const [newIdeaDraft, setNewIdeaDraft] = useState("");
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const isNewProjectMode = selectedProjectId === "";
  const starterPrompt = buildConnectStarterPrompt(
    selectedProjectId,
    newIdeaDraft,
  );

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
        onTokenSelected={(plaintext) => setActiveToken(plaintext)}
      />

      <HarnessGuideTabs mcpUrl={mcpUrl} activeToken={activeToken} />

      <CloudConnectorCard
        mode="vibekit"
        fallbackOrigin={mcpUrl.replace(/\/api\/mcp\/?$/, "")}
      />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Sparkles className="h-4 w-4 text-accent" />
              Langkah 3 · Prompt Awal & File Aturan Agent
            </h2>
            <p className="mt-1 text-xs text-muted">
              Pilih mulai proyek baru terpisah atau lanjutkan riwayat proyek
              yang sudah ada, lalu unduh file aturan ke root repo proyekmu.
            </p>
          </div>
          <span className="font-mono text-[11px] text-muted">
            Riwayat: {projects.length}/10 proyek
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={isNewProjectMode}
              onClick={() => setSelectedProjectId("")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors cursor-pointer",
                isNewProjectMode
                  ? "border-accent bg-accent/15 text-foreground font-medium"
                  : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
              )}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Proyek Baru
            </button>

            {projects.length > 0 && (
              <button
                type="button"
                aria-pressed={!isNewProjectMode}
                onClick={() => {
                  if (isNewProjectMode && projects[0]) {
                    setSelectedProjectId(projects[0].id);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors cursor-pointer",
                  !isNewProjectMode
                    ? "border-accent bg-accent/15 text-foreground font-medium"
                    : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
                )}
              >
                <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
                Lanjutkan Proyek ({projects.length})
              </button>
            )}
          </div>

          {projects.length > 0 && (
            <div>
              <label
                htmlFor="connect-project-select"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                Pilih Target Project
              </label>
              <select
                id="connect-project-select"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="h-10 w-full max-w-md rounded-[12px] border border-border bg-background px-3 text-sm text-foreground"
              >
                <option value="">+ Proyek Baru (Mulai dari Ide)</option>
                <optgroup label="Lanjutkan Riwayat Proyek">
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          )}

          {isNewProjectMode && (
            <div className="space-y-1.5">
              <label
                htmlFor="connect-new-idea"
                className="block text-xs font-medium text-muted"
              >
                Ide proyek baru (opsional, agar langsung masuk ke prompt)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  id="connect-new-idea"
                  placeholder="Contoh: Aplikasi absensi dan penggajian karyawan toko..."
                  value={newIdeaDraft}
                  onChange={(e) => setNewIdeaDraft(e.target.value)}
                  className="max-w-md text-xs"
                />
                <Link
                  href="/app"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Atau buat dari Beranda Ide →
                </Link>
              </div>
            </div>
          )}
        </div>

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
              href={
                selectedProjectId
                  ? `/api/app/projects/${selectedProjectId}/agent-rules?format=${btn.format}`
                  : `/api/app/agent-rules?format=${btn.format}`
              }
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <Download className="h-3.5 w-3.5" />
              {btn.label}
            </a>
          ))}
        </div>
      </Card>
    </div>
  );
}
