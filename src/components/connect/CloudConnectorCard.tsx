"use client";

import { Check, Cloud, Copy, Globe, Trash2, Unplug } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  DEFAULT_POLL_TIMEOUT_MS,
  fetchAppApi,
} from "@/lib/http-client";

interface OAuthConnectionItem {
  id: string;
  clientId: string;
  clientName: string;
  scopes: string[];
  resource: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

interface CloudConnectorCardProps {
  mode: "vibekit" | "designkit";
  fallbackOrigin: string;
}

const subscribeNoop = () => () => {};

export function CloudConnectorCard({
  mode,
  fallbackOrigin,
}: CloudConnectorCardProps) {
  const cleanFallback = fallbackOrigin.replace(/\/+$/, "");
  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => cleanFallback,
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [connections, setConnections] = useState<OAuthConnectionItem[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAppApi("/api/app/oauth-connections", {}, DEFAULT_POLL_TIMEOUT_MS)
      .then(async (res) => {
        if (!res.ok) {
          if (!cancelled) {
            setLoadError(
              res.status === 401
                ? "Sesi login Anda telah berakhir. Muat ulang halaman untuk masuk kembali."
                : "Gagal memuat daftar koneksi OAuth. Muat ulang halaman untuk mencoba lagi.",
            );
          }
          return;
        }
        const data = (await res.json()) as {
          connections?: OAuthConnectionItem[];
        };
        if (!cancelled) {
          setLoadError(null);
          setConnections(data.connections ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            "Gagal memuat daftar koneksi OAuth. Periksa koneksi jaringan Anda.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingConnections(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isLocalOrigin =
    origin.startsWith("http://localhost") ||
    origin.startsWith("http://127.0.0.1");

  const combinedUrl = `${origin}/api/oauth/all/mcp`;
  const dedicatedUrl =
    mode === "designkit"
      ? `${origin}/api/oauth/designkit/mcp`
      : `${origin}/api/oauth/mcp`;

  async function copyUrl(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopiedKey(key);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedKey(null);
      }, 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  async function handleRevoke(id: string) {
    setRevokingId(id);
    setRevokeError(null);
    try {
      const res = await fetchAppApi(
        `/api/app/oauth-connections/${id}`,
        {
          method: "DELETE",
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setRevokeError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : (errBody?.error?.message ?? "Gagal mencabut akses koneksi OAuth."),
        );
        return;
      }
      setConnections((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setRevokeError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat mencabut akses OAuth."
          : "Koneksi jaringan terganggu saat mencabut akses OAuth.",
      );
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <Card className="space-y-3 sm:space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-1.5 sm:gap-2 text-sm sm:text-base font-semibold text-foreground">
          <Cloud className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent shrink-0" aria-hidden="true" />
          Khusus Claude, ChatGPT, Gemini App, dan Meta Muse via OAuth 2.1
        </h2>
        <p className="text-[11px] sm:text-xs text-muted">
          Hubungkan lewat konektor OAuth resmi tanpa menyalin token manual (tempel URL HTTPS tanpa
          garis miring <code className="font-mono text-foreground">/</code> di akhir). Jalur Static
          Bearer Token di atas tetap berjalan terpisah seperti biasa.
        </p>
      </div>

      {isLocalOrigin && (
        <div className="flex items-start gap-2 sm:gap-2.5 rounded-[8px] sm:rounded-[10px] border border-warning/40 bg-warning/10 p-2.5 sm:p-3 text-[11px] sm:text-xs text-foreground">
          <Globe className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-warning" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">
              Terdeteksi masih berjalan di {origin}
            </p>
            <p className="text-muted">
              Claude Web dan ChatGPT tidak bisa menghubungi localhost langsung. Deploy app ke HTTPS
              atau buka tunnel gratis sementara lewat{" "}
              <code className="font-mono text-foreground">
                cloudflared tunnel --url http://localhost:3000
              </code>{" "}
              lalu akses halaman ini dari URL HTTPS tunnel tersebut agar URL di bawah otomatis
              mengikuti domain publik Anda.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-2 sm:space-y-2.5">
        <div className="rounded-[8px] sm:rounded-[10px] border border-accent/40 bg-accent/5 p-2.5 sm:p-3 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] sm:text-xs font-semibold text-foreground">
                URL Gabungan VibeKit + DesignKit (Cocok untuk Claude Free - 1 Konektor)
              </p>
              <p className="text-[10.5px] sm:text-[11px] text-muted">
                Berisi seluruh 30 tool VibeKit &amp; DesignKit sekaligus dalam 1 koneksi OAuth.
              </p>
            </div>
            <Button
              type="button"
              size="compact"
              variant="secondary"
              onClick={() => void copyUrl("all", combinedUrl)}
              className="h-7 sm:h-8 shrink-0 text-[11px] sm:text-xs"
            >
              {copiedKey === "all" ? (
                <>
                  <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-success" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Salin URL
                </>
              )}
            </Button>
          </div>
          <code className="block overflow-x-auto font-mono text-[11px] sm:text-xs text-foreground select-all">
            {combinedUrl}
          </code>
        </div>

        <div className="rounded-[8px] sm:rounded-[10px] border border-border bg-background p-2.5 sm:p-3 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] sm:text-xs font-semibold text-foreground">
                URL Khusus {mode === "designkit" ? "DesignKit Saja" : "VibeKit Saja"} (Untuk Akun
                Pro/Plus Multi-Konektor)
              </p>
              <p className="text-[10.5px] sm:text-[11px] text-muted">
                Isolasi scope khusus {mode === "designkit" ? "designkit" : "vibekit"} bila ingin
                memisahkan konektor.
              </p>
            </div>
            <Button
              type="button"
              size="compact"
              variant="secondary"
              onClick={() => void copyUrl("single", dedicatedUrl)}
              className="h-7 sm:h-8 shrink-0 text-[11px] sm:text-xs"
            >
              {copiedKey === "single" ? (
                <>
                  <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-success" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Salin URL
                </>
              )}
            </Button>
          </div>
          <code className="block overflow-x-auto font-mono text-[11px] sm:text-xs text-foreground select-all">
            {dedicatedUrl}
          </code>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:gap-3 sm:grid-cols-2">
        <div className="rounded-[8px] sm:rounded-[10px] border border-border bg-background p-2.5 sm:p-3 space-y-1.5 text-[11px] sm:text-xs">
          <p className="font-semibold text-foreground">
            Claude (Web &amp; Desktop App)
          </p>
          <ol className="list-decimal pl-4 space-y-1 text-muted">
            <li>
              Buka <strong className="text-foreground">Settings</strong> &rarr;{" "}
              <strong className="text-foreground">Connectors</strong> &rarr;{" "}
              <strong className="text-foreground">Add custom connector</strong>.
            </li>
            <li>Tempel URL HTTPS di atas lalu klik <strong className="text-foreground">Add</strong>.</li>
            <li>
              Klik <strong className="text-foreground">Connect</strong> dan setujui akses di layar
              OAuth VibeKit.
            </li>
          </ol>
        </div>

        <div className="rounded-[8px] sm:rounded-[10px] border border-border bg-background p-2.5 sm:p-3 space-y-1.5 text-[11px] sm:text-xs">
          <p className="font-semibold text-foreground">
            ChatGPT (Web &amp; Desktop App - Plus/Pro)
          </p>
          <ol className="list-decimal pl-4 space-y-1 text-muted">
            <li>
              Aktifkan <strong className="text-foreground">Developer Mode</strong> di{" "}
              <strong className="text-foreground">Settings &rarr; Security / Connectors</strong>.
            </li>
            <li>
              Buka <strong className="text-foreground">Apps / Connectors</strong> &rarr;{" "}
              <strong className="text-foreground">Create MCP App</strong>, tempel URL HTTPS.
            </li>
            <li>
              Pilih autentikasi <strong className="text-foreground">OAuth</strong>, klik{" "}
              <strong className="text-foreground">Create</strong> lalu masuk ke akun VibeKit.
            </li>
          </ol>
        </div>
      </div>

      <div className="rounded-[8px] sm:rounded-[10px] border border-border bg-background p-2.5 sm:p-3 space-y-1 text-[11px] sm:text-xs text-muted">
        <p className="font-semibold text-foreground">
          Gemini App &amp; Meta Muse (Opsional)
        </p>
        <p>
          <strong className="text-foreground">Gemini App:</strong> buka{" "}
          <strong className="text-foreground">gemini.google.com</strong> &rarr;{" "}
          <strong className="text-foreground">Settings &rarr; Connected Apps &rarr; Custom App</strong>{" "}
          lalu tempel URL OAuth di atas (butuh Gemini Apps Activity aktif; alternatif: Gemini CLI
          via Static Bearer Token).
        </p>
        <p>
          <strong className="text-foreground">Meta Muse:</strong> bisa memakai URL OAuth di atas
          atau langsung via Static Bearer Token (<code className="font-mono text-foreground">/api/mcp</code>).
          Setelah tersambung di Muse, tool VibeKit ikut bisa dipanggil lewat chat Muse di WhatsApp.
        </p>
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        <p className="text-xs font-semibold text-foreground">
          Koneksi OAuth Aktif ({connections.length})
        </p>
        {revokeError && (
          <p
            role="alert"
            className="rounded-[8px] border border-danger/40 bg-danger/10 px-2.5 py-2 text-[11px] sm:text-xs text-danger"
          >
            {revokeError}
          </p>
        )}
        {loadError && !loadingConnections && (
          <p
            role="alert"
            className="rounded-[8px] border border-danger/40 bg-danger/10 px-2.5 py-2 text-[11px] sm:text-xs text-danger"
          >
            {loadError}
          </p>
        )}
        {loadingConnections ? (
          <p className="text-xs text-muted">Memuat daftar koneksi OAuth...</p>
        ) : connections.length === 0 ? (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
            Belum ada sesi Claude / ChatGPT OAuth aktif saat ini.
          </p>
        ) : (
          <div className="space-y-1.5">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border bg-background px-2.5 py-2 sm:px-3 text-[11px] sm:text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">
                    {conn.clientName}{" "}
                    <span className="ml-1 font-mono text-[10px] text-muted">
                      ({conn.scopes.filter((s) => s !== "offline_access").join(" + ")})
                    </span>
                  </p>
                  <p className="text-[10.5px] sm:text-[11px] text-muted truncate">
                    {conn.lastUsedAt
                      ? `Terakhir aktif: ${new Date(conn.lastUsedAt).toLocaleString("id-ID")}`
                      : `Terhubung: ${new Date(conn.createdAt).toLocaleString("id-ID")}`}
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="danger"
                  disabled={revokingId === conn.id}
                  onClick={() => void handleRevoke(conn.id)}
                  className="shrink-0"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  {revokingId === conn.id ? "Mencabut..." : "Cabut Akses"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
