import { Fraunces, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { HeroActions } from "@/components/marketing/HeroActions";
import { StepCards, type MarketingStep } from "@/components/marketing/StepCards";
import { PwaAuthRedirect } from "@/components/pwa/PwaAuthRedirect";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["italic"],
  axes: ["SOFT", "opsz"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const STEPS: readonly MarketingStep[] = [
  {
    iconKey: "layers",
    title: "1. Tulis Ide & Klarifikasi",
    description:
      "Mulai dari ide sederhana. Agent akan menyiapkan pertanyaan singkat agar spesifikasi langsung tepat sasaran.",
  },
  {
    iconKey: "git-branch",
    title: "2. Peta Fitur & PRD Terstruktur",
    description:
      "Lihat fitur dalam bentuk mind map interaktif dan dokumen PRD 7 bagian yang bisa kamu baca maupun sunting.",
  },
  {
    iconKey: "cpu",
    title: "3. Eksekusi Bertahap via MCP",
    description:
      "Hubungkan Claude Code, Codex, atau Antigravity ke /api/mcp. Pantau setiap task selesai langsung di papan Kanban.",
  },
];

export default function MarketingLandingPage() {
  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-background text-foreground pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0"
    >
      <PwaAuthRedirect />
      <header className="sticky top-0 z-30 hidden md:block border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex min-h-14 sm:min-h-[68px] max-w-6xl items-center justify-between gap-2 px-3.5 py-2 sm:px-6 sm:py-2.5">
          <BrandLogo href="/" />
          <nav className="flex items-center gap-2 sm:gap-2.5">
            <ThemeToggle />
            <Link
              href="/login"
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "h-9 rounded-[9px] px-3 text-xs sm:text-[13px]",
              })}
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className={buttonVariants({
                variant: "primary",
                size: "sm",
                className: "h-9 rounded-[9px] px-3.5 text-xs sm:text-[13px]",
              })}
            >
              Daftar Gratis
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center">
        <section className="mx-auto w-full max-w-5xl px-3 pt-8 pb-9 sm:px-6 sm:pt-14 sm:pb-12 text-center">
          <Badge
            variant="accent"
            className={`${spaceGrotesk.className} mb-3 sm:mb-4 px-3 py-1 text-[11px] sm:text-xs font-medium tracking-[0.01em]`}
          >
            Terhubung via MCP · Tanpa Biaya LLM di Server
          </Badge>
          <h1 className="mx-auto max-w-3xl text-2xl font-bold tracking-tight sm:text-5xl leading-[1.18]">
            Dari{" "}
            <span
              className={`${fraunces.className} italic font-semibold tracking-normal text-[1.08em] underline decoration-accent/45 decoration-[2px] underline-offset-[0.12em]`}
              style={{ fontVariationSettings: '"SOFT" 65, "opsz" 48' }}
            >
              ide mentah
            </span>{" "}
            menjadi rencana aplikasi siap eksekusi{" "}
            <span className="font-mono font-semibold tracking-[-0.04em] [word-spacing:-0.26em] text-[0.9em] text-accent">
              AI Agent
            </span>
          </h1>
          <p className="mx-auto mt-3 sm:mt-4 max-w-2xl text-xs sm:text-lg text-muted leading-relaxed">
            VibeKit memandu pemula vibecoding menyusun pertanyaan klarifikasi,
            peta fitur, PRD lengkap, hingga papan task yang langsung dikerjakan
            oleh Claude Code, Codex, atau Antigravity.
          </p>

          <HeroActions />

          <div className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-1.5 sm:gap-y-2 text-[11px] sm:text-sm text-muted">
            <span className="inline-flex items-center gap-1 sm:gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" />
              Alur terstruktur 5 langkah
            </span>
            <span className="inline-flex items-center gap-1 sm:gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" />
              Kode tetap di laptop kamu
            </span>
            <span className="inline-flex items-center gap-1 sm:gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" />
              Live update di Kanban
            </span>
          </div>
        </section>

        <section
          id="alur"
          className="mx-auto w-full max-w-6xl scroll-mt-4 px-3 pt-2 pb-12 sm:px-6 sm:pt-4 sm:pb-16"
        >
          <StepCards steps={STEPS} />
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted">
        VibeKit · Platform Panduan Vibecoding & Remote MCP
      </footer>
    </div>
  );
}

