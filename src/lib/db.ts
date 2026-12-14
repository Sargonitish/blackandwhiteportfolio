import fs from "node:fs";
import path from "node:path";
import type { Client } from "@libsql/client";
import { getCached, invalidatePublicCache, setCached } from "./cache";
import { sanitizeUrl } from "./validation";

export interface NavItem {
  href: string;
  label: string;
  key: string;
}

export interface TickerItem {
  key: string;
  value: string;
}

export interface CapabilityItem {
  ref: string;
  title: string;
  detail: string;
}

export interface ExperienceItem {
  period: string;
  role: string;
  company: string;
  focus: string;
  summary: string;
}

export interface StackItem {
  name: string;
  highlighted: boolean;
}

export interface SocialItem {
  label: string;
  href: string;
}

export interface SiteSettings {
  brand: string;
  brandSuffix: string;
  title: string;
  role: string;
  location: string;
  availability: string;
  description: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubcopy: string;
  heroPrimaryCtaLabel: string;
  heroPrimaryCtaHref: string;
  heroSecondaryCtaLabel: string;
  heroSecondaryCtaHref: string;
  featuredLabel: string;
  selectedWorkLabel: string;
  capabilitiesLabel: string;
  capabilitiesSubLabel: string;
  aboutHeading: string;
  aboutBioParagraphs: string[];
  experienceLabel: string;
  experienceSubLabel: string;
  copyrightOwner: string;
  footerColophon: string;
  nav: NavItem[];
  tickerItems: TickerItem[];
  capabilities: CapabilityItem[];
  experience: ExperienceItem[];
  coreStack: StackItem[];
  socials: SocialItem[];
}

export interface ProjectRecord {
  id: string;
  title: string;
  year: string;
  date: string;
  role: string;
  summary: string;
  tags: string[];
  featured: boolean;
  repoUrl: string | null;
  liveUrl: string | null;
  draft: boolean;
  bodyMd: string;
  updatedAt: string;
}

export interface AdminUserRecord {
  id: number;
  username: string;
  passwordHash: string;
  totpSecretEnc: string;
  totpEnabled: boolean;
  createdAt: string;
}

