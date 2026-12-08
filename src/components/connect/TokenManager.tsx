"use client";

import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateId, formatDateTimeId } from "@/lib/format-date";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import { removeRevokedToken } from "@/lib/live-sync";
import type { TokenScope } from "@/lib/schemas/token";
import {
  applyRotatedToken,
  getUnrevealableHintText,
  markTokenUnrevealable,
  resolveUnrevealableReason,
  type TokenUnrevealableReason,
} from "@/lib/token-manager-state";

export interface TokenListItem {
  id: string;
  name: string;
  prefix: string;
  scopes?: string[];
  canReveal?: boolean;
  unrevealableReason?: TokenUnrevealableReason;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

interface TokenManagerProps {
  initialTokens: TokenListItem[];
  defaultScopes?: TokenScope[];
  onTokenCreated: (plaintext: string) => void;
  onTokenSelected?: (plaintext: string) => void;
  onTokenRevoked?: (revokedPlaintext?: string) => void;
}

export function TokenManager({
  initialTokens,
  defaultScopes = ["vibekit"],
  onTokenCreated,
  onTokenSelected,
  onTokenRevoked,
}: TokenManagerProps) {
  const [tokens, setTokens] = useState<TokenListItem[]>(initialTokens);
  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] =
    useState<TokenScope[]>(defaultScopes);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [updatingScopeId, setUpdatingScopeId] = useState<string | null>(null);
  const [loadingTokenId, setLoadingTokenId] = useState<string | null>(null);
  const [revealedMap, setRevealedMap] = useState<Record<string, string>>({});
  const [visibleTokenIds, setVisibleTokenIds] = useState<
    Record<string, boolean>
  >({});
  const [copiedRowId, setCopiedRowId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bannerToken, setBannerToken] = useState<string | null>(null);
  const [copiedBanner, setCopiedBanner] = useState(false);
  const copyRowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyRowTimerRef.current) clearTimeout(copyRowTimerRef.current);
      if (copyBannerTimerRef.current) clearTimeout(copyBannerTimerRef.current);
    };
  }, []);

  function toggleNewScope(scope: TokenScope) {
    setSelectedScopes((prev) => {
      if (prev.includes(scope)) {
        return prev.length > 1 ? prev.filter((s) => s !== scope) : prev;
      }
      return [...prev, scope];
    });
  }

  async function copyToClipboard(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      setError(
        "Clipboard diblokir browser. Buka token dengan tombol Lihat lalu salin manual.",
      );
      return false;
    }
  }

  async function fetchTokenPlaintext(tokenId: string): Promise<string | null> {
    const cached = revealedMap[tokenId];
    if (cached) {
      onTokenSelected?.(cached);
      return cached;
    }

    setLoadingTokenId(tokenId);
    setError(null);
    try {
      const res = await fetchAppApi(
        `/api/app/tokens/${tokenId}/reveal`,
        {
          method: "POST",
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      const json = await readJsonSafe<{
        plaintext?: string;
        error?: { code?: string; message?: string };
      }>(res);
      if (!res.ok || !json?.plaintext) {
        const unrevealableReason = resolveUnrevealableReason(
          res.status,
          json?.error?.code,
        );
        if (unrevealableReason) {
          setTokens((prev) =>
            markTokenUnrevealable(prev, tokenId, unrevealableReason),
          );
        }
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : (json?.error?.message ?? "Gagal membuka nilai token."),
        );
        return null;
      }
      const plaintext = json.plaintext;
      setRevealedMap((prev) => ({ ...prev, [tokenId]: plaintext }));
      onTokenSelected?.(plaintext);
      return plaintext;
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat mengambil token."
          : "Gagal terhubung ke server saat mengambil token.",
      );
      return null;
    } finally {
      setLoadingTokenId(null);
    }
  }

  async function handleToggleReveal(tok: TokenListItem) {
    const isCurrentlyVisible = Boolean(visibleTokenIds[tok.id]);
    if (isCurrentlyVisible) {
      setVisibleTokenIds((prev) => ({ ...prev, [tok.id]: false }));
      return;
    }

    const plaintext = await fetchTokenPlaintext(tok.id);
    if (!plaintext) return;
    setVisibleTokenIds((prev) => ({ ...prev, [tok.id]: true }));
  }

  async function handleCopyRowToken(tok: TokenListItem) {
    const plaintext = await fetchTokenPlaintext(tok.id);
    if (!plaintext) return;

    const ok = await copyToClipboard(plaintext);
    if (!ok) return;

    if (copyRowTimerRef.current) clearTimeout(copyRowTimerRef.current);
    setCopiedRowId(tok.id);
    copyRowTimerRef.current = setTimeout(() => {
      copyRowTimerRef.current = null;
      setCopiedRowId((prev) => (prev === tok.id ? null : prev));
    }, 2000);
  }

  async function handleRotateToken(tok: TokenListItem) {
    const confirmed = window.confirm(
      `Buat ulang nilai token "${tok.name}"? Nilai token lama tidak lagi berlaku sehingga konfigurasi agent perlu diperbarui. Token baru nanti bisa dilihat dan disalin ulang kapan saja.`,
    );
    if (!confirmed) return;

    setLoadingTokenId(tok.id);
    setError(null);
    try {
      const res = await fetchAppApi(
        `/api/app/tokens/${tok.id}/rotate`,
        {
          method: "POST",
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      const json = await readJsonSafe<{
        token?: TokenListItem;
        plaintext?: string;
        error?: { message?: string };
      }>(res);
      if (!res.ok || !json?.token || !json.plaintext) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : (json?.error?.message ?? "Gagal membuat ulang nilai token."),
        );
        return;
      }

      const plaintext = json.plaintext;
      const updatedToken = json.token;
      setTokens((prev) => applyRotatedToken(prev, tok.id, updatedToken));
      setRevealedMap((prev) => ({ ...prev, [tok.id]: plaintext }));
      setVisibleTokenIds((prev) => ({ ...prev, [tok.id]: true }));
      setBannerToken(plaintext);
      onTokenCreated(plaintext);
      onTokenSelected?.(plaintext);
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat membuat ulang token."
          : "Gagal terhubung ke server saat membuat ulang token.",
      );
    } finally {
      setLoadingTokenId(null);
    }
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
      const res = await fetchAppApi(
        `/api/app/tokens/${tok.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scopes: next }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      const json = await readJsonSafe<{
        token?: TokenListItem;
        error?: { message?: string };
      }>(res);
      if (!res.ok || !json?.token) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : (json?.error?.message ?? "Gagal mengubah scope token."),
        );
        return;
      }
      setTokens((prev) =>
        prev.map((item) =>
          item.id === tok.id ? { ...item, scopes: json.token!.scopes } : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat mengubah scope token."
          : "Gagal terhubung ke server saat mengubah scope token.",
      );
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
      const res = await fetchAppApi(
        "/api/app/tokens",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name.trim(), scopes: selectedScopes }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      const json = await readJsonSafe<{
        token?: TokenListItem;
        plaintext?: string;
        error?: { message?: string };
      }>(res);
      if (!res.ok || !json?.token || !json.plaintext) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : (json?.error?.message ?? "Gagal membuat token."),
        );
        return;
      }

      const createdToken: TokenListItem = {
        ...json.token,
        canReveal: json.token.canReveal ?? true,
      };
      const plaintext = json.plaintext;
      setTokens((prev) => [createdToken, ...prev]);
      setRevealedMap((prev) => ({ ...prev, [createdToken.id]: plaintext }));
      setBannerToken(plaintext);
      onTokenCreated(plaintext);
      onTokenSelected?.(plaintext);
      setName("");
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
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
      const res = await fetchAppApi(
        `/api/app/tokens/${id}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal mencabut token."),
        );
        return;
      }
      const revokedPlaintext = revealedMap[id];
      setTokens((prev) => removeRevokedToken(prev, id));
      if (revokedPlaintext && bannerToken === revokedPlaintext) {
        setBannerToken(null);
      }
      onTokenRevoked?.(revokedPlaintext);
      setRevealedMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setVisibleTokenIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } catch {
      setError("Gagal terhubung ke server saat mencabut token.");
    } finally {
      setRevokingId(null);
    }
  }

  async function copyBannerToken() {
    if (!bannerToken) return;
    const ok = await copyToClipboard(bannerToken);
    if (!ok) return;
    if (copyBannerTimerRef.current) clearTimeout(copyBannerTimerRef.current);
    setCopiedBanner(true);
    copyBannerTimerRef.current = setTimeout(() => {
      copyBannerTimerRef.current = null;
      setCopiedBanner(false);
    }, 2000);
  }

  return (
    <Card className="space-y-3 sm:space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-semibold">
            <KeyRound className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" aria-hidden="true" />
            Langkah 1 · Buat Token API
          </h2>
          <p className="mt-1 text-[11px] sm:text-xs text-muted">
            Token digunakan untuk mengautentikasi agent ke endpoint MCP. Jangan
            bagikan token. Jangan commit ke repo.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreate} className="space-y-2 sm:space-y-2.5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="Nama token"
            placeholder="Contoh: Laptop Kerja / Claude Code"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
          <Button
            type="submit"
            disabled={creating || !name.trim()}
            className="shrink-0"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            {creating ? "Membuat..." : "Buat Token"}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 text-[11px] sm:text-xs text-muted">
          <span className="font-medium text-foreground">Scope token:</span>
          {(["vibekit", "designkit"] as const).map((scope) => (
            <label
              key={scope}
              className="inline-flex min-h-[28px] sm:min-h-0 items-center gap-1.5 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedScopes.includes(scope)}
                onChange={() => toggleNewScope(scope)}
                className="accent-accent"
              />
              <code className="font-mono text-foreground">{scope}</code>
            </label>
          ))}
          <span className="text-[10.5px] sm:text-[11px]">
            (Satu token bisa dipakai di dua server MCP sekaligus)
          </span>
        </div>
      </form>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      {bannerToken && (
        <div
          role="region"
          aria-label="Token terbaru"
          className="rounded-[10px] sm:rounded-[12px] border border-success/40 bg-success/10 p-3 sm:p-4 space-y-2"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-foreground">
            <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-success" aria-hidden="true" />
            Token siap digunakan. Anda dapat melihat atau menyalinnya lagi kapan
            saja di Daftar Token di bawah.
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2">
            <code className="min-w-0 flex-1 font-mono text-[11px] sm:text-xs text-foreground break-all select-all">
              {bannerToken}
            </code>
            <div className="flex items-center gap-1.5">
              <Button
                size="compact"
                variant="secondary"
                onClick={copyBannerToken}
                className="h-7 sm:h-8 text-[11px] sm:text-xs"
              >
                {copiedBanner ? (
                  <>
                    <Check
                      className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-success"
                      aria-hidden="true"
                    />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    Salin
                  </>
                )}
              </Button>
              <Button
                size="compact"
                variant="ghost"
                onClick={() => setBannerToken(null)}
                className="h-7 sm:h-8 text-[11px] sm:text-xs"
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2 pt-1 sm:pt-2">
        <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted">
          Daftar Token ({tokens.length})
        </h3>
        {tokens.length === 0 ? (
          <p className="text-xs text-muted py-3">Belum ada token API.</p>
        ) : (
          <div className="divide-y divide-border rounded-[8px] sm:rounded-[10px] border border-border bg-background">
            {tokens.map((tok) => {
              const isRevealable = tok.canReveal !== false;
              const revealedValue = revealedMap[tok.id];
              const isVisible = Boolean(
                visibleTokenIds[tok.id] && revealedValue,
              );
              const isLoading = loadingTokenId === tok.id;
              const isCopied = copiedRowId === tok.id;

              return (
                <div key={tok.id} className="p-3 sm:px-3.5 sm:py-3 text-[11px] sm:text-xs space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                          <span className="font-medium text-foreground truncate">
                            {tok.name}
                          </span>
                          <code className="font-mono text-muted shrink-0 whitespace-nowrap">
                            {tok.prefix}••••••••
                          </code>
                          <Badge variant="success" className="shrink-0 whitespace-nowrap">
                            Aktif
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(["vibekit", "designkit"] as const).map((scope) => {
                            const active = (tok.scopes ?? ["vibekit"]).includes(
                              scope,
                            );
                            return (
                              <button
                                key={scope}
                                type="button"
                                aria-pressed={active}
                                disabled={updatingScopeId === tok.id}
                                onClick={() =>
                                  handleToggleExistingScope(tok, scope)
                                }
                                title={`Klik untuk ${active ? "menonaktifkan" : "mengaktifkan"} scope ${scope}`}
                                className={`inline-flex shrink-0 whitespace-nowrap items-center min-h-[26px] sm:min-h-0 rounded-full border px-2 py-0.5 font-mono text-[10px] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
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
                      </div>
                      <p className="text-[11px] leading-relaxed text-muted">
                        Dibuat: {formatDateId(tok.createdAt)} · Terakhir
                        dipakai:{" "}
                        {tok.lastUsedAt
                          ? formatDateTimeId(tok.lastUsedAt)
                          : "Belum pernah"}
                      </p>
                      {!isRevealable && (
                        <p className="text-[11px] leading-relaxed text-muted">
                          {getUnrevealableHintText(tok.unrevealableReason)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2 sm:border-t-0 sm:pt-0 sm:shrink-0">
                      {isRevealable ? (
                        <>
                          <Button
                            variant="secondary"
                            size="compact"
                            disabled={isLoading || revokingId === tok.id}
                            aria-label={
                              isVisible
                                ? `Sembunyikan token ${tok.name}`
                                : `Lihat token ${tok.name}`
                            }
                            onClick={() => handleToggleReveal(tok)}
                            className="h-8 text-[11px] sm:text-xs whitespace-nowrap"
                          >
                            {isVisible ? (
                              <>
                                <EyeOff
                                  className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                                  aria-hidden="true"
                                />
                                Sembunyikan
                              </>
                            ) : (
                              <>
                                <Eye
                                  className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                                  aria-hidden="true"
                                />
                                {isLoading ? "Memuat..." : "Lihat"}
                              </>
                            )}
                          </Button>
                          <Button
                            variant="secondary"
                            size="compact"
                            disabled={isLoading || revokingId === tok.id}
                            aria-label={`Salin token ${tok.name}`}
                            onClick={() => handleCopyRowToken(tok)}
                            className="h-8 text-[11px] sm:text-xs whitespace-nowrap"
                          >
                            {isCopied ? (
                              <>
                                <Check
                                  className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-success"
                                  aria-hidden="true"
                                />
                                Tersalin
                              </>
                            ) : (
                              <>
                                <Copy
                                  className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                                  aria-hidden="true"
                                />
                                Salin
                              </>
                            )}
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="secondary"
                          size="compact"
                          disabled={isLoading || revokingId === tok.id}
                          aria-label={`Buat ulang token ${tok.name}`}
                          onClick={() => handleRotateToken(tok)}
                          className="h-8 text-[11px] sm:text-xs whitespace-nowrap"
                        >
                          <RefreshCw
                            className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                            aria-hidden="true"
                          />
                          {isLoading ? "Membuat ulang..." : "Buat Ulang"}
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="compact"
                        disabled={revokingId === tok.id || isLoading}
                        aria-label={`Cabut token ${tok.name}`}
                        className="ml-auto sm:ml-0 h-8 text-[11px] sm:text-xs whitespace-nowrap text-danger hover:text-danger"
                        onClick={() => handleRevoke(tok.id, tok.name)}
                      >
                        <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                        {revokingId === tok.id ? "Mencabut..." : "Cabut"}
                      </Button>
                    </div>
                  </div>

                  {isVisible && revealedValue && (
                    <div
                      aria-label={`Nilai token ${tok.name}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 sm:px-3 sm:py-2"
                    >
                      <code className="min-w-0 flex-1 font-mono text-[11px] sm:text-xs text-foreground break-all select-all">
                        {revealedValue}
                      </code>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
