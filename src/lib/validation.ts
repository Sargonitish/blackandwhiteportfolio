import { marked } from "marked";
import xss from "xss";

const { FilterXSS, escapeAttrValue } = xss;

/**
 * Validates that a URL uses http: or https: (or a safe internal "/" path if allowRelative is true).
 * Returns null if the URL is invalid or uses a disallowed scheme.
 */
export function sanitizeUrl(raw: string | undefined | null, allowRelative = false): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const markdownSanitizer = new FilterXSS({
  whiteList: {
    h1: [],
    h2: [],
    h3: [],
    h4: [],
    p: [],
    br: [],
    hr: [],
    ul: [],
    ol: [],
    li: [],
    blockquote: [],
    pre: [],
    code: ["class"],
    strong: [],
    em: [],
    del: [],
    span: [],
    a: ["href", "target", "rel"],
    table: [],
    thead: [],
    tbody: [],
    tr: [],
    th: [],
    td: [],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style", "iframe", "object", "embed"],
  onTagAttr(tag, name, value) {
    if (tag === "a" && name === "href") {
      const safe = sanitizeUrl(value, true);
      if (!safe) return "";
      const isExternal = safe.startsWith("http://") || safe.startsWith("https://");
      if (isExternal) {
        return `href="${escapeAttrValue(safe)}" target="_blank" rel="noopener noreferrer"`;
      }
      return `href="${escapeAttrValue(safe)}"`;
    }
    if (tag === "a" && (name === "target" || name === "rel")) {
      return "";
    }
    if (tag === "code" && name === "class") {
      const clean = value.replace(/[^a-zA-Z0-9_-]/g, "");
      return clean ? `class="${clean}"` : "";
    }
    return "";
  },
});

/**
 * Renders Markdown and sanitizes the resulting HTML, permitting only http/https links.
 * Used identically for both public case studies and the /admin/ live preview.
 */
export function renderSafeMarkdown(markdown: string): string {
  const rawHtml = marked.parse(markdown, {
    async: false,
    gfm: true,
    breaks: false,
  }) as string;

  return markdownSanitizer.process(rawHtml);
}