export interface RecoveryCodeRecord {
  id: number;
  userId: number;
  codeHash: string;
  usedAt: string | null;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brand: "ALEX MERCER",
  brandSuffix: ".DEV",
  title: "alexmercer.dev",
  role: "Systems & Product Engineer",
  location: "San Francisco, CA",
  availability: "Available for select engineering work",
  description:
    "Portfolio of Alex Mercer: systems engineering, developer tooling, distributed storage, and minimal web interfaces.",
  heroEyebrow: "SYSTEMS & PRODUCT ENGINEERING / SAN FRANCISCO",
  heroHeadline: "Building fast, legible software systems.",
  heroSubcopy:
    "I design and ship distributed backends, developer tools, and monochrome web interfaces that stay fast under load and easy to reason about.",
  heroPrimaryCtaLabel: "View Projects ->",
  heroPrimaryCtaHref: "/projects/",
  heroSecondaryCtaLabel: "About & Contact",
  heroSecondaryCtaHref: "/about/",
  featuredLabel: "Featured Project",
  selectedWorkLabel: "Selected Work",
  capabilitiesLabel: "Capabilities",
  capabilitiesSubLabel: "[ Core Disciplines ]",
  aboutHeading: "Systems & Product Engineer",
  aboutBioParagraphs: [
    "I build reliable backend systems, developer tools, and uncluttered web interfaces. My work prioritizes predictable latency, readable architecture, and minimal runtime overhead.",
    "Available for select engineering work. Feel free to reach out or inspect my open-source repositories below.",
  ],
  experienceLabel: "Experience",
  experienceSubLabel: "[ Career Index ]",
  copyrightOwner: "ALEX MERCER",
  footerColophon: "Built with Astro / Archivo + IBM Plex Mono",
  nav: [
    { href: "/projects/", label: "Work", key: "W" },
    { href: "/about/", label: "About", key: "A" },
  ],
  tickerItems: [
    { key: "FOCUS", value: "DISTRIBUTED SYSTEMS" },
    { key: "STACK", value: "GO / RUST / TYPESCRIPT" },
    { key: "STATUS", value: "OPEN TO COLLABORATION" },
    { key: "LOCATION", value: "SAN FRANCISCO" },
    { key: "METHOD", value: "MEASURE FIRST" },
  ],
  capabilities: [
    {
      ref: "01",
      title: "Backend & Storage",
      detail:
        "Consensus protocols, log-structured storage engines, and low-latency RPC services in Go and Rust.",
    },
    {
      ref: "02",
      title: "Developer Tooling",
      detail:
        "Fast CLIs, static analyzers, local-first search indexes, and deterministic build pipelines.",
    },
    {
      ref: "03",
      title: "Interface Architecture",
      detail:
        "Keyboard-first web applications, token-driven design systems, and accessible data-dense views.",
    },
  ],
  experience: [
    {
      period: "2024 - PRESENT",
      role: "Senior Systems Engineer",
      company: "Northstar Compute",
      focus: "Engineering",
      summary: "Led storage engine replication and cluster observability tooling.",
    },
    {
      period: "2022 - 2024",
      role: "Software Engineer",
      company: "Vektor Labs",
      focus: "Engineering",
      summary: "Built real-time telemetry ingestion and TypeScript SDKs.",
    },
    {
      period: "2020 - 2022",
      role: "Backend Engineer",
      company: "Gridline Systems",
      focus: "Engineering",
      summary: "Maintained high-throughput API gateways and internal deployment CLIs.",
    },
  ],
  coreStack: [
    { name: "Go", highlighted: true },
    { name: "Rust", highlighted: true },
    { name: "TypeScript", highlighted: true },
    { name: "Astro", highlighted: false },
    { name: "PostgreSQL", highlighted: false },
    { name: "Linux", highlighted: false },
    { name: "Docker", highlighted: false },
    { name: "WebSockets", highlighted: false },
  ],
  socials: [
    { label: "GitHub", href: "https://github.com/example" },
    { label: "LinkedIn", href: "https://linkedin.com/in/example" },
    { label: "X", href: "https://x.com/example" },
    { label: "Contact", href: "https://example.dev/contact" },
  ],
};

