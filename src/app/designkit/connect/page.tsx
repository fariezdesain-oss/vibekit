import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DesignConnectClient } from "@/components/design/DesignConnectClient";
import { DesignHeader } from "@/components/design/DesignHeader";
import {
  hasUserConnectedScope,
  listUserTokens,
} from "@/db/repositories/tokens-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";
import { resolveConnectAppOrigin } from "@/lib/mcp-harness-guides";

export default async function DesignKitConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const session = await requireSession();
  if (!session) {
    const rawParams = await searchParams;
    const nextPath =
      rawParams.projectId && isValidUuid(rawParams.projectId)
        ? `/designkit/connect?projectId=${rawParams.projectId}`
        : "/designkit/connect";
    redirect(buildSessionExpiredLoginPath(nextPath));
  }

  const [{ projectId: rawProjectId }, reqHeaders, tokens, hasConnected] =
    await Promise.all([
      searchParams,
      headers(),
      listUserTokens(session.user.id),
      hasUserConnectedScope(session.user.id, "designkit"),
    ]);
  const projectId =
    rawProjectId && isValidUuid(rawProjectId) ? rawProjectId : undefined;

  const appOrigin = resolveConnectAppOrigin({
    envAppUrl: process.env.NEXT_PUBLIC_APP_URL,
    envAuthUrl: process.env.BETTER_AUTH_URL,
    requestHost: reqHeaders.get("host"),
    requestProto: reqHeaders.get("x-forwarded-proto"),
  });

  return (
    <div className="min-h-screen flex flex-col bg-background pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <DesignHeader projectId={projectId} />
      <DesignConnectClient
        appOrigin={appOrigin}
        projectId={projectId}
        hasDesignKitConnected={hasConnected}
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
      />
    </div>
  );
}

