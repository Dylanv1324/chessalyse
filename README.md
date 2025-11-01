# WintrBetter

WintrBetter is a production-ready, self-hostable chess analysis platform. Drop a PGN, queue it for Stockfish-powered evaluation, stream the job's lifecycle in real time, and publish a shareable report complete with eval charts and PDF exports.

## Stack Overview

- **Frontend**: Next.js 14 App Router, Tailwind CSS, shadcn-inspired primitives.
- **API**: Fastify + Prisma + BullMQ, Zod validation, WebSocket progress fan-out.
- **Worker**: BullMQ processor, Stockfish UCI integration, PDF export via `@react-pdf/renderer`, MinIO uploads.
- **Data**: Postgres (analysis metadata), Redis (queues + pub/sub), MinIO (report artifacts).
- **Reverse proxy**: Nginx fronted by Cloudflare (Full strict TLS, WS, caching).

## Directory Layout

```
.
|-- apps/
|  |-- web        # Next.js frontend
|  |-- api        # Fastify REST + WS
|  `-- worker     # BullMQ Stockfish processor
|-- packages/
|  |-- shared     # Types + Zod schemas
|  `-- engine     # Stockfish wrapper + PGN analysis
|-- ops/nginx     # Nginx config
`-- docker-compose.yml
```

## Prerequisites

- Ubuntu 22.04 LTS host with shell access.
- Docker Engine >= 24 and Docker Compose plugin.
- `pnpm` (v9) for local development: `corepack enable && corepack prepare pnpm@9 --activate`.
- Cloudflare account (orange-cloud proxy) with a zone pointing at your server.
- Stockfish binary at `/usr/local/bin/stockfish` in the worker image (already expected); replace path in `.env` if custom.

## Local Development

1. **Bootstrap**  
   ```bash
   pnpm install
   pnpm -w dev # starts Next + API
   pnpm -w worker # start worker separately
   ```

2. **Database**  
   ```bash
   pnpm -w migrate
   pnpm -w seed
   ```

3. **Run tests & type checks**  
   ```bash
   pnpm -w typecheck
   pnpm -w test
   ```

4. **Stockfish**  
   Ensure Stockfish is installed locally (`brew install stockfish` or `apt install stockfish`) and adjust `STOCKFISH_PATH` accordingly for dev runs.

## Production Setup (Ubuntu 22.04)

1. **Install Docker**  
   ```bash
   sudo apt-get update
   sudo apt-get install -y ca-certificates curl gnupg
   sudo install -m 0755 -d /etc/apt/keyrings
   curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
   echo \
     "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
     $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
   sudo apt-get update
   sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
   sudo systemctl enable --now docker
   ```

2. **Obtain TLS certs**  
   - Use Cloudflare Origin Certificates (Full strict) or Let's Encrypt (`certbot certonly --standalone -d yourdomain.com`).
   - Place `fullchain.pem` and `privkey.pem` under `ops/nginx/certs/`.

3. **Environment**  
   - Copy `.env.example` to `.env`, adjust secrets, domain, email SMTP creds, MinIO public URL, and Stockfish path if needed.
   - For Cloudflare, set DNS A record to your server (orange cloud) and enable WebSockets + HTTP/2 in dashboard.

4. **Bring up the stack**  
   ```bash
   docker compose up -d --build
   docker compose logs -f api worker nginx
   ```

5. **Seed sample data**  
   ```bash
   docker compose exec api pnpm --filter @wintrbetter/api db:migrate
   docker compose exec api pnpm --filter @wintrbetter/api db:seed
   ```

6. **Smoke tests**  
   - Navigate to `https://yourdomain.com`.
   - Submit the bundled sample PGN; confirm WebSocket progress.
   - After completion, ensure the report page renders and PDF download works.
   - Verify `https://yourdomain.com/api/readyz` returns `{ status: "ready" }`.

## Cloudflare Checklist

- SSL/TLS mode **Full (strict)**.
- Enable Always Use HTTPS + HTTP/2 + WebSockets.
- Add a WAF rate-limit rule (`/api/analyze`, e.g., 10 req/min/IP).
- Schedule monthly check to sync Cloudflare IP ranges (see `nginx.conf`).

## Operations & Observability

- `docker compose logs -f api worker nginx` - aggregate logs (Fastify + worker via pino).
- Health endpoints: `/healthz` (liveness), `/readyz` (DB + Redis readiness).
- MinIO console at `https://yourdomain.com:9001` (if exposed/allowed) for artifact inspection.
- To rotate secrets, update `.env` and run `docker compose up -d --build`.

## Troubleshooting

- **WebSocket fails**: Confirm Cloudflare WS enabled; check `Upgrade` headers in Nginx logs.
- **Body oversized**: adjust `client_max_body_size` in Nginx and `serverActions` limit if PGNs exceed 10 MB.
- **Stockfish missing**: ensure `STOCKFISH_PATH` points to a valid binary accessible inside the worker container.
- **PDF missing**: check MinIO bucket permissions; `minio-create-bucket` service sets anonymous download.

## Command Cheatsheet

```
pnpm -w install
pnpm -w dev
pnpm -w worker
pnpm -w migrate && pnpm -w seed
docker compose up -d --build
docker compose logs -f api worker nginx
pnpm -w typecheck && pnpm -w test
```

## Acceptance Checklist

- [ ] HTTPS green lock via Cloudflare Full (strict).
- [ ] PGN submission returns job ID; WebSocket progress visible.
- [ ] Report displays eval graph + move labels; share link works anonymously.
- [ ] PDF export downloads from MinIO and matches report summary.
- [ ] `/api/analyze` rate limiting enforced (429 when exceeded).
- [ ] `/healthz` and `/readyz` healthy; logs structured JSON.
- [ ] GitHub Actions CI green (`pnpm` install -> typecheck -> lint -> test -> build).




