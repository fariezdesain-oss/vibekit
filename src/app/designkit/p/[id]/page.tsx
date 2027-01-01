import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DesignHeader } from "@/components/design/DesignHeader";
import { DesignSetup } from "@/components/design/DesignSetup";
import { DesignWorkspace } from "@/components/design/DesignWorkspace";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  inferDefaultDesignPlatform,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import { buildMediaAssetDataUriMap } from "@/core/design-media";
import { listDesignCommentsForProject } from "@/db/repositories/design-comments-repo";
import {
  listActiveDesignFoundations,
  resolveDesignFoundationBySlug,
} from "@/db/repositories/design-foundations-repo";
import { listDesignMediaAssetsForProject } from "@/db/repositories/design-media-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import {
  listDesignReferencesForProject,
  toDesignReferenceMeta,
} from "@/db/repositories/design-references-repo";
import { getLatestEventId } from "@/db/repositories/events-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { hasUserConnectedScope } from "@/db/repositories/tokens-repo";
import { INITIAL_SSR_PRE_RENDERED_FRAMES } from "@/design/canvas-scale";
import { renderFrameHtml } from "@/design/render";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import {
  formatDesignUiStyleDisplayName,
  resolveEffectivePagePattern,
} from "@/design/styles/catalog";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

export default async function DesignKitProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, requireSession()]);
  if (!session) {
    redirect(
      buildSessionExpiredLoginPath(
        isValidUuid(id) ? `/designkit/p/${id}` : "/designkit",
      ),
    );
  }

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
      <div className="flex flex-1 flex-col">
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
      <div className="flex flex-1 flex-col">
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

  const design = summary.design;

  const [foundation, comments, structureData, latestEventId, mediaAssets] = await Promise.all([
    design.foundationSlug
      ? resolveDesignFoundationBySlug(design.foundationSlug)
      : Promise.resolve(null),
    listDesignCommentsForProject({
      userId: session.user.id,
      projectId: summary.project.id,
    }),
    getProjectStructure(session.user.id, summary.project.id),
    getLatestEventId(session.user.id, summary.project.id),
    listDesignMediaAssetsForProject(session.user.id, summary.project.id, {
      includeModels: false,
    }),
  ]);
  const mediaAssetMap = buildMediaAssetDataUriMap(mediaAssets, {
    includeModels: false,
  });

  const activeFoundation = design.foundationSlug
    ? (foundation ?? foundations.find((f) => f.slug === design.foundationSlug) ?? null)
    : null;
  const structureFeatures = (structureData?.features ?? []).map((f) => ({
    key: f.key,
    title: f.title,
    phase: f.phase,
  }));
  const featureNames = structureFeatures.map((f) => f.title);
  const {
    isCustomStyle,
    uiStyleSelection,
    effectLevel,
    tokens,
    designMd,
  } = buildResolvedDesignArtifacts({
    projectTitle: summary.project.title,
    platform: design.platform,
    foundation: activeFoundation,
    uiStyle: design.uiStyle,
    tokensOverride: design.tokensOverride,
    featureNames,
    pages: summary.pages,
    userBrief: design.userBrief,
    references,
    designNotes: design.designNotes,
  });

  const renderedFrames: Record<string, string> = {};
  let preRenderedCount = 0;
  for (const page of summary.pages) {
    if (page.html && preRenderedCount < INITIAL_SSR_PRE_RENDERED_FRAMES) {
      preRenderedCount += 1;
      const effectivePagePattern = resolveEffectivePagePattern({
        uiStyle: uiStyleSelection,
        tokensOverride: design.tokensOverride,
        pageKey: page.key,
      });
      renderedFrames[page.key] = renderFrameHtml({
        sanitizedHtml: page.html,
        tokens,
        platform: resolveDesignPagePlatform(page.platform, design.platform),
        uiStyle: uiStyleSelection,
        effectLevel,
        radiusPreset: design.tokensOverride?.radiusPreset,
        backgroundPattern: effectivePagePattern.pattern.id,
        backgroundPatternTone: effectivePagePattern.tone,
        hasCustomPalette: Boolean(
          activeFoundation || design.tokensOverride?.customPalette,
        ),
        hasPrimaryOverride: Boolean(design.tokensOverride?.primary),
        sharedCss: design.tokensOverride?.sharedCss ?? null,
        mediaAssets: mediaAssetMap,
        language: summary.project.language,
        includeInspector: true,
        canvasMode: true,
      }).html;
    }
  }

  const customPalette = design.tokensOverride?.customPalette ?? null;
  const effectiveFoundationName = activeFoundation
    ? activeFoundation.name
    : customPalette
      ? (customPalette.name ?? "Palet Kustom Referensi")
      : isCustomStyle
        ? "Bebas (Ikuti Referensi)"
        : "Warna Asli Gaya";

  return (
    <div className="flex flex-1 flex-col">
      <DesignHeader
        projectId={summary.project.id}
        projectTitle={summary.project.title}
      />
      <DesignWorkspace
        projectId={summary.project.id}
        platform={design.platform}
        foundationSlug={activeFoundation?.slug ?? null}
        foundationName={effectiveFoundationName}
        tokensOverride={design.tokensOverride}
        uiStyle={uiStyleSelection}
        uiStyleName={formatDesignUiStyleDisplayName(uiStyleSelection)}
        foundations={foundations}
        status={design.status}
        pages={summary.pages.map((p) => ({
          id: p.id,
          key: p.key,
          title: p.title,
          purpose: p.purpose,
          route: p.route,
          platform: p.platform,
          featureKeys: p.featureKeys,
          sections: p.sections,
          states: p.states,
          notes: p.notes,
          position: p.position,
          status: p.status,
          hasSandboxCode: Boolean(p.hasSandboxCode),
          version: p.version,
          lint: p.lint,
          openComments: p.openComments,
          claimedAt: p.claimedAt ? p.claimedAt.toISOString() : null,
          updatedAt: p.updatedAt ? p.updatedAt.toISOString() : null,
        }))}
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
          attachments: c.attachments ?? [],
        }))}
        designMd={designMd}
        structureFeatures={structureFeatures}
        designSyncState={summary.designSync}
        initialStage={summary.project.stage}
        initialLatestEventId={latestEventId}
      />
    </div>
  );
}
