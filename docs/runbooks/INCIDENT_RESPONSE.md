# Incident Response Runbook

## 1. Static Site Unavailable (502 / 503)
1. Check container health: `docker ps --filter name=system_design_lab_web` and `docker logs --tail 100 system_design_lab_web`.
2. Verify shared reverse-proxy network connectivity: `docker network inspect shared_proxy`.
3. If a recent release broke routing or assets, immediately roll back `SDL_WEB_IMAGE` to the previous verified SHA-256 digest and run `docker compose ... up -d`.

## 2. Local AI (Ollama) Offline or Hanging
- The application automatically degrades to deterministic rule-based interview turns and local load-test scoring when Ollama is unreachable or exceeds the `25s` timeout.
- Check local daemon status with `curl -fsS http://127.0.0.1:11434/api/tags` and confirm `OLLAMA_ORIGINS` allows the browser origin.

## 3. Corrupted Browser `localStorage` Drafts
- All storage helpers (`src/lib/storage.js`) catch malformed JSON and fall back cleanly to defaults.
- Users can export/restore System Design progress via the sidebar JSON Backup/Restore controls, or export/import Playground projects as versioned JSON.
