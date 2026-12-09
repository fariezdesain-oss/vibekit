import { ArrowRight, Palette } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DesignHeader } from "@/components/design/DesignHeader";
import { MobileNavProjectSync } from "@/components/layout/MobileBottomNav";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listUserDesignProjects } from "@/db/repositories/design-projects-repo";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

const STATUS_LABELS: Record<string, string> = {
  not_started: "Belum dimulai",
  planning: "Merencanakan",
  plan_ready: "Menunggu persetujuan rencana",
  building: "Membuat halaman",
  done: "Selesai",
};

export default async function DesignKitHomePage() {
  const session = await requireSession();
  if (!session) redirect(buildSessionExpiredLoginPath("/designkit"));

  const items = await listUserDesignProjects(session.user.id);

  return (
    <div className="min-h-screen flex flex-col bg-background pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <MobileNavProjectSync projectIds={items.map((item) => item.project.id)} />
      <DesignHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3.5 sm:gap-6 px-3 py-4 sm:px-4 sm:py-6">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-foreground flex items-center gap-2">
            <Palette className="h-5 w-5 sm:h-6 sm:w-6 text-accent" />
            Proyek DesignKit
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            Pilih proyek VibeKit yang PRD-nya sudah lengkap untuk merancang
            halaman UI bersama AI agent.
          </p>
        </div>

        {items.length === 0 ? (
          <Card className="p-5 sm:p-8 text-center text-xs sm:text-sm text-muted">
            Belum ada proyek di VibeKit. Buat ide proyek terlebih dahulu di{" "}
            <Link href="/app" className="text-accent underline">
              VibeKit
            </Link>
            .
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:gap-3 sm:grid-cols-2">
            {items.map((item) => {
              const statusKey: string = item.design?.status ?? "not_started";
              return (
                <Card
                  key={item.project.id}
                  className="flex flex-col justify-between gap-2.5 sm:gap-4 p-3 sm:p-4"
                >
                  <div className="space-y-1 sm:space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs sm:text-sm font-semibold text-foreground truncate">
                        {item.project.title}
                      </h2>
                      <Badge
                        variant={
                          statusKey === "done"
                            ? "success"
                            : statusKey === "not_started"
                              ? "neutral"
                              : "accent"
                        }
                      >
                        {STATUS_LABELS[statusKey] ?? statusKey}
                      </Badge>
                    </div>
                    <p className="text-[11px] sm:text-xs text-muted">
                      PRD: {item.prdCompleteness.done.length}/7 bagian
                      {item.design
                        ? ` · ${item.design.platform.toUpperCase()} · ${item.counts.approved}/${item.pages.length} halaman disetujui`
                        : ""}
                    </p>
                  </div>

                  <div className="flex justify-end">
                    {item.prdComplete ? (
                      <Link
                        href={`/designkit/p/${item.project.id}`}
                        className={buttonVariants({
                          variant: item.design ? "primary" : "secondary",
                          size: "compact",
                        })}
                      >
                        {item.design ? "Buka DesignKit" : "Mulai Desain"}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ) : (
                      <Link
                        href={`/app/p/${item.project.id}/prd`}
                        className={buttonVariants({
                          variant: "ghost",
                          size: "compact",
                        })}
                      >
                        Lengkapi PRD di VibeKit
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
