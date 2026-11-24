"use client";

import { Check, Copy, Plug, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CloudConnectorCard } from "@/components/connect/CloudConnectorCard";
import { HarnessGuideTabs } from "@/components/connect/HarnessGuideTabs";
import {
  TokenManager,
  type TokenListItem,
} from "@/components/connect/TokenManager";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { normalizeAppOrigin } from "@/lib/mcp-harness-guides";

interface DesignConnectClientProps {
  appOrigin: string;
  projectId?: string;
  hasDesignKitConnected: boolean;
  initialTokens: TokenListItem[];
}

export function DesignConnectClient({
  appOrigin,
  projectId,
  hasDesignKitConnected,
  initialTokens,
}: DesignConnectClientProps) {
  const [freshToken, setFreshToken] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const normalizedOrigin = normalizeAppOrigin(appOrigin);
  const designMcpUrl = `${normalizedOrigin}/api/designkit/mcp`;
  const starterPrompt = projectId
    ? `Lanjutkan desain project VibeKit ${projectId} memakai MCP \`designkit\`: panggil get_design_status dan ikuti LANGKAH_BERIKUTNYA di setiap balasan.`
    : `Lanjutkan desain project VibeKit <project_id> memakai MCP \`designkit\`: panggil get_design_status dan ikuti LANGKAH_BERIKUTNYA di setiap balasan.`;

  async function copyStarterPrompt() {
    try {
      await navigator.clipboard.writeText(starterPrompt);
      setCopiedPrompt(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(
        () => setCopiedPrompt(false),
        1800,
      );
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 sm:gap-6 px-3 py-4 sm:px-4 sm:py-6">
      <div>
        <h1 className="text-lg sm:text-2xl font-bold text-foreground">
          Koneksi MCP DesignKit
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Daftarkan server MCP <code className="font-mono">designkit</code> di
          agent Anda. Satu token bisa memakai scope{" "}
          <code className="font-mono">vibekit</code> +{" "}
          <code className="font-mono">designkit</code> sekaligus.
        </p>
      </div>

      {!hasDesignKitConnected && (
        <Card className="flex items-start gap-2.5 sm:gap-3 border-warning/40 bg-warning/10 p-3 sm:p-4">
          <Plug className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 text-warning shrink-0" aria-hidden="true" />
          <div className="text-[11px] sm:text-xs text-foreground">
            <p className="font-semibold">Belum ada agent terhubung ke DesignKit</p>
            <p className="mt-0.5 text-muted">
              Aktifkan scope <code className="font-mono">designkit</code> pada
              token lama Anda (tanpa perlu ganti nilai token) atau buat token
              baru di bawah, lalu tambahkan server MCP{" "}
              <code className="font-mono">designkit</code>.
            </p>
          </div>
        </Card>
      )}

      <TokenManager
        initialTokens={initialTokens}
        defaultScopes={["vibekit", "designkit"]}
        onTokenCreated={(plaintext) => setFreshToken(plaintext)}
        onTokenSelected={(plaintext) => setFreshToken(plaintext)}
        onTokenRevoked={(revokedPlaintext) => {
          if (!revokedPlaintext || freshToken === revokedPlaintext) {
            setFreshToken(null);
          }
        }}
      />

      <HarnessGuideTabs
        mcpUrl={designMcpUrl}
        activeToken={freshToken}
        serverName="designkit"
        title="Langkah 2 · Daftarkan Server MCP designkit"
        description="Pilih aplikasi AI agent yang kamu gunakan lalu salin konfigurasi MCP designkit di bawah ini. Satu token dual-scope dapat dipakai bersamaan dengan server vibekit."
      />

      <CloudConnectorCard mode="designkit" fallbackOrigin={normalizedOrigin} />

      <Card className="space-y-2.5 sm:space-y-3 p-3.5 sm:p-5">
        <h2 className="flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-semibold text-foreground">
          <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" aria-hidden="true" />
          Langkah 3 · Prompt Awal Agent DesignKit
        </h2>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-[8px] sm:rounded-[10px] border border-border bg-background p-2.5 sm:p-3 font-mono text-[11px] sm:text-xs text-foreground">
          {starterPrompt}
        </pre>
        <Button
          variant="primary"
          size="compact"
          onClick={copyStarterPrompt}
        >
          {copiedPrompt ? (
            <Check className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          {copiedPrompt ? "Prompt tersalin" : "Salin prompt DesignKit"}
        </Button>
      </Card>
    </div>
  );
}

