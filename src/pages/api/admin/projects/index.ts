import type { APIRoute } from "astro";
import { getProjects, upsertProject } from "../../../../lib/db";
import { sanitizeUrl } from "../../../../lib/validation";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const GET: APIRoute = async ({ locals }) => {
  if (!locals.adminUser) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  const projects = await getProjects(true);
  return new Response(JSON.stringify(projects), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  if (!locals.adminUser) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const title = String(body.title ?? "").trim();
  const id = slugify(String(body.id ?? title));
  if (!id || !title) {
    return new Response(JSON.stringify({ error: "Project title and slug are required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rawRepo = String(body.repoUrl ?? "").trim();
  const rawLive = String(body.liveUrl ?? "").trim();
  if (rawRepo && !sanitizeUrl(rawRepo, false)) {
    return new Response(JSON.stringify({ error: "Repo URL must use http:// or https://." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (rawLive && !sanitizeUrl(rawLive, false)) {
    return new Response(JSON.stringify({ error: "Live URL must use http:// or https://." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const tags = Array.isArray(body.tags)
    ? body.tags.map((t) => String(t).trim()).filter(Boolean)
    : String(body.tags ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

  const project = await upsertProject({
    id,
    title,
    year: String(body.year ?? new Date().getFullYear()).trim(),
    date: String(body.date ?? new Date().toISOString().slice(0, 10)).trim(),
    role: String(body.role ?? "Author").trim(),
    summary: String(body.summary ?? "").trim(),
    tags,
    featured: Boolean(body.featured),
    repoUrl: rawRepo || null,
    liveUrl: rawLive || null,
    draft: Boolean(body.draft),
    bodyMd: String(body.bodyMd ?? ""),
  });

  return new Response(JSON.stringify({ ok: true, project }), {
    status: 201,
    headers: { "Content-Type": "application/json" },
  });
};
