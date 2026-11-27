"use client";

import { Check, Copy, Download, FolderGit2, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const isNewProjectMode = selectedProjectId === "";
  const starterPrompt = buildConnectStarterPrompt(
    selectedProjectId,
    newIdeaDraft,
  );

  async function copyStarterPrompt() {
    try {
      await navigator.clipboard.writeText(starterPrompt);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopiedPrompt(true);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedPrompt(false);
      }, 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-3 py-4 sm:px-4 sm:py-8 space-y-3.5 sm:space-y-6">
      <div>
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight">
          Hubungkan Agent AI ke VibeKit
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Setup cukup sekali per perangkat agar AI agent kamu dapat membaca dan
          mengupdate project secara otomatis.
        </p>
      </div>

      <TokenManager
        initialTokens={initialTokens}
        onTokenCreated={(plaintext) => setActiveToken(plaintext)}
        onTokenSelected={(plaintext) => setActiveToken(plaintext)}
        onTokenRevoked={(revokedPlaintext) => {
          if (!revokedPlaintext || activeToken === revokedPlaintext) {
            setActiveToken(null);
          }
        }}
      />

      <HarnessGuideTabs mcpUrl={mcpUrl} activeToken={activeToken} />

      <CloudConnectorCard
        mode="vibekit"
        fallbackOrigin={mcpUrl.replace(/\/api\/mcp\/?$/, "")}
      />

      <Card className="space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-semibold">
              <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" />
              Langkah 3 · Prompt Awal & File Aturan Agent
            </h2>
            <p className="mt-1 text-[11px] sm:text-xs text-muted">
              Pilih mulai proyek baru terpisah atau lanjutkan riwayat proyek
              yang sudah ada, lalu unduh file aturan ke root repo proyekmu.
            </p>
          </div>
          <span className="font-mono text-[10.5px] sm:text-[11px] text-muted">
            Riwayat: {projects.length}/10 proyek
          </span>
        </div>

        <div className="space-y-2.5 sm:space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              aria-pressed={isNewProjectMode}
              onClick={() => setSelectedProjectId("")}
              className={cn(
                "inline-flex items-center gap-1 sm:gap-1.5 rounded-full border px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs transition-colors cursor-pointer",
                isNewProjectMode
                  ? "border-accent bg-accent/15 text-foreground font-medium"
                  : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
              )}
            >
              <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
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
                  "inline-flex items-center gap-1 sm:gap-1.5 rounded-full border px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs transition-colors cursor-pointer",
                  !isNewProjectMode
                    ? "border-accent bg-accent/15 text-foreground font-medium"
                    : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
                )}
              >
                <FolderGit2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                Lanjutkan Proyek ({projects.length})
              </button>
            )}
          </div>

          {projects.length > 0 && (
            <div>
              <label
                htmlFor="connect-project-select"
                className="mb-1 sm:mb-1.5 block text-[11px] sm:text-xs font-medium text-muted"
              >
                Pilih Target Project
              </label>
              <select
                id="connect-project-select"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="h-9 sm:h-10 w-full max-w-md rounded-[10px] sm:rounded-[12px] border border-border bg-background px-2.5 sm:px-3 text-xs sm:text-sm text-foreground"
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
            <div className="space-y-1 sm:space-y-1.5">
              <label
                htmlFor="connect-new-idea"
                className="block text-[11px] sm:text-xs font-medium text-muted"
              >
                Ide proyek baru (opsional, agar langsung masuk ke prompt)
              </label>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <Input
                  id="connect-new-idea"
                  placeholder="Contoh: Aplikasi absensi dan penggajian karyawan toko..."
                  value={newIdeaDraft}
                  onChange={(e) => setNewIdeaDraft(e.target.value)}
                  className="max-w-md text-xs"
                />
                <Link
                  href="/app"
                  className="text-[11px] sm:text-xs font-medium text-accent hover:underline"
                >
                  Atau buat dari Beranda Ide →
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-[8px] sm:rounded-[10px] border border-border bg-background p-2.5 sm:p-3.5 space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-muted">
              Prompt awal siap tempel ke chat agent:
            </span>
            <Button
              size="compact"
              variant="secondary"
              onClick={copyStarterPrompt}
              className="h-7 px-2 text-[11px] sm:text-xs"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3 w-3 text-success" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Salin Prompt
                </>
              )}
            </Button>
          </div>
          <code className="block font-mono text-[11px] sm:text-xs text-foreground break-words select-all">
            {starterPrompt}
          </code>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
          {(
            [
              { format: "agents", label: "Unduh AGENTS.md" },
              { format: "claude", label: "Unduh CLAUDE.md" },
              { format: "gemini", label: "Unduh GEMINI.md" },
            ] as const
          ).map((btn) => (
            <a
              key={btn.format}
              download
              href={
                selectedProjectId
                  ? `/api/app/projects/${selectedProjectId}/agent-rules?format=${btn.format}`
                  : `/api/app/agent-rules?format=${btn.format}`
              }
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <Download className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {btn.label}
            </a>
          ))}
        </div>
      </Card>
    </div>
  );
}
