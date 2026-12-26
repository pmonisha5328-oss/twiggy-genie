# Architecture — Twiggy Genie

## System Diagram

```mermaid
flowchart LR
  U[Genie Web UI] -->|POST /api/chat| CHAT[Next.js Chat API]
  U -->|1-click demo / signup / login| AUTH[/api/auth/* & /api/eval/token/]
  E[MCP Client: Claude Desktop / Cursor / Inspector] -->|Bearer token POST /mcp| MCP[/mcp Streamable HTTP/]
  CHAT -->|tools| MCP
  MCP --> GR[Code Guardrails: diet, allergen, closed, confirmation]
  GR --> DB[(Neon Postgres)]
  CHAT --> LLM[Gemini Flash + deterministic fallback]