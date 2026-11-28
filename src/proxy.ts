import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import {
  getAppRedirectPath,
  sanitizePostLoginRedirect,
} from "@/lib/auth-guard";

export function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);
  const currentPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  const redirectTarget = getAppRedirectPath(
    Boolean(sessionCookie),
    currentPath,
  );

  if (redirectTarget) {
    return NextResponse.redirect(new URL(redirectTarget, request.url));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-vk-pathname", sanitizePostLoginRedirect(currentPath));

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ["/app/:path*", "/designkit/:path*"],
};
