# Monochrome Editorial Portfolio & Dynamic CMS

A monochrome, Swiss-editorial developer portfolio built with **Astro 5 SSR** (`@astrojs/node`), **Archivo Variable**, **IBM Plex Mono**, and a built-in SQLite CMS (`/admin/`) protected by **Username + Password + Google Authenticator (TOTP 2FA)**.

---

## Requirements

- **Node.js**: `26.13.0` (pinned in `.nvmrc` and `package.json` `engines`, uses built-in `node:sqlite`)
- **npm**: `12.x` or compatible

---

## Environment Variables

Create a `.env` file (or configure in your host environment) using `.env.example` as a template:

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `TURSO_DATABASE_URL` | **Yes on Vercel** | Local `file:data/portfolio.db` | Your Turso `libsql://...` database URL. |
| `TURSO_AUTH_TOKEN` | **Yes on Vercel** | None | Read/write auth token for your Turso database. |
| `TOTP_ENCRYPTION_KEY` | **Yes** | None | 64-character hex string (or passphrase hashed to 32 bytes) used to encrypt TOTP secrets with `AES-256-GCM`. |
| `SETUP_TOKEN` | **Setup only** | None | Minimum 8-character secret required to access `/admin/setup/` and `POST /api/auth/setup/`. If missing, setup is disabled. Remove or unset after initial admin creation. |
| `SESSION_SECRET` | **Yes on Vercel** | Auto-generated locally | Secret used to HMAC-sign `HttpOnly` session cookies. |
| `TRUST_PROXY` | Behind proxy | `false` | Set to `true` on Vercel or behind a trusted reverse proxy (Nginx, Caddy, Cloudflare) so rate limiting reads the proxy-appended client IP (`X-Forwarded-For` last entry). |
| `PORTFOLIO_DB_PATH` | No (local only) | `data/portfolio.db` | Custom local SQLite path when `TURSO_DATABASE_URL` is not set. |
| `HOST` | No (Node only) | `127.0.0.1` | Bind address for standalone Node server. |
| `PORT` | No (Node only) | `4321` | Listening port for standalone Node server. |

---

## Local Development & First-Time Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Set `TOTP_ENCRYPTION_KEY` and `SETUP_TOKEN` in `.env` (or export them in your shell).
3. Build and start the server (or run `npm run dev`):
   ```bash
   npm run build
   npm run preview
   ```
4. Visit `/admin/setup/`, enter your `SETUP_TOKEN`, choose a username and password (minimum 10 characters), scan the QR code with **Google Authenticator**, and enter the 6-digit code.
5. **Save your 8 one-time recovery codes** shown after setup in a password manager.
6. Unset or remove `SETUP_TOKEN` from `.env` and restart the server.

---

## Deployment (Vercel + Turso)

This application uses `@astrojs/vercel` by default and connects to **Turso (`@libsql/client`)** for persistent storage across serverless functions.

1. Create a free database at [turso.tech](https://turso.tech) and copy `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
2. Import this repository into Vercel.
3. Add `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `TOTP_ENCRYPTION_KEY`, `SESSION_SECRET`, `SETUP_TOKEN`, and `TRUST_PROXY=true` in Vercel **Settings -> Environment Variables**.
4. Deploy, open `/admin/setup/` to enroll your admin user and Google Authenticator, save your 8 recovery codes, then remove `SETUP_TOKEN` and redeploy.

*(For local Node standalone testing, set `ASTRO_ADAPTER=node` during build.)*

---

## Backup & Restore

### Creating a Backup

Run the SQLite online backup script (safe while the server is running):

```bash
npm run db:backup
```

This creates a timestamped snapshot in `data/backups/portfolio-<timestamp>.db`.

### Restoring a Backup

1. Stop the running server process so no open SQLite handles remain.
2. Remove any existing WAL/SHM sidecar files if present:
   - `data/portfolio.db-wal`
   - `data/portfolio.db-shm`
3. Copy the backup file over `data/portfolio.db`:
   ```bash
   cp data/backups/portfolio-YYYY-MM-DDTHH-MM-SS-SSSZ.db data/portfolio.db
   ```
4. Start the server again (`npm run preview`).

---

## 2FA Recovery (Lost Phone)

You have two ways to recover access if you lose your authenticator device:

1. **Using One-Time Recovery Codes**:
   - Sign in at `/admin/login/` using your username, password, and one of your saved recovery codes (`XXXX-XXXX-XXXX`).
   - Open `/admin/security/`.
   - Under **Rotate Google Authenticator 2FA**, scan the new QR code, enter your current password, enter another unused recovery code in **Current Code or Recovery Code**, and enter the new 6-digit code from your new device.
   - Saving generates 8 fresh recovery codes and ends all other active sessions.

2. **Using the CLI Reset Command**:
   - Run on the server host:
     ```bash
     npm run admin:reset
     ```
   - Temporarily set `SETUP_TOKEN` in your environment, restart the server, visit `/admin/setup/` to enroll a new account and 2FA device, and then unset `SETUP_TOKEN`.

---

## Testing

Run the automated security and CMS test suite (tests logged-out refusals, `Cache-Control: no-store`, `SETUP_TOKEN`, TOTP replay rejection, session invalidation on password/2FA changes, login rate limiting, Markdown XSS sanitization, and database backup/restore):

```bash
npm run build
npm test
```
