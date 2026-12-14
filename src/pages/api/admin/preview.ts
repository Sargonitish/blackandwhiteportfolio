import type { APIRoute } from "astro";
import { renderSafeMarkdown } from "../../../lib/validation";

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

  const html = renderSafeMarkdown(String(body.markdown ?? ""));
  return new Response(JSON.stringify({ html }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
