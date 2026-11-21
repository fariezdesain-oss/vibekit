import Link from "next/link";
import { ArrowRight, CheckCircle2, Cpu, GitBranch, Layers } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const STEPS = [
  {
    icon: Layers,
    title: "1. Tulis Ide & Klarifikasi",
    description:
      "Mulai dari ide sederhana. Agent akan menyiapkan pertanyaan singkat agar spesifikasi langsung tepat sasaran.",
  },
  {
    icon: GitBranch,
    title: "2. Peta Fitur & PRD Terstruktur",
    description:
      "Lihat fitur dalam bentuk mind map interaktif dan dokumen PRD 7 bagian yang bisa kamu baca maupun sunting.",
  },
  {
    icon: Cpu,
    title: "3. Eksekusi Bertahap via MCP",
    description:
      "Hubungkan Claude Code, Codex, atau Antigravity ke /api/mcp. Pantau setiap task selesai langsung di papan Kanban.",
  },
];

export default function MarketingLandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-12 sm:h-16 max-w-6xl items-center justify-between px-3 sm:px-6">
          <BrandLogo href="/" />
          <nav className="flex items-center gap-1.5 sm:gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Daftar Gratis
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-3 py-8 sm:px-6 sm:py-24 text-center">
          <Badge variant="accent" className="mb-3 sm:mb-5">
            Terhubung via MCP · Tanpa Biaya LLM di Server
          </Badge>
          <h1 className="mx-auto max-w-3xl text-2xl font-bold tracking-tight sm:text-5xl leading-tight">
            Dari ide mentah menjadi rencana aplikasi siap eksekusi AI agent
          </h1>
          <p className="mx-auto mt-3 sm:mt-5 max-w-2xl text-xs sm:text-lg text-muted leading-relaxed">
            VibeKit memandu pemula vibecoding menyusun pertanyaan klarifikasi,
            peta fitur, PRD lengkap, hingga papan task yang langsung dikerjakan
            oleh Claude Code, Codex, atau Antigravity.
          </p>

          <div className="mt-5 sm:mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <Link
              href="/register"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              Mulai Sekarang
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              Masuk ke Dashboard
            </Link>
          </div>

          <div className="mt-6 sm:mt-10 flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-1.5 sm:gap-y-2 text-[11px] sm:text-sm text-muted">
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

        <section className="mx-auto max-w-6xl px-3 pb-10 sm:px-6 sm:pb-20">
          <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.title} className="flex flex-col gap-2 sm:gap-3">
                  <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-[8px] sm:rounded-[10px] bg-accent/15 text-accent">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <h2 className="text-sm sm:text-base font-semibold">{step.title}</h2>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed">
                    {step.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted">
        VibeKit · Platform Panduan Vibecoding & Remote MCP
      </footer>
    </div>
  );
}