const SEED_PROJECTS: Omit<ProjectRecord, "updatedAt">[] = [
  {
    id: "distributed-kv-store",
    title: "RaftKV: Embedded Distributed Key-Value Store",
    year: "2026",
    date: "2026-08-14",
    role: "Lead Author",
    summary:
      "A linearizable key-value engine in Go implementing Raft consensus, log compaction, and zero-copy WAL snapshots.",
    tags: ["go", "distributed-systems", "raft", "storage"],
    featured: true,
    repoUrl: "https://github.com/example/raftkv",
    liveUrl: null,
    draft: false,
    bodyMd: `## Overview

RaftKV is a compact, embeddable key-value store designed for services that need strong consistency without operating an external coordination cluster. Each node persists state to a write-ahead log (WAL) with CRC32 framing and periodic snapshot compaction.

## Architecture

1. **Consensus Layer**: Implements leader election, pre-vote extensions to avoid disruptive rejoins, and pipelined \`AppendEntries\` RPCs.
2. **Storage Engine**: Uses an in-memory B-tree index backed by an append-only segment file for predictable tail latency.
3. **Read Path**: Supports linearizable reads via \`ReadIndex\` heartbeats, avoiding disk writes on read-heavy workloads.

## Benchmarks

Tested across a 3-node local cluster with 256-byte payloads:

| Operation | Throughput | p99 Latency |
| --- | --- | --- |
| Sequential Write | 48,200 ops/s | 2.4 ms |
| Linearizable Read | 112,000 ops/s | 0.9 ms |
| Snapshot Recovery (1M keys) | 1.8 s | N/A |

## Key Takeaways

Separating transport framing from the state machine made deterministic simulation testing straightforward. Every network partition scenario in the test suite runs in-memory in under four seconds.`,
  },
  {
    id: "neural-search-cli",
    title: "Sift: Local Semantic Code Search CLI",
    year: "2026",
    date: "2026-05-02",
    role: "Creator",
    summary:
      "A single-binary Rust CLI that indexes repositories with tree-sitter and hybrid BM25 + quantized vector scoring.",
    tags: ["rust", "cli", "search", "tree-sitter"],
    featured: false,
    repoUrl: "https://github.com/example/sift",
    liveUrl: null,
    draft: false,
    bodyMd: `## Problem

Searching unfamiliar codebases with literal regex falls short when symbol names differ from domain concepts. Cloud-hosted code search tools solve this, but introduce latency and privacy trade-offs.

## Solution

Sift parses source files locally using \`tree-sitter\` to extract function, struct, and module boundaries rather than naive fixed-size line chunks. It combines:

- **Exact & fuzzy BM25** over identifiers and comments
- **Int8-quantized embeddings** stored in a memory-mapped index
- **Reciprocal Rank Fusion** to merge lexical and semantic results in under 25 ms

## Usage

\`\`\`bash
sift index .
sift query "retry backoff on connection reset"
\`\`\`

The resulting index occupies roughly 12% of the raw repository size and updates incrementally via file modification timestamps.`,
  },
  {
    id: "realtime-telemetry-ui",
    title: "PulseGrid: High-Density Telemetry Viewer",
    year: "2025",
    date: "2025-11-18",
    role: "Frontend & Protocol",
    summary:
      "A browser-based observability console rendering 60fps WebSocket metric streams on HTML5 Canvas without DOM bloat.",
    tags: ["typescript", "canvas", "websockets", "ui"],
    featured: false,
    repoUrl: "https://github.com/example/pulsegrid",
    liveUrl: "https://example.dev/pulsegrid",
    draft: false,
    bodyMd: `## Overview

Traditional dashboard libraries struggle when displaying dozens of live 100 ms metric streams simultaneously. PulseGrid replaces SVG chart nodes with a custom 2D Canvas renderer and ring-buffer state store.

## Engineering Details

- **Ring Buffers**: Pre-allocated \`Float64Array\` buffers prevent garbage-collection pauses during continuous streaming.
- **Binary Framing**: Metrics arrive over WebSockets as packed binary frames, cutting payload overhead by 68% compared to JSON.
- **Keyboard Navigation**: Full vim-style pane switching, scrub cursor, and time-window zooming without touching the mouse.`,
  },
  {
    id: "static-site-compiler",
    title: "Monolith: Zero-Config Static Site Compiler",
    year: "2025",
    date: "2025-07-09",
    role: "Author",
    summary:
      "A minimal Markdown-to-HTML compiler with content hashing, RSS generation, and sub-second incremental rebuilds.",
    tags: ["typescript", "compiler", "markdown", "web"],
    featured: false,
    repoUrl: "https://github.com/example/monolith",
    liveUrl: null,
    draft: false,
    bodyMd: `## Motivation

Built as an exercise in keeping static publishing pipelines small, inspectable, and free of complex plugin graphs.

## Features

- **Incremental Graph**: Tracks template-to-content dependencies so editing one post rebuilds only that route and its index.
- **Strict Typography**: Automatically normalizes code blocks, lazy-loads images, and generates clean semantic HTML.
- **Zero Runtime JS**: Outputs pure HTML and CSS unless a page explicitly opts into an interactive island.`,
  },
];

let clientInstance: Client | null = null;
let initializedTarget: string | null = null;
let initPromise: Promise<void> | null = null;

function resolveDbConfig(): { target: string; authToken?: string; isRemote: boolean } {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  if (tursoUrl) {
    return {
      target: tursoUrl,
      authToken: process.env.TURSO_AUTH_TOKEN?.trim(),
      isRemote: true,
    };
  }
  if (process.env.VERCEL) {
    throw new Error("TURSO_DATABASE_URL is missing in Vercel Environment Variables.");
  }
  const localPath =
    process.env.PORTFOLIO_DB_PATH || path.join(process.cwd(), "data", "portfolio.db");
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  return { target: `file:${localPath}`, isRemote: false };
}

