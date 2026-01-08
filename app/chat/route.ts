import { createOpenAI, openai } from '@ai-sdk/openai';
import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from 'ai';

import { buildMcpToolSet } from '@/lib/server/mcpToolsAdapter';
import { ensureToolsCache, getOrCreateClient, getToolsCache } from '@/lib/server/mcpClient';
import { getInputHeaders, getRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';
export const maxDuration = 30;

const OPENROUTER_BASE_URL = 'https://openrouter.apify.actor/api/v1';
const OPENROUTER_DEFAULT_MODEL = 'anthropic/claude-haiku-4.5';
const OPENROUTER_API_KEY_PLACEHOLDER = 'no-key-required-but-must-not-be-empty';
const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';

const resolveOpenRouterModel = (modelName?: string) => {
  if (modelName && modelName.includes('/')) {
    return modelName;
  }
  if (modelName) {
    console.warn(
      `Model "${modelName}" is not an OpenRouter model id. Falling back to ${OPENROUTER_DEFAULT_MODEL}.`
    );
  }
  return OPENROUTER_DEFAULT_MODEL;
};

const getOpenRouterProvider = () => {
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    throw new Error('Missing APIFY_TOKEN for OpenRouter proxy.');
  }
  return createOpenAI({
    baseURL: OPENROUTER_BASE_URL,
    apiKey: OPENROUTER_API_KEY_PLACEHOLDER,
    headers: {
      Authorization: `Bearer ${token}`,
    },
    name: 'openrouter',
  });
};

const resolveOpenAIModel = (modelName?: string) => {
  if (modelName && modelName.startsWith('openai/')) {
    return modelName.split('/')[1] ?? OPENAI_DEFAULT_MODEL;
  }
  return OPENAI_DEFAULT_MODEL;
};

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

  if (!Array.isArray(messages)) {
    return new Response('Missing "messages" array.', { status: 400 });
  }

  try {
    const settings = await getRuntimeSettings();
    const headers = await getInputHeaders();
    const hasApifyToken = Boolean(process.env.APIFY_TOKEN);
    await ensureToolsCache(settings, headers);
    const mcpClient = await getOrCreateClient(settings, headers);
    const tools = buildMcpToolSet({
      client: mcpClient,
      tools: getToolsCache(),
      timeoutMs: settings.toolCallTimeoutSec * 1000,
      enabledTools: Array.isArray(enabledTools) ? enabledTools : null,
    });
    const requestedModel =
      typeof model === 'string' && model ? model : settings.modelName;
    const modelId = hasApifyToken
      ? resolveOpenRouterModel(requestedModel)
      : resolveOpenAIModel(requestedModel);

    const result = streamText({
      model: hasApifyToken
        ? getOpenRouterProvider().chat(modelId)
        : openai(modelId),
      messages: await convertToModelMessages(messages),
      system: settings.systemPrompt,
      maxOutputTokens: settings.modelMaxOutputTokens,
      tools,
      stopWhen: stepCountIs(settings.maxNumberOfToolCallsPerQuery),
      onError: async (error) => {
        console.error(
          '[mcp] AI SDK chat error',
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : { error }
        );
      },
    });

    return result.toUIMessageStreamResponse({
      sendSources: true,
      sendReasoning: true,
    });
  } catch (error) {
    console.error('[mcp] MCP chat request failed.', {
      error,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return new Response(
      error instanceof Error ? error.message : 'MCP chat request failed.',
      { status: 500 }
    );
  }
}
