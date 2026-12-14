# Multi-Project Linux VPS Deployment Guide

## Coexistence Design
This project is configured to coexist safely alongside other independent applications on the same Linux VPS:
- **Unique Compose project:** `system-design-lab` (`infrastructure/compose/compose.yaml`)
- **Unique internal network:** `system_design_lab_internal`
- **No public ports 80/443:** `compose.prod.yaml` attaches only to an external `shared_proxy` network; a single host/shared Nginx proxy routes `codetoscale.dev` → `system_design_lab_web:8080`.
- **Non-root, read-only container:** `nginxinc/nginx-unprivileged:1.27-alpine` with `read_only: true`, `no-new-privileges:true`, `256M` memory limit, and `10m × 3` log rotation.

## Build & Local Preview
```bash
docker compose -f infrastructure/compose/compose.yaml -f infrastructure/compose/compose.local.yaml up --build -d
```

## Production Promotion & Rollback
1. Build and push an immutable image digest from CI (`ghcr.io/namht-labs/system-design-lab-web@sha256:...`).
2. Update `SDL_WEB_IMAGE` in the server's runtime environment file (never commit production env files).
3. Validate configuration:
   ```bash
   docker compose -f infrastructure/compose/compose.yaml -f infrastructure/compose/compose.prod.yaml config
   ```
4. Deploy with explicit operator authorization:
   ```bash
   docker compose -f infrastructure/compose/compose.yaml -f infrastructure/compose/compose.prod.yaml up -d
   ```
5. **Rollback:** Revert `SDL_WEB_IMAGE` to the previous verified SHA-256 digest and re-run `up -d`.
