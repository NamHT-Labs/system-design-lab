# Security Policy

## Supported Scope
Code to Scale is deployed as a static Next.js export (`out/`) with client-side browser persistence (`localStorage`) and optional local-loopback AI integrations (Ollama & local TTS).

## Security Controls
- **No Server Secrets in Client Bundles:** Never store API keys, database credentials, or private tokens in `NEXT_PUBLIC_*` variables or committed files.
- **Local TTS Allowlist:** Custom TTS endpoints in `/interview/` are restricted via `validateLocalTtsUrl()` to `http:` / `https:` loopback addresses (`127.0.0.1`, `localhost`, `[::1]`) with a 10-second `AbortController` timeout.
- **Ollama Timeouts & Private Network Access:** Ollama requests use bounded `AbortController` timeouts and default to `127.0.0.1:11434`. Never expose Ollama publicly without private authenticated networking (e.g., WireGuard/Tailscale).
- **Static Hosting Headers:** Use `infrastructure/nginx/codetoscale.conf.example` to enforce `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.

## Reporting a Vulnerability
Please report security issues privately to the repository maintainer via GitHub Security Advisories instead of opening a public issue.
