import { createMCPClient } from "@ai-sdk/mcp";

const MCP_SERVER_URL = "https://mcp.apify.com";

type McpToolAnnotations = {
  title?: string;
};

type McpToolListItem = {
  name: string;
  annotations?: McpToolAnnotations;
};

type McpListToolsResult = {
  tools: McpToolListItem[];
};

export async function GET() {
  const token = process.env.APIFY_TOKEN;

  if (!token) {
    console.warn("[mcp] Missing APIFY_TOKEN for /api/tools.");
    return new Response(
      JSON.stringify({ error: "Missing APIFY_TOKEN.", tools: [] }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  console.info("[mcp] Connecting to MCP server for tool list.");
  const client = await createMCPClient({
    transport: {
      type: "http",
      url: MCP_SERVER_URL,
      headers: { Authorization: `Bearer ${token}` },
    },
  });

  try {
    const { tools } = (await (client as unknown as {
      listTools: () => Promise<McpListToolsResult>;
    }).listTools()) as McpListToolsResult;
    console.info(`[mcp] Loaded ${tools.length} MCP tools.`);

    const normalized = tools.map((tool) => ({
      name: tool.name,
      title: tool.annotations?.title ?? tool.name,
    }));

    return new Response(JSON.stringify({ tools: normalized }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[mcp] Failed to load tools.", error);
    return new Response(
      JSON.stringify({ error: "Failed to load tools.", tools: [] }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  } finally {
    await client.close();
    console.info("[mcp] MCP client closed after /api/tools.");
  }
}
