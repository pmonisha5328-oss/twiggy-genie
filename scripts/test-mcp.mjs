const base = 'http://localhost:3000';

// 1. Mint token
const tokenRes = await fetch(`${base}/api/eval/token`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ diet: 'veg', allergens: ['peanut'], city: 'Bangalore', budget: 500 }),
});
const tokenJson = await tokenRes.json();
console.log('TOKEN:', tokenJson.token, 'USER:', tokenJson.user_id);
const token = tokenJson.token;

// 2. tools/list
const mcpRes = await fetch(`${base}/mcp`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'accept': 'application/json, text/event-stream',
    'authorization': `Bearer ${token}`,
  },
  body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
});
console.log('MCP STATUS:', mcpRes.status);
console.log('MCP BODY:', await mcpRes.text());