async function getDb(): Promise<Client> {
  const cfg = resolveDbConfig();
  if (initializedTarget === cfg.target && initPromise) {
    await initPromise;
    return clientInstance!;
  }

  if (clientInstance) {
    clientInstance.close();
    clientInstance = null;
    initPromise = null;
  }

  initializedTarget = cfg.target;
  initPromise = (async () => {
    const { createClient } = cfg.isRemote
      ? await import("@libsql/client/web")
      : await import("@libsql/client");

    const client = createClient({
      url: cfg.target,
      authToken: cfg.authToken,
    });
    clientInstance = client;

    await client.execute("PRAGMA foreign_keys = ON;");
    await client.executeMultiple(`
      CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        year TEXT NOT NULL,
        date TEXT NOT NULL,
        role TEXT NOT NULL,
        summary TEXT NOT NULL,
        tags TEXT NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        repo_url TEXT,
        live_url TEXT,
        draft INTEGER NOT NULL DEFAULT 0,
        body_md TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        totp_secret_enc TEXT NOT NULL,
        totp_enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY(user_id) REFERENCES admin_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS recovery_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        code_hash TEXT NOT NULL,
        used_at TEXT,
        FOREIGN KEY(user_id) REFERENCES admin_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS used_totp_codes (
        user_id INTEGER NOT NULL,
        time_step INTEGER NOT NULL,
        code TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        PRIMARY KEY(user_id, time_step, code),
        FOREIGN KEY(user_id) REFERENCES admin_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_failures (
        username TEXT PRIMARY KEY,
        failures INTEGER NOT NULL,
        last_attempt_at INTEGER NOT NULL
      );
    `);

    const now = new Date().toISOString();
    const hasSettings = await client.execute("SELECT 1 FROM site_settings WHERE key = 'main'");
    if (hasSettings.rows.length === 0) {
      await client.execute({
        sql: "INSERT OR IGNORE INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)",
        args: ["main", JSON.stringify(DEFAULT_SITE_SETTINGS), now],
      });
    }

    const projectCount = await client.execute("SELECT COUNT(*) as c FROM projects");
    if (Number(projectCount.rows[0]?.c ?? 0) === 0) {
      for (const p of SEED_PROJECTS) {
        await client.execute({
          sql: `INSERT OR IGNORE INTO projects (
            id, title, year, date, role, summary, tags, featured, repo_url, live_url, draft, body_md, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            p.id,
            p.title,
            p.year,
            p.date,
            p.role,
            p.summary,
            JSON.stringify(p.tags),
            p.featured ? 1 : 0,
            p.repoUrl,
            p.liveUrl,
            p.draft ? 1 : 0,
            p.bodyMd,
            now,
          ],
        });
      }
    }
  })();

  await initPromise;
  return clientInstance!;
}

function mapProjectRow(row: Record<string, unknown>): ProjectRecord {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(String(row.tags ?? "[]"));
    if (Array.isArray(parsed)) tags = parsed.map(String);
  } catch {
    tags = [];
  }

  return {
    id: String(row.id),
    title: String(row.title),
    year: String(row.year),
    date: String(row.date),
    role: String(row.role),
    summary: String(row.summary),
    tags,
    featured: Boolean(row.featured),
    repoUrl: row.repo_url ? String(row.repo_url) : null,
    liveUrl: row.live_url ? String(row.live_url) : null,
    draft: Boolean(row.draft),
    bodyMd: String(row.body_md),
    updatedAt: String(row.updated_at),
  };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const cached = getCached<SiteSettings>("site_settings");
  if (cached) return cached;

  const db = await getDb();
  const res = await db.execute("SELECT value FROM site_settings WHERE key = 'main'");
  const row = res.rows[0] as unknown as { value?: string } | undefined;
  const parsed = row?.value
    ? { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(String(row.value)) }
    : DEFAULT_SITE_SETTINGS;

  setCached("site_settings", parsed);
  return parsed;
}

export async function saveSiteSettings(next: SiteSettings): Promise<SiteSettings> {
  const sanitized: SiteSettings = {
    ...DEFAULT_SITE_SETTINGS,
    ...next,
    heroPrimaryCtaHref: sanitizeUrl(next.heroPrimaryCtaHref, true) ?? "/projects/",
    heroSecondaryCtaHref: sanitizeUrl(next.heroSecondaryCtaHref, true) ?? "/about/",
    nav: (next.nav ?? [])
      .map((item) => ({
        href: sanitizeUrl(item.href, true) ?? "/",
        label: String(item.label ?? "").trim(),
        key: String(item.key ?? "").trim().slice(0, 1).toUpperCase(),
      }))
      .filter((item) => item.label && item.key),
    socials: (next.socials ?? [])
      .map((s) => {
        const href = sanitizeUrl(s.href, false);
        return href ? { label: String(s.label ?? "").trim(), href } : null;
      })
      .filter((s): s is SocialItem => Boolean(s && s.label)),
  };

  const db = await getDb();
  const now = new Date().toISOString();
  await db.execute({
    sql: "INSERT INTO site_settings (key, value, updated_at) VALUES ('main', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    args: [JSON.stringify(sanitized), now],
  });

  invalidatePublicCache();
  return sanitized;
}

export async function getProjects(includeDrafts = false): Promise<ProjectRecord[]> {
  const cacheKey = includeDrafts ? "projects_all" : "projects_published";
  if (!includeDrafts) {
    const cached = getCached<ProjectRecord[]>(cacheKey);
    if (cached) return cached;
  }

  const db = await getDb();
  const sql = includeDrafts
    ? "SELECT * FROM projects ORDER BY date DESC, updated_at DESC"
    : "SELECT * FROM projects WHERE draft = 0 ORDER BY date DESC, updated_at DESC";
  const res = await db.execute(sql);
  const mapped = res.rows.map((r) => mapProjectRow(r as unknown as Record<string, unknown>));

  if (!includeDrafts) {
    setCached(cacheKey, mapped);
  }
  return mapped;
}

export async function getProjectById(
  id: string,
  includeDrafts = false,
): Promise<ProjectRecord | null> {
  if (!includeDrafts) {
    const cached = getCached<ProjectRecord | null>(`project:${id}`);
    if (cached !== undefined) return cached;
  }

  const db = await getDb();
  const sql = includeDrafts
    ? "SELECT * FROM projects WHERE id = ?"
    : "SELECT * FROM projects WHERE id = ? AND draft = 0";
  const res = await db.execute({ sql, args: [id] });
  const row = res.rows[0] as unknown as Record<string, unknown> | undefined;
  const mapped = row ? mapProjectRow(row) : null;

  if (!includeDrafts) {
    setCached(`project:${id}`, mapped);
  }
  return mapped;
}

export async function upsertProject(
  input: Omit<ProjectRecord, "updatedAt">,
): Promise<ProjectRecord> {
  const db = await getDb();
  const now = new Date().toISOString();

  if (input.featured) {
    await db.execute({
      sql: "UPDATE projects SET featured = 0 WHERE id != ?",
      args: [input.id],
    });
  }

  const repoUrl = sanitizeUrl(input.repoUrl, false);
  const liveUrl = sanitizeUrl(input.liveUrl, false);

  await db.execute({
    sql: `INSERT INTO projects (
      id, title, year, date, role, summary, tags, featured, repo_url, live_url, draft, body_md, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      year = excluded.year,
      date = excluded.date,
      role = excluded.role,
      summary = excluded.summary,
      tags = excluded.tags,
      featured = excluded.featured,
      repo_url = excluded.repo_url,
      live_url = excluded.live_url,
      draft = excluded.draft,
      body_md = excluded.body_md,
      updated_at = excluded.updated_at`,
    args: [
      input.id,
      input.title,
      input.year,
      input.date,
      input.role,
      input.summary,
      JSON.stringify(input.tags),
      input.featured ? 1 : 0,
      repoUrl,
      liveUrl,
      input.draft ? 1 : 0,
      input.bodyMd,
      now,
    ],
  });

  invalidatePublicCache();
  return {
    ...input,
    repoUrl,
    liveUrl,
    updatedAt: now,
  };
}

export async function deleteProject(id: string): Promise<boolean> {
  const db = await getDb();
  const res = await db.execute({ sql: "DELETE FROM projects WHERE id = ?", args: [id] });
  invalidatePublicCache();
  return res.rowsAffected > 0;
}

export async function hasAdminUser(): Promise<boolean> {
  const db = await getDb();
  const res = await db.execute("SELECT COUNT(*) as c FROM admin_users");
  return Number(res.rows[0]?.c ?? 0) > 0;
}

export async function getAdminByUsername(username: string): Promise<AdminUserRecord | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT * FROM admin_users WHERE username = ?",
    args: [username],
  });
  const row = res.rows[0] as unknown as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    username: String(row.username),
    passwordHash: String(row.password_hash),
    totpSecretEnc: String(row.totp_secret_enc),
    totpEnabled: Boolean(row.totp_enabled),
    createdAt: String(row.created_at),
  };
}

export async function getAdminById(id: number): Promise<AdminUserRecord | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT * FROM admin_users WHERE id = ?",
    args: [id],
  });
  const row = res.rows[0] as unknown as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    username: String(row.username),
    passwordHash: String(row.password_hash),
    totpSecretEnc: String(row.totp_secret_enc),
    totpEnabled: Boolean(row.totp_enabled),
    createdAt: String(row.created_at),
  };
}

export async function createAdminUser(
  username: string,
  passwordHash: string,
  totpSecretEnc: string,
  recoveryHashes: string[],
): Promise<number> {
  const db = await getDb();
  const now = new Date().toISOString();
  const tx = await db.transaction("write");
  try {
    const existing = await tx.execute("SELECT COUNT(*) as c FROM admin_users");
    if (Number(existing.rows[0]?.c ?? 0) > 0) {
      throw new Error("Admin user already exists");
    }
    const res = await tx.execute({
      sql: "INSERT INTO admin_users (username, password_hash, totp_secret_enc, totp_enabled, created_at) VALUES (?, ?, ?, 1, ?)",
      args: [username, passwordHash, totpSecretEnc, now],
    });
    const userId = Number(res.lastInsertRowid);
    for (const hash of recoveryHashes) {
      await tx.execute({
        sql: "INSERT INTO recovery_codes (user_id, code_hash, used_at) VALUES (?, ?, NULL)",
        args: [userId, hash],
      });
    }
    await tx.commit();
    return userId;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function updateAdminPassword(
  userId: number,
  passwordHash: string,
  keepSessionId?: string,
): Promise<void> {
  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    await tx.execute({
      sql: "UPDATE admin_users SET password_hash = ? WHERE id = ?",
      args: [passwordHash, userId],
    });
    if (keepSessionId) {
      await tx.execute({
        sql: "DELETE FROM sessions WHERE user_id = ? AND id != ?",
        args: [userId, keepSessionId],
      });
    } else {
      await tx.execute({
        sql: "DELETE FROM sessions WHERE user_id = ?",
        args: [userId],
      });
    }
    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function updateAdminTotp(
  userId: number,
  totpSecretEnc: string,
  recoveryHashes: string[],
  keepSessionId?: string,
): Promise<void> {
  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    await tx.execute({
      sql: "UPDATE admin_users SET totp_secret_enc = ?, totp_enabled = 1 WHERE id = ?",
      args: [totpSecretEnc, userId],
    });
    await tx.execute({ sql: "DELETE FROM recovery_codes WHERE user_id = ?", args: [userId] });
    await tx.execute({ sql: "DELETE FROM used_totp_codes WHERE user_id = ?", args: [userId] });
    for (const hash of recoveryHashes) {
      await tx.execute({
        sql: "INSERT INTO recovery_codes (user_id, code_hash, used_at) VALUES (?, ?, NULL)",
        args: [userId, hash],
      });
    }
    if (keepSessionId) {
      await tx.execute({
        sql: "DELETE FROM sessions WHERE user_id = ? AND id != ?",
        args: [userId, keepSessionId],
      });
    } else {
      await tx.execute({
        sql: "DELETE FROM sessions WHERE user_id = ?",
        args: [userId],
      });
    }
    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function createSession(
  sessionId: string,
  userId: number,
  expiresAtMs: number,
): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM sessions WHERE expires_at <= ?", args: [Date.now()] });
  await db.execute({
    sql: "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)",
    args: [sessionId, userId, expiresAtMs],
  });
}

export async function getSessionUser(sessionId: string): Promise<AdminUserRecord | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT u.* FROM sessions s
          JOIN admin_users u ON u.id = s.user_id
          WHERE s.id = ? AND s.expires_at > ?`,
    args: [sessionId, Date.now()],
  });
  const row = res.rows[0] as unknown as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    username: String(row.username),
    passwordHash: String(row.password_hash),
    totpSecretEnc: String(row.totp_secret_enc),
    totpEnabled: Boolean(row.totp_enabled),
    createdAt: String(row.created_at),
  };
}

export async function deleteSession(sessionId: string): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM sessions WHERE id = ?", args: [sessionId] });
}

export async function getUnusedRecoveryCodes(userId: number): Promise<RecoveryCodeRecord[]> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT * FROM recovery_codes WHERE user_id = ? AND used_at IS NULL",
    args: [userId],
  });
  return res.rows.map((r) => {
    const row = r as unknown as Record<string, unknown>;
    return {
      id: Number(row.id),
      userId: Number(row.user_id),
      codeHash: String(row.code_hash),
      usedAt: row.used_at ? String(row.used_at) : null,
    };
  });
}

