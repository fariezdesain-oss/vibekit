import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { getAppRedirectPath } from "@/lib/auth-guard";

export function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);
  const redirectTarget = getAppRedirectPath(
    Boolean(sessionCookie),
    request.nextUrl.pathname,
  );

  if (redirectTarget) {
    return NextResponse.redirect(new URL(redirectTarget, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/designkit/:path*"],
};

