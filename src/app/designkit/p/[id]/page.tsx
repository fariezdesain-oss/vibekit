import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DesignHeader } from "@/components/design/DesignHeader";
import { DesignSetup } from "@/components/design/DesignSetup";
import { DesignWorkspace } from "@/components/design/DesignWorkspace";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inferDefaultDesignPlatform } from "@/core/design-state";
import { listDesignCommentsForProject } from "@/db/repositories/design-comments-repo";
import {
  listActiveDesignFoundations,
  resolveDesignFoundationBySlug,
} from "@/db/repositories/design-foundations-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import {
  listDesignReferencesForProject,
  toDesignReferenceMeta,
} from "@/db/repositories/design-references-repo";
import { hasUserConnectedScope } from "@/db/repositories/tokens-repo";
import { generateDesignMd } from "@/design/design-md";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { renderFrameHtml } from "@/design/render";
import { resolveDesignUiStyleBySlug } from "@/design/styles/catalog";
import { resolveDesignTokens } from "@/design/tokens";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export default async function DesignKitProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  if (!session) redirect("/login");

  const { id } = await params;
  if (!isValidUuid(id)) notFound();

  const [summary, foundations, hasConnected, references] = await Promise.all([
    getDesignProjectSummaryForUser(session.user.id, id),
    listActiveDesignFoundations(),
    hasUserConnectedScope(session.user.id, "designkit"),
    listDesignReferencesForProject(session.user.id, id),
  ]);

  if (!summary) notFound();

  if (!summary.prdComplete) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <DesignHeader
          projectId={summary.project.id}
          projectTitle={summary.project.title}
        />
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
          <Card className="w-full space-y-4 p-6 text-center">
            <h1 className="text-xl font-bold text-foreground">
              PRD Belum Lengkap ({summary.prdCompleteness.done.length}/7)
            </h1>
            <p className="text-sm text-muted">
              Selesaikan seluruh 7 bagian PRD di VibeKit terlebih dahulu agar
              DesignKit memiliki konteks penuh untuk merancang tampilan.
            </p>
            <div>
              <Link
                href={`/app/p/${summary.project.id}/prd`}
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali ke VibeKit
              </Link>
            </div>
          </Card>
        </main>
      </div>
    );
  }

  if (!summary.design) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <DesignHeader
          projectId={summary.project.id}
          projectTitle={summary.project.title}
        />
        <DesignSetup
          projectId={summary.project.id}
          defaultPlatform={inferDefaultDesignPlatform(summary.project.platforms)}
          foundations={foundations}
          hasDesignKitConnected={hasConnected}
          initialReferences={references.map(toDesignReferenceMeta)}
        />
      </div>
    );
  }

  const [foundation, comments] = await Promise.all([
    resolveDesignFoundationBySlug(summary.design.foundationSlug),
    listDesignCommentsForProject({
      userId: session.user.id,
      projectId: summary.project.id,
    }),
  ]);

  const activeFoundation =
    foundation ?? foundations[0] ?? DEFAULT_DESIGN_FOUNDATIONS[0];
  if (!activeFoundation) notFound();
  const activeStyle = resolveDesignUiStyleBySlug(summary.design.uiStyle);
  const tokens = resolveDesignTokens(
    activeFoundation,
    summary.design.tokensOverride,
    activeStyle.slug,
  );
  const designMd = generateDesignMd({
    projectTitle: summary.project.title,
    platform: summary.design.platform,
    foundation: activeFoundation,
    uiStyle: activeStyle.slug,
    tokens,
    pages: summary.pages,
    userBrief: summary.design.userBrief,
    references,
    designNotes: summary.design.designNotes,
  });

  const renderedFrames: Record<string, string> = {};
  for (const page of summary.pages) {
    if (page.html) {
      renderedFrames[page.key] = renderFrameHtml({
        sanitizedHtml: page.html,
        tokens,
        platform: summary.design.platform,
        uiStyle: activeStyle.slug,
        language: summary.project.language,
        includeInspector: true,
      }).html;
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <DesignHeader
        projectId={summary.project.id}
        projectTitle={summary.project.title}
      />
      <DesignWorkspace
        projectId={summary.project.id}
        platform={summary.design.platform}
        foundationSlug={activeFoundation.slug}
        foundationName={activeFoundation.name}
        tokensOverride={summary.design.tokensOverride}
        uiStyle={activeStyle.slug}
        uiStyleName={`${activeStyle.number}. ${activeStyle.name}`}
        foundations={foundations}
        status={summary.design.status}
        pages={summary.pages}
        renderedFrames={renderedFrames}
        comments={(comments ?? []).map((c) => ({
          id: c.id,
          pageKey: c.pageKey,
          pageTitle: c.pageTitle,
          vkId: c.vkId,
          tag: c.tag,
          textSnippet: c.textSnippet,
          rect: c.rect,
          fromVersion: c.fromVersion,
          text: c.text,
          status: c.status,
          resolutionNote: c.resolutionNote,
        }))}
        designMd={designMd}
      />
    </div>
  );
}
