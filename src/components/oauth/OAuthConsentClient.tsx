"use client";

import { CheckCircle2, KeyRound, ShieldCheck, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { authClient } from "@/lib/auth-client";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import type { OAuthScope } from "@/lib/schemas/oauth";
import { loginSchema } from "@/lib/schemas/auth";

interface OAuthConsentClientProps {
  isAuthenticated: boolean;
  userEmail: string | null;
  clientId: string;
  clientName: string;
  redirectUri: string;
  redirectOrigin: string;
  codeChallenge: string;
  consentToken?: string;
  state?: string;
  resource?: string;
  scopes: OAuthScope[];
}

const SCOPE_LABELS: Record<OAuthScope, { title: string; detail: string }> = {
  vibekit: {
    title: "Akses MCP VibeKit",
    detail: "Membaca & memperbarui proyek, Q&A klarifikasi, peta fitur, PRD, serta task.",
  },
  designkit: {
    title: "Akses MCP DesignKit",
    detail: "Menyusun rencana halaman, merancang HTML kanvas, dan memproses komentar revisi UI.",
  },
  offline_access: {
    title: "Refresh Token (Sesi Berkelanjutan)",
    detail: "Memperbarui akses MCP secara otomatis tanpa login ulang berulang kali.",
  },
};

export function OAuthConsentClient({
  isAuthenticated,
  userEmail,
  clientId,
  clientName,
  redirectUri,
  redirectOrigin,
  codeChallenge,
  consentToken,
  state,
  resource,
  scopes,
}: OAuthConsentClientProps) {
  const currentAuthorizePath = useSyncExternalStore(
    () => () => {},
    () => `${window.location.pathname}${window.location.search}`,
    () => "",
  );
  const OAUTH_RETURN_STORAGE_KEY = "vk:oauth-return-path";
  const isLongAuthorizePath = currentAuthorizePath.length > 1024;
  const registerHref = !currentAuthorizePath
    ? "/register"
    : isLongAuthorizePath
      ? "/register?oauth_return=1"
      : `/register?next=${encodeURIComponent(currentAuthorizePath)}`;

  function persistLongAuthorizePath() {
    if (!isLongAuthorizePath || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        OAUTH_RETURN_STORAGE_KEY,
        currentAuthorizePath,
      );
    } catch {
      // ignore storage errors in restricted WebViews
    }
  }
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  async function handleInlineLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Periksa email dan kata sandi Anda.");
      return;
    }

    setLoading(true);
    let reloading = false;
    try {
      const res = await authClient.signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (res.error) {
        setError(res.error.message ?? "Email atau kata sandi salah.");
        return;
      }
      reloading = true;
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      navTimerRef.current = setTimeout(() => {
        navTimerRef.current = null;
        setLoading(false);
      }, 10_000);
      window.location.reload();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      if (!reloading) {
        setLoading(false);
      }
    }
  }

  async function handleDecision(decision: "approve" | "deny") {
    if (loading) return;
    setError(null);
    setLoading(true);
    let redirecting = false;
    try {
      const res = await fetchAppApi(
        "/api/oauth/authorize/decision",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            consent_token: consentToken ?? "",
            client_id: clientId,
            redirect_uri: redirectUri,
            code_challenge: codeChallenge,
            code_challenge_method: "S256",
            ...(state !== undefined ? { state } : {}),
            ...(resource ? { resource } : {}),
            scopes,
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal memproses otorisasi OAuth."),
        );
        return;
      }
      const data = await readJsonSafe<{ redirectTo?: string }>(res);
      if (!data?.redirectTo) {
        setError("Server tidak mengembalikan URL redirect.");
        return;
      }
      redirecting = true;
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      navTimerRef.current = setTimeout(() => {
        navTimerRef.current = null;
        setLoading(false);
      }, 10_000);
      window.location.assign(data.redirectTo);
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      if (!redirecting) {
        setLoading(false);
      }
    }
  }

  if (!isAuthenticated) {
    return (
      <Card className="w-full max-w-md space-y-4 sm:space-y-5 p-4 sm:p-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[11px] sm:text-xs font-medium text-accent">
            <KeyRound className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            Otorisasi MCP OAuth 2.1
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-foreground break-words">
            Masuk untuk menghubungkan {clientName}
          </h1>
          <p className="text-[11px] sm:text-xs text-muted break-words">
            Masuk ke akun VibeKit Anda agar bisa meninjau dan menyetujui akses untuk{" "}
            <strong className="text-foreground break-words">{clientName}</strong> (
            <span className="break-all">{redirectOrigin}</span>).
          </p>
        </div>

        <form onSubmit={handleInlineLogin} className="space-y-3 sm:space-y-4">
          <div>
            <label htmlFor="oauth-email" className="mb-1 sm:mb-1.5 block text-xs sm:text-sm font-medium">
              Email
            </label>
            <Input
              id="oauth-email"
              type="email"
              autoComplete="email"
              placeholder="nama@contoh.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="oauth-password" className="mb-1 sm:mb-1.5 block text-xs sm:text-sm font-medium">
              Kata sandi
            </label>
            <PasswordInput
              id="oauth-password"
              autoComplete="current-password"
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[8px] sm:rounded-[10px] border border-danger/40 bg-danger/10 px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs sm:text-sm text-danger"
            >
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Memproses..." : "Masuk & Lanjutkan"}
          </Button>
        </form>

        <p className="text-center text-[11px] sm:text-xs text-muted">
          Belum punya akun?{" "}
          <Link
            href={registerHref}
            prefetch={false}
            onClick={persistLongAuthorizePath}
            className="text-accent hover:underline"
          >
            Daftar akun VibeKit
          </Link>
        </p>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-lg space-y-4 sm:space-y-5 p-4 sm:p-6">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[11px] sm:text-xs font-medium text-accent">
          <ShieldCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          Persetujuan Koneksi MCP OAuth 2.1
        </div>
        <h1 className="text-lg sm:text-xl font-bold text-foreground break-words">
          Izinkan {clientName} mengakses VibeKit?
        </h1>
        <p className="text-[11px] sm:text-xs text-muted break-words">
          Masuk sebagai <strong className="text-foreground break-all">{userEmail}</strong>. Setelah
          disetujui, browser akan kembali ke{" "}
          <code className="font-mono text-foreground break-all">{redirectOrigin}</code>.
        </p>
      </div>

      <div className="rounded-[8px] sm:rounded-[10px] border border-border bg-background p-3 sm:p-3.5 space-y-2 sm:space-y-2.5">
        <p className="text-[11px] sm:text-xs font-semibold text-foreground">
          Izin yang diminta ({scopes.length}):
        </p>
        <ul className="space-y-1.5 sm:space-y-2">
          {scopes.map((scope) => {
            const info = SCOPE_LABELS[scope];
            return (
              <li key={scope} className="flex items-start gap-2 sm:gap-2.5 text-[11px] sm:text-xs">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-foreground">
                    {info.title}{" "}
                    <code className="ml-1 rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
                      {scope}
                    </code>
                  </p>
                  <p className="text-muted">{info.detail}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {resource && (
        <p className="text-[10.5px] sm:text-[11px] text-muted break-all">
          Target MCP endpoint: <code className="font-mono text-foreground">{resource}</code>
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[8px] sm:rounded-[10px] border border-danger/40 bg-danger/10 px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs sm:text-sm text-danger"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-2.5 pt-1">
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={() => void handleDecision("deny")}
        >
          <XCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          Tolak
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={loading}
          onClick={() => void handleDecision("approve")}
        >
          <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          {loading ? "Memproses..." : "Izinkan Akses"}
        </Button>
      </div>
    </Card>
  );
}
