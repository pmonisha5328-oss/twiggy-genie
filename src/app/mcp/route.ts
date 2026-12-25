import type { NextRequest } from 'next/server';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { db } from '@/db/index';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { buildMcpServer } from '@/mcp/server';

async function handle(req: NextRequest) {
  const auth = req.headers.get('authorization');
  let user = null;
  let rowsCount = 0;

  if (auth) {
    const m = auth.match(/^Bearer\s+(.+)$/i);
    if (m) {
      const token = m[1].trim();
      const rows = await db.select().from(users).where(eq(users.token, token)).limit(1);
      rowsCount = rows.length;
      user = rows[0] ?? null;
    }
  }

  if (!user) {
    return new Response(
      JSON.stringify({
        error: 'UNAUTHORIZED',
        debug: { receivedAuth: auth, rowsCount },
      }),
      { status: 401, headers: { 'content-type': 'application/json' } }
    );
  }

  const server = buildMcpServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}

export async function GET() {
  return new Response(JSON.stringify({ error: 'USE_POST_FOR_STATELESS_MCP' }), {
    status: 405,
    headers: { 'content-type': 'application/json', allow: 'POST' },
  });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { allow: 'POST' } });
}