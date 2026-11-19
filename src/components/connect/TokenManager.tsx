"use client";

import { AlertTriangle, Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateId, formatDateTimeId } from "@/lib/format-date";
import { readApiErrorMessage, readJsonSafe } from "@/lib/http-client";
import { removeRevokedToken } from "@/lib/live-sync";
import type { TokenScope } from "@/lib/schemas/token";

export interface TokenListItem {
  id: string;
  name: string;
  prefix: string;
  scopes?: string[];
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

interface TokenManagerProps {
  initialTokens: TokenListItem[];
  defaultScopes?: TokenScope[];
  onTokenCreated: (plaintext: string) => void;
}

export function TokenManager({
  initialTokens,
  defaultScopes = ["vibekit"],
  onTokenCreated,
}: TokenManagerProps) {
  const [tokens, setTokens] = useState<TokenListItem[]>(initialTokens);
  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] =
    useState<TokenScope[]>(defaultScopes);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [updatingScopeId, setUpdatingScopeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onceToken, setOnceToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function toggleNewScope(scope: TokenScope) {
    setSelectedScopes((prev) => {
      if (prev.includes(scope)) {
        return prev.length > 1 ? prev.filter((s) => s !== scope) : prev;
      }
      return [...prev, scope];
    });
  }

  async function handleToggleExistingScope(
    tok: TokenListItem,
    scope: TokenScope,
  ) {
    const current = (tok.scopes ?? ["vibekit"]).filter(
      (s): s is TokenScope => s === "vibekit" || s === "designkit",
    );
    const next = current.includes(scope)
      ? current.filter((s) => s !== scope)
      : [...current, scope];
    if (next.length === 0) return;

    setUpdatingScopeId(tok.id);
    setError(null);
    try {
      const res = await fetch(`/api/app/tokens/${tok.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scopes: next }),
      });
      const json = await readJsonSafe<{
        token?: TokenListItem;
        error?: { message?: string };
      }>(res);
      if (!res.ok || !json?.token) {
        setError(json?.error?.message ?? "Gagal mengubah scope token.");
        return;
      }
      setTokens((prev) =>
        prev.map((item) =>
          item.id === tok.id ? { ...item, scopes: json.token!.scopes } : item,
        ),
      );
    } catch {
      setError("Gagal terhubung ke server saat mengubah scope token.");
    } finally {
      setUpdatingScopeId(null);
    }
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/app/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), scopes: selectedScopes }),
      });
      const json = await readJsonSafe<{
        token?: TokenListItem;
        plaintext?: string;
        error?: { message?: string };
      }>(res);
      if (!res.ok || !json?.token || !json.plaintext) {
        setError(json?.error?.message ?? "Gagal membuat token.");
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
        setError(await readApiErrorMessage(res, "Gagal mencabut token."));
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

      <form onSubmit={handleCreate} className="space-y-2.5">
        <div className="flex flex-col gap-2 sm:flex-row">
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
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <span className="font-medium text-foreground">Scope token:</span>
          {(["vibekit", "designkit"] as const).map((scope) => (
            <label key={scope} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedScopes.includes(scope)}
                onChange={() => toggleNewScope(scope)}
                className="accent-accent"
              />
              <code className="font-mono text-foreground">{scope}</code>
            </label>
          ))}
          <span className="text-[11px]">
            (Satu token bisa dipakai di dua server MCP sekaligus)
          </span>
        </div>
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
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">
                      {tok.name}
                    </span>
                    <code className="font-mono text-muted">{tok.prefix}…</code>
                    <Badge variant="success">Aktif</Badge>
                    {(["vibekit", "designkit"] as const).map((scope) => {
                      const active = (tok.scopes ?? ["vibekit"]).includes(scope);
                      return (
                        <button
                          key={scope}
                          type="button"
                          disabled={updatingScopeId === tok.id}
                          onClick={() => handleToggleExistingScope(tok, scope)}
                          title={`Klik untuk ${active ? "menonaktifkan" : "mengaktifkan"} scope ${scope}`}
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                            active
                              ? "border-accent/50 bg-accent/15 text-accent"
                              : "border-border bg-surface text-muted hover:text-foreground"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {scope}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-muted">
                    Dibuat: {formatDateId(tok.createdAt)} · Terakhir dipakai:{" "}
                    {tok.lastUsedAt
                      ? formatDateTimeId(tok.lastUsedAt)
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

