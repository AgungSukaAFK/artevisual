import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const CLIENT_ROUTES = [
  "/home",
  "/calendar",
  "/packages",
  "/gallery",
  "/settings",
  "/booking",
  "/orders",
  "/invoices",
  "/discussion",
];
const ADMIN_PREFIX = "/admin";
const OWNER_ALLOWED_PATHS = [
  "/admin",
  "/admin/bookings",
  "/admin/users",
  "/admin/email",
  "/admin/settings",
];
const AUTH_ROUTES = ["/login", "/register"];

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // WAJIB: jangan menjalankan kode di antara createServerClient dan getUser.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isClientRoute = CLIENT_ROUTES.some(
    (r) => pathname === r || pathname.startsWith(r + "/"),
  );
  const isAdminRoute =
    pathname === ADMIN_PREFIX || pathname.startsWith(ADMIN_PREFIX + "/");
  const isAuthRoute = AUTH_ROUTES.includes(pathname);

  // Belum login & mengakses area terproteksi → ke login.
  if (!user && (isClientRoute || isAdminRoute)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Sudah login & membuka halaman auth → biarkan splash page (/) yang mengarahkan sesuai role.
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Guard berbasis role untuk area client/admin dan redirect dari root.
  if (user && (pathname === "/" || isClientRoute || isAdminRoute)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const role = profile?.role;

    if (pathname === "/") {
      const url = request.nextUrl.clone();
      if (role === "admin" || role === "owner") {
        url.pathname = "/admin";
        return NextResponse.redirect(url);
      }
      if (role === "client") {
        url.pathname = "/home";
        return NextResponse.redirect(url);
      }
    }

    if (isClientRoute && role !== "client") {
      const url = request.nextUrl.clone();
      url.pathname = role === "admin" || role === "owner" ? "/admin" : "/";
      return NextResponse.redirect(url);
    }

    if (isAdminRoute) {
      if (role === "client") {
        const url = request.nextUrl.clone();
        url.pathname = "/home";
        return NextResponse.redirect(url);
      }

      if (role === "owner") {
        const isOwnerAllowed = OWNER_ALLOWED_PATHS.some(
          (p) => pathname === p || pathname.startsWith(p + "/"),
        );
        if (!isOwnerAllowed) {
          const url = request.nextUrl.clone();
          url.pathname = "/admin";
          return NextResponse.redirect(url);
        }
      }
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
