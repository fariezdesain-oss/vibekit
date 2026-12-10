export function getAppRedirectPath(
  hasSession: boolean,
  pathname: string,
): string | null {
  const purePath = pathname.split("?")[0] ?? pathname;
  const isProtected =
    purePath === "/app" ||
    purePath.startsWith("/app/") ||
    purePath === "/designkit" ||
    purePath.startsWith("/designkit/");
  if (!isProtected) {
    return null;
  }
  if (hasSession) {
    return null;
  }
  return `/login?next=${encodeURIComponent(pathname)}`;
}

function hasControlOrBackslash(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f || code === 0x5c) {
      return true;
    }
  }
  return false;
}

/**
 * Restricts post-login navigation to VibeKit (/app), DesignKit (/designkit),
 * and OAuth consent (/oauth/authorize) internal routes.
 */
export function sanitizePostLoginRedirect(
  nextUrl: string | null | undefined,
): string {
  if (!nextUrl || hasControlOrBackslash(nextUrl)) {
    return "/app";
  }
  const trimmed = nextUrl.trim();
  if (!trimmed || trimmed.startsWith("//")) {
    return "/app";
  }
  const isAllowed =
    trimmed === "/app" ||
    trimmed.startsWith("/app/") ||
    trimmed.startsWith("/app?") ||
    trimmed === "/designkit" ||
    trimmed.startsWith("/designkit/") ||
    trimmed.startsWith("/designkit?") ||
    trimmed === "/oauth/authorize" ||
    trimmed.startsWith("/oauth/authorize?");
  return isAllowed ? trimmed : "/app";
}

export function buildSessionExpiredLoginPath(
  currentPath?: string | null,
): string {
  const safeNext = sanitizePostLoginRedirect(currentPath);
  return `/login?next=${encodeURIComponent(safeNext)}&reason=session_expired`;
}


