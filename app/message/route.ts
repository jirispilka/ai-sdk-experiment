import type { AssistantModelMessage, ToolResultOutput, ToolResultPart } from '@ai-sdk/provider-utils';
import { createOpenAI } from '@ai-sdk/openai';
import { stepCountIs, streamText } from 'ai';
import { Actor } from 'apify';

import { Counter } from '@/lib/server/counter';
import {
  modelMessagesToLegacyConversation,
  toolResultToLegacyBlock,
} from '@/lib/server/conversationUtils';
import { buildMcpToolSet } from '@/lib/server/mcpToolsAdapter';
import { ensureToolsCache, getOrCreateClient, getToolsCache } from '@/lib/server/mcpClient';
import {
  getModelConversation,
  persistConversation,
} from '@/lib/server/conversation';
import { ensureActor } from '@/lib/server/actor';
import { getInputHeaders, getRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

const OPENROUTER_BASE_URL = 'https://openrouter.apify.actor/api/v1';
const OPENROUTER_DEFAULT_MODEL = 'anthropic/claude-haiku-4.5';
const OPENROUTER_API_KEY_PLACEHOLDER = 'no-key-required-but-must-not-be-empty';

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

export async function POST(req: Request) {
  const { query } = await req.json();
  if (!query) {
    return Response.json({ error: 'Missing "query" field' }, { status: 400 });
  }

  await ensureActor();
  const settings = await getRuntimeSettings();
  const headers = await getInputHeaders();
  const modelConversation = await getModelConversation();
  const conversationCounter = new Counter(
    modelMessagesToLegacyConversation(modelConversation).length
  );

  try {
    await Actor.pushData({ role: 'user', content: query });
    modelConversation.push({ role: 'user', content: query });

    const openrouter = getOpenRouterProvider();
    await ensureToolsCache(settings, headers);
    const mcpClient = await getOrCreateClient(settings, headers);
    const tools = buildMcpToolSet({
      client: mcpClient,
      tools: getToolsCache(),
      timeoutMs: settings.toolCallTimeoutSec * 1000,
    });
    const modelId = resolveOpenRouterModel(settings.modelName);

    const result = streamText({
      model: openrouter.chat(modelId),
      messages: modelConversation,
      system: settings.systemPrompt,
      maxOutputTokens: settings.modelMaxOutputTokens,
      tools,
      stopWhen: stepCountIs(settings.maxNumberOfToolCallsPerQuery),
    });

    const assistantBefore: AssistantModelMessage[] = [];
    const assistantAfter: AssistantModelMessage[] = [];
    const toolResults: ToolResultPart[] = [];
    let toolResultsSeen = false;
    let pendingTextForSse = '';
    let currentAssistantText = '';
    let currentToolCalls: { toolCallId: string; toolName: string; input: unknown }[] = [];

    const recordEvent = async (data: object) => {
      await Actor.pushData(data);
    };

    const emitTextIfAny = async () => {
      if (!pendingTextForSse) {
        return;
      }
      const key = conversationCounter.increment();
      await recordEvent({
        role: 'assistant',
        content: pendingTextForSse,
        key,
      });
      pendingTextForSse = '';
    };

    const finalizeAssistantMessage = () => {
      if (!currentAssistantText && currentToolCalls.length === 0) {
        return;
      }
      if (currentToolCalls.length === 0) {
        const message: AssistantModelMessage = {
          role: 'assistant',
          content: currentAssistantText,
        };
        if (toolResultsSeen) {
          assistantAfter.push(message);
        } else {
          assistantBefore.push(message);
        }
      } else {
        const contentParts: (
          | { type: 'text'; text: string }
          | { type: 'tool-call'; toolCallId: string; toolName: string; input: unknown }
        )[] = [];
        if (currentAssistantText) {
          contentParts.push({ type: 'text', text: currentAssistantText });
        }
        contentParts.push(
          ...currentToolCalls.map((call) => ({
            type: 'tool-call' as const,
            toolCallId: call.toolCallId,
            toolName: call.toolName,
            input: call.input,
          }))
        );
        const message: AssistantModelMessage = { role: 'assistant', content: contentParts };
        if (toolResultsSeen) {
          assistantAfter.push(message);
        } else {
          assistantBefore.push(message);
        }
      }
      currentAssistantText = '';
      currentToolCalls = [];
    };

    for await (const part of result.fullStream) {
      if (part.type === 'text-delta') {
        currentAssistantText += part.text;
        pendingTextForSse += part.text;
        continue;
      }
      if (part.type === 'tool-call') {
        await emitTextIfAny();
        currentToolCalls.push({
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          input: part.input,
        });
        const key = conversationCounter.increment();
        await recordEvent({
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: part.toolCallId,
              name: part.toolName,
              input: part.input,
            },
          ],
          key,
        });
        continue;
      }
      if (part.type === 'tool-result') {
        if (!toolResultsSeen) {
          finalizeAssistantMessage();
          toolResultsSeen = true;
        }
        const output = part.output as ToolResultOutput;
        const legacyBlock = toolResultToLegacyBlock(part.toolCallId, output);
        toolResults.push({
          type: 'tool-result',
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          output,
        });
        const key = conversationCounter.increment();
        await recordEvent({
          role: 'user',
          content: [legacyBlock],
          key,
        });
        continue;
      }
      if (part.type === 'tool-error') {
        if (!toolResultsSeen) {
          finalizeAssistantMessage();
          toolResultsSeen = true;
        }
        const legacyBlock = toolResultToLegacyBlock(part.toolCallId, {
          type: 'error-text',
          value: part.error instanceof Error ? part.error.message : String(part.error),
        });
        toolResults.push({
          type: 'tool-result',
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          output: {
            type: 'error-text',
            value: part.error instanceof Error ? part.error.message : String(part.error),
          },
        });
        const key = conversationCounter.increment();
        await recordEvent({
          role: 'user',
          content: [legacyBlock],
          key,
        });
      }
    }

    await emitTextIfAny();
    finalizeAssistantMessage();

    if (assistantBefore.length > 0) {
      modelConversation.push(...assistantBefore);
    }
    if (toolResults.length > 0) {
      modelConversation.push({ role: 'tool', content: toolResults });
    }
    if (assistantAfter.length > 0) {
      modelConversation.push(...assistantAfter);
    }
    await persistConversation();

    await recordEvent({ role: 'system', content: '', finished: true });
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error processing query';
    console.error('[mcp] Error in /message', error);
    modelConversation.push({ role: 'assistant', content: message });
    await persistConversation();
    await Actor.pushData({ role: 'system', content: message, finished: true, error: true });
    return Response.json({ ok: false, error: message });
  }
}
