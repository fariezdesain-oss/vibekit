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
      <header className="sticky top-0 z-30 hidden md:block border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex min-h-14 sm:min-h-16 max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5">
          <BrandLogo href="/app" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/app"
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "h-9 rounded-[9px] px-2.5 sm:px-3 text-xs sm:text-[13px]",
              })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Kembali ke Dashboard</span>
              <span className="sm:hidden">Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-3 py-4 sm:px-4 sm:py-8">
        <div className="mb-4 sm:mb-6 flex items-center justify-between gap-2">
          <h1 className="text-lg sm:text-2xl font-bold">Pengaturan Akun</h1>
          <Link
            href="/app"
            className={buttonVariants({
              variant: "ghost",
              size: "sm",
              className: "md:hidden h-9 rounded-[9px] px-2.5 text-xs",
            })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>
        </div>
        <SettingsPanel
          name={session.user.name}
          email={session.user.email}
        />
      </main>
    </div>
  );
}

