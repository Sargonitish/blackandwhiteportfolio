import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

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

  return sanitizeHtml(rawHtml, {
    allowedTags: [
      "h1",
      "h2",
      "h3",
      "h4",
      "p",
      "br",
      "hr",
      "ul",
      "ol",
      "li",
      "blockquote",
      "pre",
      "code",
      "strong",
      "em",
      "del",
      "a",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      code: ["class"],
    },
    allowedSchemes: ["http", "https"],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const safeHref = sanitizeUrl(attribs.href, true);
        if (!safeHref) {
          return { tagName: "span", attribs: {} };
        }
        const isExternal = safeHref.startsWith("http://") || safeHref.startsWith("https://");
        return {
          tagName,
          attribs: {
            href: safeHref,
            ...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {}),
          },
        };
      },
    },
  });
}
