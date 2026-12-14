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
| `TOTP_ENCRYPTION_KEY` | **Yes** | None | 64-character hex string (or passphrase hashed to 32 bytes) used to encrypt TOTP secrets with `AES-256-GCM`. |
| `SETUP_TOKEN` | **Setup only** | None | Minimum 8-character secret required to access `/admin/setup/` and `POST /api/auth/setup/`. If missing, setup is disabled. Remove or unset after initial admin creation. |
| `SESSION_SECRET` | Recommended | Auto-generated in `data/.session_secret` | Secret used to HMAC-sign `HttpOnly` session cookies. Set an explicit random string in production. |
| `TRUST_PROXY` | Behind proxy | `false` | Set to `true` (or `1`) only when running behind a trusted reverse proxy (Nginx, Caddy, Cloudflare) so rate limiting reads `X-Forwarded-For` / `X-Real-IP` / `CF-Connecting-IP` safely. |
| `PORTFOLIO_DB_PATH` | No | `data/portfolio.db` | Custom filesystem path for the SQLite database file. |
| `HOST` | No | `127.0.0.1` | Bind address for `node dist/server/entry.mjs`. |
| `PORT` | No | `4321` | Listening port for `node dist/server/entry.mjs`. |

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

## Deployment (Node Standalone + Reverse Proxy)

This application uses `@astrojs/node` in `standalone` mode and stores state in a local SQLite database (`data/portfolio.db`).

1. Deploy to any host with a persistent disk (VPS, Railway, Render, Fly.io, or Docker).
2. Mount a persistent volume at `/app/data` (or point `PORTFOLIO_DB_PATH` to your persistent mount).
3. Build and run:
   ```bash
   npm ci
   npm run build
   HOST=0.0.0.0 PORT=4321 node dist/server/entry.mjs
   ```
4. Terminate TLS (HTTPS) in front of the Node server using Nginx, Caddy, or a platform load balancer, and set `TRUST_PROXY=true`. **Important**: Configure your reverse proxy to **overwrite** (not append to) `X-Forwarded-For` with the true client address (for example, `proxy_set_header X-Forwarded-For $remote_addr;` in Nginx) so clients cannot spoof `X-Forwarded-For`.
5. Astro's `security.checkOrigin: true` is enabled; ensure your reverse proxy forwards the `Host` and `Origin` headers accurately.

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
