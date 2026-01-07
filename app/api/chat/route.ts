import { createMCPClient } from "@ai-sdk/mcp";
import { openai } from "@ai-sdk/openai";
import { convertToModelMessages, stepCountIs, streamText, UIMessage } from "ai";
// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

const MCP_SERVER_URL = "https://mcp.apify.com";

export async function POST(req: Request) {
  const {
    messages,
    model,
    enabledTools,
  }: {
    messages: UIMessage[];
    model?: string;
    enabledTools?: string[];
  } = await req.json();

  const token = process.env.APIFY_TOKEN;
  if (!token) {
    console.warn("[mcp] Missing APIFY_TOKEN for /api/chat.");
    return new Response("Missing APIFY_TOKEN.", { status: 500 });
  }

  const selectedModelId =
    typeof model === "string" && model.startsWith("openai/")
      ? (model.split("/")[1] ?? "gpt-4o-mini")
      : "gpt-4o-mini";

  const system =
    "You are a helpful assistant that can answer questions and help with tasks.";

  console.info("[mcp] Connecting to MCP server for chat.");
  // we need to check whether AI-SDK support all features!
  const client = await createMCPClient({
    transport: {
      type: "http",
      url: MCP_SERVER_URL,
      headers: { Authorization: `Bearer ${token}` },
    },
  });

  try {
    const tools = await client.tools();
    const enabledSet =
      enabledTools && enabledTools.length > 0
        ? new Set(enabledTools)
        : null;
    const filteredTools = enabledSet
      ? Object.fromEntries(
          Object.entries(tools).filter(([name]) => enabledSet.has(name))
        )
      : tools;

    const result = streamText({
      model: openai(selectedModelId),
      messages: await convertToModelMessages(messages),
      system,
      tools: filteredTools,
      stopWhen: stepCountIs(5),
      onFinish: async () => {
        await client.close();
        console.info("[mcp] MCP client closed after /api/chat.");
      },
      onError: async () => {
        await client.close();
        console.info("[mcp] MCP client closed after /api/chat error.");
      },
    });

    return result.toUIMessageStreamResponse({
      sendSources: true,
      sendReasoning: true,
    });
  } catch (error) {
    console.error("[mcp] MCP chat request failed.", error);
    await client.close();
    throw error;
  }
}
