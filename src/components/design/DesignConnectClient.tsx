"use client";

import { Check, Copy, Plug } from "lucide-react";
import { useState } from "react";
import {
  TokenManager,
  type TokenListItem,
} from "@/components/connect/TokenManager";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const tokenDisplay = freshToken ?? "<TOKEN_ANDA>";
  const designMcpUrl = `${appOrigin}/api/designkit/mcp`;
  const claudeCmd = `claude mcp add --transport http designkit ${designMcpUrl} --header "Authorization: Bearer ${tokenDisplay}"`;
  const remoteCmd = `npx -y mcp-remote ${designMcpUrl} --transport http-only --header "Authorization: Bearer ${tokenDisplay}"`;
  const starterPrompt = projectId
    ? `Lanjutkan desain project VibeKit ${projectId} memakai MCP \`designkit\`: panggil get_design_status dan ikuti LANGKAH_BERIKUTNYA di setiap balasan.`
    : `Lanjutkan desain project VibeKit <project_id> memakai MCP \`designkit\`: panggil get_design_status dan ikuti LANGKAH_BERIKUTNYA di setiap balasan.`;

  async function copyText(value: string, setFlag: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(value);
      setFlag(true);
      setTimeout(() => setFlag(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Koneksi MCP DesignKit
        </h1>
        <p className="mt-1 text-sm text-muted">
          Daftarkan server MCP <code className="font-mono">designkit</code> di
          agent Anda. Satu token bisa memakai scope{" "}
          <code className="font-mono">vibekit</code> +{" "}
          <code className="font-mono">designkit</code> sekaligus.
        </p>
      </div>

      {!hasDesignKitConnected && (
        <Card className="flex items-start gap-3 border-warning/40 bg-warning/10 p-4">
          <Plug className="mt-0.5 h-4 w-4 text-warning shrink-0" />
          <div className="text-xs text-foreground">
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
      />

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-foreground">
          2. Daftarkan Server MCP <code className="font-mono">designkit</code>
        </h2>
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted">Claude Code (HTTP):</p>
          <pre className="overflow-x-auto rounded-[10px] border border-border bg-background p-3 font-mono text-xs text-foreground">
            {claudeCmd}
          </pre>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => copyText(claudeCmd, setCopiedCmd)}
          >
            {copiedCmd ? (
              <Check className="h-3.5 w-3.5 text-success" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedCmd ? "Tersalin" : "Salin perintah Claude Code"}
          </Button>
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-xs font-medium text-muted">
            Fallback Stdio (Cursor / IDE / Codex via mcp-remote):
          </p>
          <pre className="overflow-x-auto rounded-[10px] border border-border bg-background p-3 font-mono text-xs text-foreground">
            {remoteCmd}
          </pre>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-base font-semibold text-foreground">
          3. Prompt Awal Agent DesignKit
        </h2>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-[10px] border border-border bg-background p-3 font-mono text-xs text-foreground">
          {starterPrompt}
        </pre>
        <Button
          variant="primary"
          size="sm"
          onClick={() => copyText(starterPrompt, setCopiedPrompt)}
        >
          {copiedPrompt ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copiedPrompt ? "Prompt tersalin" : "Salin prompt DesignKit"}
        </Button>
      </Card>
    </div>
  );
}

