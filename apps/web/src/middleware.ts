import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("ks_token")?.value;
  const role = request.cookies.get("ks_role")?.value;

  if (pathname.startsWith("/bpbd")) {
    if (!token) {
      const loginUrl = new URL("/masuk", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "bpbd") {
      const loginUrl = new URL("/masuk", request.url);
      loginUrl.searchParams.set("next", pathname);
      loginUrl.searchParams.set("pesan", "hanya_bpbd");
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith("/pic")) {
    if (!token) {
      const loginUrl = new URL("/masuk", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "pic" && role !== "bpbd") {
      const loginUrl = new URL("/masuk", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/bpbd/:path*", "/pic/:path*"],
};
