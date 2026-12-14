import type { APIRoute } from "astro";
import { getSiteSettings, saveSiteSettings, type SiteSettings } from "../../../lib/db";
import { sanitizeUrl } from "../../../lib/validation";

export const GET: APIRoute = async ({ locals }) => {
  if (!locals.adminUser) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  const settings = await getSiteSettings();
  return new Response(JSON.stringify(settings), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const PUT: APIRoute = async ({ request, locals }) => {
  if (!locals.adminUser) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: SiteSettings;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Validate external social links strictly as http/https
  for (const s of body.socials ?? []) {
    if (s.href && !sanitizeUrl(s.href, false)) {
      return new Response(
        JSON.stringify({ error: `Social link "${s.label}" must start with http:// or https://.` }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }
  }

  if (body.heroPrimaryCtaHref && !sanitizeUrl(body.heroPrimaryCtaHref, true)) {
    return new Response(JSON.stringify({ error: "Primary CTA URL is invalid." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (body.heroSecondaryCtaHref && !sanitizeUrl(body.heroSecondaryCtaHref, true)) {
    return new Response(JSON.stringify({ error: "Secondary CTA URL is invalid." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const saved = await saveSiteSettings(body);
  return new Response(JSON.stringify({ ok: true, settings: saved }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
