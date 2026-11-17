"use client";

import { AlertTriangle, Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { removeRevokedToken } from "@/lib/live-sync";

export interface TokenListItem {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

interface TokenManagerProps {
  initialTokens: TokenListItem[];
  onTokenCreated: (plaintext: string) => void;
}

export function TokenManager({
  initialTokens,
  onTokenCreated,
}: TokenManagerProps) {
  const [tokens, setTokens] = useState<TokenListItem[]>(initialTokens);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onceToken, setOnceToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/app/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const json = (await res.json()) as {
        token?: TokenListItem;
        plaintext?: string;
        error?: { message: string };
      };
      if (!res.ok || !json.token || !json.plaintext) {
        setError(json.error?.message ?? "Gagal membuat token.");
        return;
      }

      setTokens((prev) => [json.token!, ...prev]);
      setOnceToken(json.plaintext);
      onTokenCreated(json.plaintext);
      setName("");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string, tokenName: string) {
    const confirmed = window.confirm(
      `Cabut dan hapus token "${tokenName}" secara permanen? Token ini tidak dapat digunakan lagi oleh agent IDE.`,
    );
    if (!confirmed) return;

    setError(null);
    setRevokingId(id);
    try {
      const res = await fetch(`/api/app/tokens/${id}`, { method: "DELETE" });
      if (!res.ok) {
        setError("Gagal mencabut token.");
        return;
      }
      setTokens((prev) => removeRevokedToken(prev, id));
    } catch {
      setError("Gagal terhubung ke server saat mencabut token.");
    } finally {
      setRevokingId(null);
    }
  }

  async function copyOnceToken() {
    if (!onceToken) return;
    try {
      await navigator.clipboard.writeText(onceToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <KeyRound className="h-4 w-4 text-accent" />
            Langkah 1 · Buat Token API
          </h2>
          <p className="mt-1 text-xs text-muted">
            Token digunakan untuk mengautentikasi agent ke endpoint MCP. Jangan
            bagikan token. Jangan commit ke repo.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreate} className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Nama token"
          placeholder="Contoh: Laptop Kerja / Claude Code"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          required
        />
        <Button type="submit" disabled={creating || !name.trim()}>
          <Plus className="h-4 w-4" />
          {creating ? "Membuat..." : "Buat Token"}
        </Button>
      </form>

      {error && <p className="text-xs text-danger">{error}</p>}

      {onceToken && (
        <div
          role="region"
          aria-label="Token baru"
          className="rounded-[12px] border border-warning/50 bg-warning/10 p-4 space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Salin sekarang! Token ini hanya ditampilkan satu kali.
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border bg-background px-3 py-2">
            <code className="font-mono text-xs text-foreground break-all select-all">
              {onceToken}
            </code>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="secondary" onClick={copyOnceToken}>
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
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOnceToken(null)}
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2 pt-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Daftar Token ({tokens.length})
        </h3>
        {tokens.length === 0 ? (
          <p className="text-xs text-muted py-3">Belum ada token API.</p>
        ) : (
          <div className="divide-y divide-border rounded-[10px] border border-border bg-background">
            {tokens.map((tok) => (
              <div
                key={tok.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">
                      {tok.name}
                    </span>
                    <code className="font-mono text-muted">{tok.prefix}…</code>
                    {tok.revokedAt ? (
                      <Badge variant="danger">Dicabut</Badge>
                    ) : (
                      <Badge variant="success">Aktif</Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-muted">
                    Dibuat:{" "}
                    {new Date(tok.createdAt).toLocaleDateString("id-ID")} ·
                    Terakhir dipakai:{" "}
                    {tok.lastUsedAt
                      ? new Date(tok.lastUsedAt).toLocaleString("id-ID")
                      : "Belum pernah"}
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  disabled={revokingId === tok.id}
                  className="text-danger hover:text-danger"
                  onClick={() => handleRevoke(tok.id, tok.name)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {revokingId === tok.id ? "Mencabut..." : "Cabut"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

