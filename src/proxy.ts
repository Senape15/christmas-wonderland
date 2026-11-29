import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Next.js 16 Proxy (formerly Middleware).
 *
 * Purpose: fast, optimistic redirects for protected routes.
 * It is NOT a full authorization solution – real enforcement
 * happens in RLS + Server Actions + requireUser()/requireAdmin().
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Un refresh di sessione può avvenire proprio mentre reindirizziamo: i
  // cookie aggiornati vanno riproposti anche sulla risposta di redirect.
  type PendingCookie = {
    name: string;
    value: string;
    options?: Parameters<typeof response.cookies.set>[2];
  };
  const pendingCookies: PendingCookie[] = [];
  const withRefreshedCookies = (target: NextResponse) => {
    for (const cookie of pendingCookies) {
      target.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    return target;
  };

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            pendingCookies.push({ name, value, options });
          });
          response = NextResponse.next({ request });
          for (const cookie of pendingCookies) {
            response.cookies.set(cookie.name, cookie.value, cookie.options);
          }
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAuthRoute = pathname === "/login" || pathname === "/register";
  const isProtected =
    pathname.startsWith("/dashboard") || pathname.startsWith("/admin");

  if (isAuthRoute && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return withRefreshedCookies(NextResponse.redirect(url));
  }

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return withRefreshedCookies(NextResponse.redirect(url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
