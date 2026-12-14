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
  brand: "NITISH S",
  brandSuffix: ".DEV",
  title: "nitishs.dev",
  role: "Engineering Student & Web Developer",
  location: "Chennai, TN",
  availability: "Open to internships, freelance web projects, and AI collaborations (nitiships14@gmail.com | +91 6369393673)",
  description:
    "Portfolio of Nitish S: B.E. Computer Science & Engineering student in Chennai building web applications, software, and AI-driven solutions.",
  heroEyebrow: "SOFTWARE DESIGN, WEB & AI / CHENNAI, TN",
  heroHeadline: "Building practical software and web systems.",
  heroSubcopy:
    "Engineering student with hands-on experience in web development, software design, and award-winning AI-driven innovation. Turning ideas into scalable, usable applications.",
  heroPrimaryCtaLabel: "View Projects ->",
  heroPrimaryCtaHref: "/projects/",
  heroSecondaryCtaLabel: "About & Resume",
  heroSecondaryCtaHref: "/about/",
  featuredLabel: "Featured Work",
  selectedWorkLabel: "Projects & Milestones",
  capabilitiesLabel: "Technical Focus",
  capabilitiesSubLabel: "[ Core Areas ]",
  aboutHeading: "Nitish S: Engineering Student & Developer",
  aboutBioParagraphs: [
    "Results-driven Computer Science and Engineering student at Tagore Engineering College (Class of 2029) based in Chennai, TN, with hands-on experience in web development, software design, and AI-driven innovation.",
    "Proven ability to transform ideas into practical solutions through freelance portfolio development, national hackathons, and technical internships. Reach out via nitiships14@gmail.com or +91 6369393673.",
  ],
  experienceLabel: "Experience & Education",
  experienceSubLabel: "[ Career & Academic Index ]",
  copyrightOwner: "NITISH S",
  footerColophon: "Chennai, TN / Built with Astro + IBM Plex Mono",
  nav: [
    { href: "/projects/", label: "Work", key: "W" },
    { href: "/about/", label: "About", key: "A" },
  ],
  tickerItems: [
    { key: "LOCATION", value: "CHENNAI, TN" },
    { key: "DEGREE", value: "B.E. CSE (2029)" },
    { key: "STACK", value: "PYTHON / JAVA / C++ / JS" },
    { key: "AWARD", value: "2ND PRIZE VIT CHENNAI" },
    { key: "STATUS", value: "OPEN TO INTERNSHIPS" },
  ],
  capabilities: [
    {
      ref: "01",
      title: "Web Development",
      detail:
        "Designing and shipping responsive portfolio websites, project galleries, and interactive frontends using JavaScript, HTML, and CSS.",
    },
    {
      ref: "02",
      title: "Software & AI Innovation",
      detail:
        "Building practical solutions in Python, Java, C++, and C, including AI-driven tools for educational quality and accessibility.",
    },
    {
      ref: "03",
      title: "Cloud, IoT & Embedded",
      detail:
        "Certified in NPTEL Cloud Computing, IIT Madras Electronics & Embedded Systems, and hands-on Robotics and IoT internships.",
    },
  ],
  experience: [
    {
      period: "JUL 2026 - NOW",
      role: "Freelance Portfolio Website Developer",
      company: "Freelance Web Development",
      focus: "Web",
      summary:
        "Designed and developed customized, responsive student portfolio websites with project galleries, contact forms, and performance testing.",
    },
    {
      period: "MAR 2026",
      role: "Idea-thon Participant & Project Creator",
      company: "VIT Chennai (Quality Week 2026)",
      focus: "AI / Innovation",
      summary:
        "Developed an AI-based solution for personalized learning support; won 2nd Prize (recognized by IQAC and School of Electrical Engineering).",
    },
    {
      period: "2025 - 2029",
      role: "B.E. Computer Science & Engineering",
      company: "Tagore Engineering College",
      focus: "Education",
      summary:
        "Undergraduate CSE student following Higher Secondary at Prince Matriculation Higher Secondary School (2025).",
    },
  ],
  coreStack: [
    { name: "Python", highlighted: true },
    { name: "Java", highlighted: true },
    { name: "C++", highlighted: true },
    { name: "JavaScript", highlighted: true },
    { name: "C", highlighted: false },
    { name: "HTML", highlighted: false },
    { name: "MySQL", highlighted: false },
    { name: "MongoDB", highlighted: false },
    { name: "Git", highlighted: false },
    { name: "VS Code", highlighted: false },
  ],
  socials: [
    { label: "GitHub", href: "https://github.com/Sargonitish" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/nitish-ping-perfect" },
    { label: "Portfolio", href: "http://nitishportfolio.xo.je/" },
  ],
};

