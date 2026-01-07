import { createMCPClient } from "@ai-sdk/mcp";

const MCP_SERVER_URL = "https://mcp.apify.com";

type McpToolAnnotations = {
  title?: string;
  icon?: string;
  iconUrl?: string;
};

type McpToolListItem = {
  name: string;
  annotations?: McpToolAnnotations;
  _meta?: Record<string, unknown>;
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
    const { tools } = await (client as {
      listTools: () => Promise<McpListToolsResult>;
    }).listTools();
    console.info(`[mcp] Loaded ${tools.length} MCP tools.`);

    const normalized = tools.map((tool) => {
      const metaIcon =
        typeof tool._meta === "object" && tool._meta
          ? (tool._meta as Record<string, unknown>).icon ??
            (tool._meta as Record<string, unknown>).iconUrl
          : undefined;
      const icon =
        tool.annotations?.icon ??
        tool.annotations?.iconUrl ??
        (typeof metaIcon === "string" ? metaIcon : undefined);

      return {
        name: tool.name,
        title: tool.annotations?.title ?? tool.name,
        iconUrl: typeof icon === "string" ? icon : undefined,
      };
    });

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
