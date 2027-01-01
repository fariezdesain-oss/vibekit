"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  AuthSubmitButton,
  type AuthSubmitPhase,
} from "@/components/auth/AuthSubmitButton";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { authClient } from "@/lib/auth-client";
import { sanitizePostLoginRedirect } from "@/lib/auth-guard";
import { startNavigation } from "@/lib/navigation-progress";
import { registerSchema } from "@/lib/schemas/auth";

export function RegisterForm({ nextUrl = "/app" }: { nextUrl?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<AuthSubmitPhase>("idle");
  const storedOAuthReturn = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        const sp = new URLSearchParams(window.location.search);
        if (sp.get("oauth_return") === "1") {
          return window.sessionStorage.getItem("vk:oauth-return-path");
        }
      } catch {
        // ignore storage errors
      }
      return null;
    },
    () => null,
  );
  const safeNext = sanitizePostLoginRedirect(storedOAuthReturn ?? nextUrl);

  useEffect(() => {
    if (phase !== "redirecting") return;
    const timer = window.setTimeout(() => {
      setPhase("idle");
    }, 10_000);
    return () => window.clearTimeout(timer);
  }, [phase]);
  const loginHref =
    storedOAuthReturn
      ? "/login?oauth_return=1"
      : safeNext && safeNext !== "/app"
        ? `/login?next=${encodeURIComponent(safeNext)}`
        : "/login";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phase !== "idle") {
      return;
    }
    setError(null);

    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Periksa kembali data pendaftaran.");
      return;
    }

    setPhase("submitting");
    let navigating = false;
    try {
      const res = await authClient.signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (res.error) {
        setError(res.error.message ?? "Pendaftaran gagal. Email mungkin sudah terdaftar.");
        return;
      }

      navigating = true;
      setPhase("redirecting");
      try {
        window.sessionStorage.removeItem("vk:oauth-return-path");
      } catch {
        // ignore storage errors
      }
      startNavigation(safeNext);
      window.location.replace(safeNext);
    } catch {
      setError("Gagal terhubung ke server. Coba lagi sesaat.");
    } finally {
      if (!navigating) {
        setPhase("idle");
      }
    }
  }

  return (
    <Card className="w-full max-w-md p-4 sm:p-6">
      <div className="mb-4 sm:mb-6">
        <h1 className="text-lg sm:text-xl font-semibold">Buat Akun VibeKit</h1>
        <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-muted">
          Mulai ubah ide aplikasi kamu menjadi rencana kerja terstruktur.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
        <div>
          <label htmlFor="name" className="mb-1 sm:mb-1.5 block text-xs sm:text-sm font-medium">
            Nama
          </label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Nama panggilan atau lengkap"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="email" className="mb-1 sm:mb-1.5 block text-xs sm:text-sm font-medium">
            Email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="nama@contoh.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 sm:mb-1.5 block text-xs sm:text-sm font-medium">
            Kata sandi
          </label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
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

        <AuthSubmitButton
          phase={phase}
          idleLabel="Daftar"
          submittingLabel="Membuat akun..."
          redirectingLabel="Menyiapkan dashboard..."
        />
      </form>

      <p className="mt-4 sm:mt-5 text-center text-xs sm:text-sm text-muted">
        Sudah punya akun?{" "}
        <Link
          href={loginHref}
          prefetch={safeNext === "/app"}
          className="text-accent hover:underline"
        >
          Masuk
        </Link>
      </p>
    </Card>
  );
}

