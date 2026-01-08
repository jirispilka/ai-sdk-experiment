MCP-powered chat UI built with Next.js and the Vercel AI SDK.

## Setup

Requirements:
- Node.js 18+
- `APIFY_TOKEN` env var for `https://mcp.apify.com`

Install deps:

```bash
npm install
```

Run dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Notes

- Tools are loaded from MCP and can be enabled/disabled in the prompt toolbar.
- The chat route streams responses with tool calls and results.

