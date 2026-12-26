import { NextRequest } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db/index';
import { users, orders } from '@/db/schema';

const ORDER_FLOW = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const token =
    req.nextUrl.searchParams.get('token') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
    '';

  if (!token) return new Response('Unauthorized', { status: 401 });

  const uRows = await db.select().from(users).where(eq(users.token, token)).limit(1);
  const user = uRows[0];
  if (!user) return new Response('Unauthorized', { status: 401 });

  const oRows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.userId, user.id)))
    .limit(1);
  let current = oRows[0];
  if (!current) return new Response('Order not found', { status: 404 });

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      req.signal.addEventListener('abort', () => {
        closed = true;
      });

      try {
        send({ order_id: current.id, status: current.status, initial: true });

        while (
          !closed &&
          current &&
          !['DELIVERED', 'CANCELLED'].includes(current.status)
        ) {
          await new Promise(r => setTimeout(r, 4000));
          if (closed) break;

          const idx = ORDER_FLOW.indexOf(current.status as any);
          if (idx >= 0 && idx < ORDER_FLOW.length - 1) {
            const next = ORDER_FLOW[idx + 1];
            await db.update(orders).set({ status: next }).where(eq(orders.id, current.id));
            send({
              order_id: current.id,
              status: next,
              previous_status: current.status,
            });
            current = { ...current, status: next };
          } else {
            break;
          }
        }
      } catch (e: any) {
        send({ error: String(e?.message || e) });
      } finally {
        if (!closed) {
          closed = true;
          controller.close();
        }
      }
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
    },
  });
}