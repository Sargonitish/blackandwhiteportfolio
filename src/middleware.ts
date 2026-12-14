import { defineMiddleware } from "astro:middleware";
import { getAuthenticatedSession } from "./lib/auth";
import { hasAdminUser } from "./lib/db";

function withNoStore(res: Response): Response {
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("Pragma", "no-cache");
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  const isAdminPage = pathname.startsWith("/admin");
  const isAdminApi = pathname.startsWith("/api/admin");
  const isAnyApi = pathname.startsWith("/api/");

  if (!isAdminPage && !isAnyApi) {
    return next();
  }

  // Public auth routes handle their own authentication, but still get no-store headers
  if (
    pathname === "/admin/login/" ||
    pathname === "/admin/login" ||
    pathname === "/admin/setup/" ||
    pathname === "/admin/setup" ||
    (isAnyApi && !isAdminApi)
  ) {
    return withNoStore(await next());
  }

  const session = await getAuthenticatedSession(context.cookies);
  if (!session) {
    if (isAdminApi) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          Pragma: "no-cache",
        },
      });
    }
    const adminExists = await hasAdminUser();
    const target = adminExists ? "/admin/login/" : "/admin/setup/";
    const redirectRes = context.redirect(target, 302);
    return withNoStore(redirectRes);
  }

  context.locals.adminUser = session.user;
  context.locals.sessionId = session.sessionId;
  return withNoStore(await next());
});
