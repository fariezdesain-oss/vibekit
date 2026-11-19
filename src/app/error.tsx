"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 py-12">
      <Card className="w-full space-y-4 p-6 text-center">
        <h1 className="text-xl font-bold text-foreground">
          Terjadi kesalahan saat memuat halaman
        </h1>
        <p className="text-sm text-muted">
          {error.message?.trim()
            ? "Sistem mengalami kendala sementara saat menampilkan halaman ini. Anda bisa mencoba memuat ulang atau kembali ke Dashboard."
            : "Sistem mengalami kendala sementara. Silakan coba lagi atau kembali ke Dashboard."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            variant="primary"
            className="min-h-[44px] sm:min-h-10"
            onClick={() => reset()}
          >
            Coba lagi
          </Button>
          <Link
            href="/app"
            className={buttonVariants({
              variant: "secondary",
              className: "min-h-[44px] sm:min-h-10",
            })}
          >
            Kembali ke Dashboard
          </Link>
        </div>
      </Card>
    </main>
  );
}
