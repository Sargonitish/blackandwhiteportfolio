import type { APIRoute } from "astro";
import { deleteProject, getProjectById, upsertProject } from "../../../../lib/db";
import { sanitizeUrl } from "../../../../lib/validation";

export const PUT: APIRoute = async ({ params, request, locals }) => {
  if (!locals.adminUser) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const id = String(params.id ?? "").trim();
  if (!id) {
    return new Response(JSON.stringify({ error: "Project ID required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const existing = await getProjectById(id, true);
  if (!existing) {
    return new Response(JSON.stringify({ error: "Project not found." }), {
      status: 404,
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
    title: String(body.title ?? existing.title).trim(),
    year: String(body.year ?? existing.year).trim(),
    date: String(body.date ?? existing.date).trim(),
    role: String(body.role ?? existing.role).trim(),
    summary: String(body.summary ?? existing.summary).trim(),
    tags,
    featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
    repoUrl: rawRepo || null,
    liveUrl: rawLive || null,
    draft: body.draft !== undefined ? Boolean(body.draft) : existing.draft,
    bodyMd: body.bodyMd !== undefined ? String(body.bodyMd) : existing.bodyMd,
  });

  return new Response(JSON.stringify({ ok: true, project }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (!locals.adminUser) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const id = String(params.id ?? "").trim();
  if (!id) {
    return new Response(JSON.stringify({ error: "Project ID required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const deleted = await deleteProject(id);
  if (!deleted) {
    return new Response(JSON.stringify({ error: "Project not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
