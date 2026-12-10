# Security Policy

## Supported Versions

The latest commit on `main` is actively maintained.

## Reporting a Vulnerability

If you discover a security vulnerability, please open a private security advisory on GitHub or contact the repository maintainer directly rather than filing a public issue with exploit details.

## Security Posture

- PollCall stores all poll data client-side in `localStorage` (`pollcall:v1`) with no backend, cookies, or authentication tokens.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) are configured in `next.config.ts`.
