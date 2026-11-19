export function getAppRedirectPath(
  hasSession: boolean,
  pathname: string,
): string | null {
  const isProtected =
    pathname.startsWith("/app") || pathname.startsWith("/designkit");
  if (!isProtected) {
    return null;
  }
  if (hasSession) {
    return null;
  }
  return `/login?next=${encodeURIComponent(pathname)}`;
}

