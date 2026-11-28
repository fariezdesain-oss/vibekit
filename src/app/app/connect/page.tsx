import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConnectPageClient } from "@/components/connect/ConnectPageClient";
import { AppHeader } from "@/components/layout/AppHeader";
import { listProjectsForUser } from "@/db/repositories/projects-repo";
import { listUserTokens } from "@/db/repositories/tokens-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";
import { resolveConnectAppOrigin } from "@/lib/mcp-harness-guides";

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const session = await requireSession();
  if (!session) {
    const rawParams = await searchParams;
    const nextPath =
      rawParams.projectId && isValidUuid(rawParams.projectId)
        ? `/app/connect?projectId=${rawParams.projectId}`
        : "/app/connect";
    redirect(buildSessionExpiredLoginPath(nextPath));
  }

  const [params, reqHeaders, tokens, projects] = await Promise.all([
    searchParams,
    headers(),
    listUserTokens(session.user.id),
    listProjectsForUser(session.user.id, 50),
  ]);

  const baseUrl = resolveConnectAppOrigin({
    envAppUrl: process.env.NEXT_PUBLIC_APP_URL,
    envAuthUrl: process.env.BETTER_AUTH_URL,
    requestHost: reqHeaders.get("host"),
    requestProto: reqHeaders.get("x-forwarded-proto"),
  });
  const mcpUrl = `${baseUrl}/api/mcp`;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader stage="idea" activeStep="idea" />
      <ConnectPageClient
        mcpUrl={mcpUrl}
        initialProjectId={params.projectId}
        initialTokens={tokens.map((t) => ({
          id: t.id,
          name: t.name,
          prefix: t.prefix,
          scopes: t.scopes,
          canReveal: t.canReveal,
          lastUsedAt: t.lastUsedAt ? t.lastUsedAt.toISOString() : null,
          revokedAt: t.revokedAt ? t.revokedAt.toISOString() : null,
          createdAt: t.createdAt.toISOString(),
        }))}
        projects={projects.map((p) => ({ id: p.id, title: p.title }))}
      />
    </div>
  );
}