const SEED_PROJECTS: Omit<ProjectRecord, "updatedAt">[] = [
  {
    id: "ai-quality-education",
    title: "AI for Quality Education: Personalized Learning Solution",
    year: "2026",
    date: "2026-03-15",
    role: "Project Creator",
    summary:
      "An AI-driven educational accessibility and personalized learning concept awarded 2nd Prize at VIT Chennai Quality Week 2026.",
    tags: ["ai", "python", "education", "research"],
    featured: true,
    repoUrl: "https://github.com/Sargonitish",
    liveUrl: null,
    draft: false,
    bodyMd: `## Overview

Developed an AI-based solution aimed at improving educational quality, accessibility, and personalized learning support for students. Presented to an expert panel during **Quality Week 2026** at **VIT Chennai**.

## Responsibilities

- Analyzed core challenges in student learning engagement and accessibility.
- Designed AI-driven features tailored for personalized learning support.
- Researched practical applications of AI in education and prepared full project documentation and presentation materials.

## Recognition & Impact

- **2nd Prize** in the Idea-thon: AI for Quality Education.
- Recognized by **IQAC** and the **School of Electrical Engineering**, VIT Chennai.`,
  },
  {
    id: "freelance-student-portfolios",
    title: "Student Portfolio Websites: Freelance Web Development",
    year: "2026",
    date: "2026-07-01",
    role: "Freelance Developer",
    summary:
      "Custom, responsive portfolio websites built for students to showcase academic projects, technical skills, and achievements.",
    tags: ["javascript", "html", "web", "ui"],
    featured: false,
    repoUrl: "https://github.com/Sargonitish",
    liveUrl: "http://nitishportfolio.xo.je/",
    draft: false,
    bodyMd: `## Overview

Designed, customized, and delivered multiple portfolio websites for students to strengthen their online presence for internships and placement opportunities.

## Key Deliverables

- **Custom Layouts**: Tailored website structure and design to individual client requirements.
- **Interactive Features**: Integrated contact forms, project galleries, and social media links.
- **Quality & Maintenance**: Tested for performance, usability, and cross-browser compatibility, with ongoing updates based on client feedback.`,
  },
  {
    id: "robotics-iot-embedded",
    title: "Robotics, IoT & Embedded Systems Foundations",
    year: "2026",
    date: "2026-02-10",
    role: "Intern & Certified",
    summary:
      "Hands-on Robotics, IoT, and Future Frontiers internships at St. Joseph's Institute of Technology paired with IIT Madras electronics certifications.",
    tags: ["iot", "robotics", "c", "embedded"],
    featured: false,
    repoUrl: null,
    liveUrl: null,
    draft: false,
    bodyMd: `## Internships

- **Robotics and IoT Internship**: St. Joseph's Institute of Technology.
- **Future Frontiers (The Science of Tomorrow) Internship**: St. Joseph's Institute of Technology.

## Certifications

- **Foundations of Electronics**: IIT Madras (Centre for Outreach and Digital Education), 2023.
- **Basics of Electronics and Embedded Systems**: IIT Madras, 2026.`,
  },
  {
    id: "competitions-certifications-log",
    title: "Competitions, CTFs & Cloud Certifications",
    year: "2026",
    date: "2026-01-20",
    role: "Participant & Certified",
    summary:
      "Index of technical symposiums, CTFs at VIT Chennai ACM, Kurukshetra'26 events, NPTEL Cloud Computing, and Pearson MePro Level 6.",
    tags: ["cloud", "ctf", "symposium", "certifications"],
    featured: false,
    repoUrl: "https://github.com/Sargonitish",
    liveUrl: null,
    draft: false,
    bodyMd: `## Certifications

- **NPTEL Cloud Computing Certification**: NPTEL
- **MePro Level 6 English Proficiency Program**: Pearson
- **Basics of Electronics and Embedded Systems**: IIT Madras (2026)
- **Foundations of Electronics**: IIT Madras CODE (2023)

## Competitions & Events

- **2nd Prize, Idea-thon: AI for Quality Education**: Quality Week 2026, VIT Chennai
- **Server Surfers CTF Competition**: VIT Chennai ACM Student Chapter
- **Kaspersky Interaction Protection Simulation (KIPS)**: VIT Chennai ACM Student Chapter
- **OSPC, Poster Making & Ultimate Line Tracer**: Kurukshetra'26, College of Engineering Guindy
- **ZORPHIX Techno-Management Symposium**: Chennai Institute of Technology
- **Tehnisys Web Application**: Sai Ram Engineering College
- **Ideathon & Futuristic Expo 2K26**: Tagore Engineering College`,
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
    const hasSettings = await client.execute("SELECT value FROM site_settings WHERE key = 'main'");
    let isLegacyPlaceholder = false;
    if (hasSettings.rows.length === 0) {
      await client.execute({
        sql: "INSERT OR IGNORE INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)",
        args: ["main", JSON.stringify(DEFAULT_SITE_SETTINGS), now],
      });
    } else {
      try {
        const parsed = JSON.parse(String(hasSettings.rows[0]?.value ?? "{}"));
        if (parsed.brand === "ALEX MERCER") {
          isLegacyPlaceholder = true;
          await client.execute({
            sql: "UPDATE site_settings SET value = ?, updated_at = ? WHERE key = 'main'",
            args: [JSON.stringify(DEFAULT_SITE_SETTINGS), now],
          });
        }
      } catch {
        // ignore parse errors
      }
    }

    if (isLegacyPlaceholder) {
      await client.execute(
        "DELETE FROM projects WHERE id IN ('distributed-kv-store', 'neural-search-cli', 'realtime-telemetry-ui', 'static-site-compiler')",
      );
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
