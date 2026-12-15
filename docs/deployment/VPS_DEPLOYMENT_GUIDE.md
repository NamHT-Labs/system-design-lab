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

## GHCR publication

Run **Publish Docker Images** from `main`. It requires a successful push-triggered Container Integration run for the same commit. It publishes API, Web, and Flyway images tagged `sha-<commit>` for Linux amd64. Use the immutable image references from the workflow summary for production.

## Production setup

1. In GitHub **Settings → Environments**, configure `production` with **Required reviewers**, **Prevent self-review**, and deployments restricted to `main`. Disable administrator bypass where available. If the repository plan cannot enforce reviewers, keep deployment disabled.
2. Provision `~/system-design-lab-deploy` on the VPS for a dedicated SSH deployment account. Copy `compose.yaml` and `compose.prod.yaml` from this repo into that directory. Configure a private `.env` from the production example and ensure the external proxy network exists. On the VPS, ensure the deployment account can run Docker Compose v2 and `flock`, and has read access to the GHCR packages. For private packages, configure read-only GHCR credentials on the VPS.
3. Set production environment variables `VPS_HOST`, `VPS_USER`, and optionally `VPS_SSH_PORT`. Add environment secrets `VPS_SSH_KEY` and `VPS_KNOWN_HOSTS`. Verify the SSH host key independently before storing it.
4. Keep `VPS_DEPLOY_ENABLED` unset until the reviewer rule and VPS prerequisites are verified. Set it to `true` in the production environment only when deployment is authorized.

## Deploy and recover

Before approval, verify a recoverable database backup and use all three digests from the **same** successful publication. Run **Deploy VPS** manually from `main` with the three `sha256:…` values. After GitHub approval, the workflow pulls the images, runs and validates Flyway, starts API and Web, and checks API readiness and Playground from inside the containers. The server writes `.release.env` only after those checks pass.

For recovery, inspect the failed step first. Flyway may already have applied changes. A previous API/Web release is only safe with a compatible schema. For compatible application-only rollback, start the previous verified API/Web images with the current migration image and schema. For a database incident, follow the backup restoration or forward migration procedure separately. Keep release digests from the GitHub run summaries.
