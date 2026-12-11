# Security Policy

This repository contains **public API examples and OpenAPI documentation only**. It does not contain Cointronix production source code, private keys, or infrastructure configuration.

## Reporting a Security Issue

If you discover a security vulnerability in Cointronix (`cointronix.com` or `api.cointronix.com`) or in these examples, please report it privately to:

- **Email:** `support@cointronix.com` (subject: `[Security Report]`)

Please do **not** open a public GitHub issue for suspected security vulnerabilities.

## Handling API Keys

- Send your `X-API-Key` exclusively from your own backend server.
- Never place a Cointronix API key in client-side browser code, mobile applications, or public repositories.
- Always verify unsigned transaction payloads (`to`, `value`, calldata, and recipient) inside your own signing infrastructure before signing.
