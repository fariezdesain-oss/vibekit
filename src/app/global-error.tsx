"use client";

import "./globals.css";

export default function GlobalError({
  retry,
  reset,
}: {
  error?: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-12">
        <main className="w-full max-w-lg rounded-[12px] border border-border bg-surface p-6 text-center space-y-4">
          <h1 className="text-xl font-bold">
            Terjadi kesalahan pada aplikasi
          </h1>
          <p className="text-sm text-muted">
            Sistem mengalami kendala tak terduga saat memuat halaman. Kamu dapat
            mencoba memuat ulang atau kembali ke Dashboard.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => (retry ? retry() : reset?.())}
              className="inline-flex min-h-[44px] sm:min-h-10 items-center justify-center rounded-[8px] bg-accent px-4 text-sm font-medium text-accent-foreground hover:opacity-90 cursor-pointer"
            >
              Coba lagi
            </button>
            <a
              href="/app"
              className="inline-flex min-h-[44px] sm:min-h-10 items-center justify-center rounded-[8px] border border-border bg-surface-elevated px-4 text-sm font-medium text-foreground hover:border-accent/50"
            >
              Kembali ke Dashboard
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
