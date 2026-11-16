export function getAppRedirectPath(
  hasSession: boolean,
  pathname: string,
): string | null {
  if (!pathname.startsWith("/app")) {
    return null;
  }
  if (hasSession) {
    return null;
  }
  return `/login?next=${encodeURIComponent(pathname)}`;
}

