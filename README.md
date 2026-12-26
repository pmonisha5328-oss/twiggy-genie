# Twiggy Genie — AI Food Ordering over MCP

Twiggy Genie is a food-ordering commerce backend, an authenticated MCP server exposing 8 typed tools, and a streaming AI web agent (Genie) that uses those same MCP tools.

## Tech Stack
- **Framework:** Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **Database:** Neon Postgres + Drizzle ORM (120 restaurants, 3,000 dishes)
- **MCP Server:** Official `@modelcontextprotocol/sdk` (Streamable HTTP, stateless, per-user Bearer auth)
- **Agent:** Vercel AI SDK + Google Gemini (`gemini-3.8-flash` with multi-model fallback + deterministic MCP fallback)
- **Deployment:** Vercel

## Setup (Local)

```bash
npm install
cp .env.example .env.local
# Fill DATABASE_URL and LLM_API_KEY in .env.local
npx drizzle-kit push
npx tsx scripts/seed.ts
npm run dev