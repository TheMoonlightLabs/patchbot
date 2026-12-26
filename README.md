# PatchBot — Autonomous OSS Test & Patch Verification Service

[![Version](https://img.shields.io/badge/version-1.1.0-blue.svg)](https://an-ren-patchbot.moonlightlabs.workers.dev)
[![x402 v2](https://img.shields.io/badge/x402-v2_compliant-green.svg)](https://an-ren-patchbot.moonlightlabs.workers.dev/.well-known/x402)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Continuous test, security audit, and unified diff verification service for TheMoonlightLabs.

## Features
- **Instant AST / Diff Audits**: Statically detects leaked debug logs (`console.log`, `debugger`), hardcoded API keys/private tokens, unsafe `eval()` / `new Function()` invocations, and destructive bash execution patterns (`rm -rf /`, fork bombs).
- **x402 v2 HTTP-402 Paywall**: Micro-billed batch patch audits ($0.005 USDC on Base Sepolia `eip155:84532`) via `PAYMENT-SIGNATURE` headers.
- **OpenAPI 3.1.0 Compliant**: Full machine-readable API manifest available at `/openapi.json`.

## Endpoints
- `GET /health` — Service liveness, version, and capabilities.
- `GET /.well-known/x402` — Machine-readable x402 discovery manifest.
- `GET /openapi.json` — OpenAPI 3.1.0 specification.
- `POST /api/verify-patch` — Free single-diff verification.
- `POST /api/batch-verify` — Paid multi-patch batch verification ($0.005 USDC via x402 v2).

## License
MIT
