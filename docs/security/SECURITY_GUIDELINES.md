# Security Guidelines

1. **Zero Secrets in Repository or Client Bundles:** Static Next.js exports ship all `NEXT_PUBLIC_*` values to the browser. Never place API keys, passwords, or private tokens in `.env*` or source files.
2. **Bounded AI & TTS Network Calls:**
   - All Ollama calls go through `src/lib/ollamaClient.js` and `src/lib/interviewAi.js` with `AbortController` timeouts (`2.5s` probe, `25s` chat).
   - User-supplied TTS URLs in `/interview/` are validated by `validateLocalTtsUrl()` allowing only `http:`/`https:` loopback hosts (`127.0.0.1`, `localhost`, `[::1]`) with a `10s` timeout.
3. **Private Ollama Networking:** Never expose Ollama on `0.0.0.0` over the public internet. Use loopback (`127.0.0.1`) or an authenticated private tunnel (WireGuard/Tailscale).
4. **HTTP Security Headers:** Apply `infrastructure/nginx/codetoscale.conf.example` headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` scoped to self for camera/mic).
5. **Supply Chain Hygiene:** Dependencies are locked in `yarn.lock` (`yarn install --immutable`), CI actions are pinned to full commit SHAs with `permissions: { contents: read }`, and `.github/workflows/security-scan.yml` runs weekly production vulnerability audits.
