import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { SettingsPanel } from "@/components/auth/SettingsPanel";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

export default async function SettingsPage() {
  const session = await requireSession();
  if (!session) {
    redirect(buildSessionExpiredLoginPath("/app/settings"));
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-12 sm:h-14 max-w-4xl items-center justify-between px-3 sm:px-4">
          <BrandLogo href="/app" />
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <Link
              href="/app"
              className={buttonVariants({ variant: "ghost", size: "compact" })}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kembali ke Dashboard</span>
              <span className="sm:hidden">Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-3 py-4 sm:px-4 sm:py-8">
        <h1 className="mb-4 sm:mb-6 text-lg sm:text-2xl font-bold">Pengaturan Akun</h1>
        <SettingsPanel
          name={session.user.name}
          email={session.user.email}
        />
      </main>
    </div>
  );
}

