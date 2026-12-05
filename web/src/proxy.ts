import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["fr", "en", "ar"];
const SESSION_COOKIE = "warnice_session";

function preferredLocale(request: NextRequest) {
  const saved = request.cookies.get("lang")?.value;
  if (saved && LOCALES.includes(saved)) return saved;
  const header = request.headers.get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (LOCALES.includes(code)) return code;
  }
  return "fr";
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [, first, second] = pathname.split("/");

  // Add the locale prefix: /dashboard -> /fr/dashboard
  if (!LOCALES.includes(first)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  // Fast path for signed-out visitors; the page itself verifies the token.
  if (second === "dashboard" && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/login`;
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  if (request.cookies.get("lang")?.value !== first) {
    response.cookies.set("lang", first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return response;
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
