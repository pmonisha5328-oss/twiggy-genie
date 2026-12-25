export type McpToolResult = { isError: boolean; data: any };

export async function callMcpTool(
  origin: string,
  token: string,
  name: string,
  args: Record<string, any> = {}
): Promise<McpToolResult> {
  const res = await fetch(`${origin}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });

  const json = await res.json();
  const text = json?.result?.content?.[0]?.text ?? '';
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { isError: !!json?.result?.isError, data };
}