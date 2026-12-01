# Instructions for Codex / AI coding assistants

Project Hub is a **new, standalone product**. The current architecture is a local React/Vite preview + Node.js Local Agent + MCP STDIO bridge for Codex; ChatGPT embedded UI is a planned milestone, not yet implemented.

## Priorities

1. Do not execute arbitrary shell commands received from ChatGPT, Codex, or the browser.
2. Do not expand `roots` automatically; user explicitly configures authorized roots in `.local/config.json`.
3. Validate canonical/real paths before any filesystem access. Consider Windows junctions/reparse points and case folding.
4. The only executable action initially is `node` running a pre-registered JS file under the project directory. Do not relax this without explicit user review.
5. Use `runId -> child process handle` for stop operations; never accept arbitrary PID from clients.
6. Do not print or commit `.local/agent-token`, credentials, `.env`, SQLite DB or runtime logs.
7. Add regression tests before modifying security or process behavior.
8. Do not modify, format, install dependencies into, or build arbitrary scanned business projects during MVP validation.
9. Use disposable fixture projects for integration and Windows E2E tests.
10. Do not claim ChatGPT integration until MCP Apps UI resource + secure connection have been installed and E2E verified.

## Initial checks

- `npm test` (Node built-in, no dependency installation needed)
- `npm install` (once on development machine with registry access)
- `npm run typecheck`
- `npm run build`

## Current task

See `docs/roadmap.md`. Start by validating Windows process-tree termination and Vite build; then implement durable SQLite and the official MCP Apps UI, always preserving the security boundaries.