export async function markRecoveryCodeUsed(codeId: number): Promise<boolean> {
  const db = await getDb();
  const res = await db.execute({
    sql: "UPDATE recovery_codes SET used_at = ? WHERE id = ? AND used_at IS NULL",
    args: [new Date().toISOString(), codeId],
  });
  return res.rowsAffected > 0;
}

export async function recordUsedTotpCode(
  userId: number,
  timeStep: number,
  code: string,
  expiresAtMs: number,
): Promise<boolean> {
  const db = await getDb();
  await db.execute({
    sql: "DELETE FROM used_totp_codes WHERE expires_at <= ?",
    args: [Date.now()],
  });
  try {
    await db.execute({
      sql: "INSERT INTO used_totp_codes (user_id, time_step, code, expires_at) VALUES (?, ?, ?, ?)",
      args: [userId, timeStep, code, expiresAtMs],
    });
    return true;
  } catch {
    return false;
  }
}

export async function checkDbRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const db = await getDb();
  const now = Date.now();
  const res = await db.execute({
    sql: "SELECT count, reset_at FROM rate_limits WHERE key = ?",
    args: [key],
  });
  const row = res.rows[0] as unknown as { count?: number; reset_at?: number } | undefined;

  if (!row || now > Number(row.reset_at)) {
    await db.execute({
      sql: "INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at",
      args: [key, now + windowMs],
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const count = Number(row.count);
  const resetAt = Number(row.reset_at);
  if (count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
    };
  }

  await db.execute({
    sql: "UPDATE rate_limits SET count = count + 1 WHERE key = ?",
    args: [key],
  });
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function resetDbRateLimit(key: string): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM rate_limits WHERE key = ?", args: [key] });
}

export async function getDbUserFailure(
  username: string,
): Promise<{ failures: number; lastAttemptAt: number } | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT failures, last_attempt_at FROM user_failures WHERE username = ?",
    args: [username],
  });
  const row = res.rows[0] as unknown as
    | { failures?: number; last_attempt_at?: number }
    | undefined;
  if (!row) return null;
  return {
    failures: Number(row.failures),
    lastAttemptAt: Number(row.last_attempt_at),
  };
}

export async function recordDbUserFailure(username: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  const existing = await getDbUserFailure(username);
  if (!existing || now - existing.lastAttemptAt > 15 * 60_000) {
    await db.execute({
      sql: "INSERT INTO user_failures (username, failures, last_attempt_at) VALUES (?, 1, ?) ON CONFLICT(username) DO UPDATE SET failures = 1, last_attempt_at = excluded.last_attempt_at",
      args: [username, now],
    });
    return;
  }
  await db.execute({
    sql: "UPDATE user_failures SET failures = failures + 1, last_attempt_at = ? WHERE username = ?",
    args: [now, username],
  });
}

export async function clearDbUserFailure(username: string): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM user_failures WHERE username = ?", args: [username] });
}
