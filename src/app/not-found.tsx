import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 py-12">
      <Card className="w-full space-y-4 p-6 text-center">
        <h1 className="text-xl font-bold text-foreground">
          Halaman tidak ditemukan
        </h1>
        <p className="text-sm text-muted">
          Tautan yang Anda buka tidak tersedia atau proyek sudah dipindahkan.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/app"
            className={buttonVariants({
              variant: "primary",
              className: "min-h-[44px] sm:min-h-10",
            })}
          >
            Ke Dashboard VibeKit
          </Link>
          <Link
            href="/designkit"
            className={buttonVariants({
              variant: "secondary",
              className: "min-h-[44px] sm:min-h-10",
            })}
          >
            Ke DesignKit
          </Link>
        </div>
      </Card>
    </main>
  );
}
