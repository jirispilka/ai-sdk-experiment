import { jsonSchema } from 'ai';
import type { JSONValue, ToolSet } from 'ai';
import type { ToolResultOutput } from '@ai-sdk/provider-utils';
import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { CompatibilityCallToolResultSchema } from '@modelcontextprotocol/sdk/types.js';
import type { CallToolResult, ListToolsResult } from '@modelcontextprotocol/sdk/types.js';

type McpToolDescriptor = {
  name: string;
  description?: string;
  inputSchema?: unknown;
  input_schema?: unknown;
};

const EMPTY_SCHEMA = { type: 'object', properties: {}, additionalProperties: true };

const getInputSchema = (tool: McpToolDescriptor) =>
  tool.inputSchema ?? tool.input_schema ?? EMPTY_SCHEMA;

const contentToText = (content: Array<{ type: string; text?: string }>) => {
  const textParts = content
    .filter((part) => part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text);
  if (textParts.length > 0) {
    return textParts.join('\n');
  }
  return JSON.stringify(content, null, 2);
};

const toDataString = (data: unknown): string => {
  if (typeof data === 'string') {
    return data;
  }
  if (data instanceof Uint8Array) {
    return Buffer.from(data).toString('base64');
  }
  if (data instanceof ArrayBuffer) {
    return Buffer.from(data).toString('base64');
  }
  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer).toString('base64');
  }
  return JSON.stringify(data ?? '');
};

const toToolResultOutput = (result: CallToolResult): ToolResultOutput => {
  if (result.structuredContent !== undefined) {
    const structuredContent = result.structuredContent as JSONValue;
    return result.isError
      ? { type: 'error-json', value: structuredContent }
      : { type: 'json', value: structuredContent };
  }

  const content = Array.isArray(result.content) ? result.content : [];
  if (content.length === 0) {
    return result.isError
      ? { type: 'error-text', value: 'Tool returned an empty error result.' }
      : { type: 'text', value: '' };
  }

  const mappedContent = content.map((part) => {
    if (part.type === 'text') {
      return { type: 'text' as const, text: part.text ?? '' };
    }
    if (part.type === 'image') {
      return {
        type: 'media' as const,
        data: toDataString(part.data),
        mediaType: part.mimeType ?? 'application/octet-stream',
      };
    }
    if (part.type === 'audio') {
      return {
        type: 'file-data' as const,
        data: toDataString(part.data),
        mediaType: part.mimeType ?? 'application/octet-stream',
      };
    }
    if (part.type === 'resource') {
      const resource = part.resource as {
        uri?: string;
        text?: string;
        blob?: unknown;
        mimeType?: string;
      };
      if (typeof resource.text === 'string') {
        return { type: 'text' as const, text: resource.text };
      }
      if (resource.blob !== undefined) {
        return {
          type: 'file-data' as const,
          data: toDataString(resource.blob),
          mediaType: resource.mimeType ?? 'application/octet-stream',
        };
      }
      return { type: 'file-url' as const, url: resource.uri ?? '' };
    }
    return { type: 'text' as const, text: JSON.stringify(part) };
  });

  if (result.isError) {
    return { type: 'error-text', value: contentToText(content as Array<{ type: string; text?: string }>) };
  }
  return { type: 'content', value: mappedContent };
};

type ToolSetOptions = {
  client: Client;
  tools: McpToolDescriptor[] | ListToolsResult['tools'];
  timeoutMs?: number;
  enabledTools?: string[] | null;
};

export const buildMcpToolSet = ({
  client,
  tools,
  timeoutMs,
  enabledTools,
}: ToolSetOptions): ToolSet => {
  const enabledSet =
    enabledTools && enabledTools.length > 0 ? new Set(enabledTools) : null;
  const entries = tools
    .filter((tool) => (enabledSet ? enabledSet.has(tool.name) : true))
    .map((tool) => {
      const toolEntry = {
        description: tool.description,
        inputSchema: jsonSchema(getInputSchema(tool as McpToolDescriptor)),
        execute: async (args: Record<string, unknown>) => {
          const options = timeoutMs ? { timeout: timeoutMs } : undefined;
          const result = await client.callTool(
            { name: tool.name, arguments: args },
            CompatibilityCallToolResultSchema,
            options
          );
          return toToolResultOutput(result as CallToolResult);
        },
      } as unknown as ToolSet[string];

      return [tool.name, toolEntry] as const;
    });

  return Object.fromEntries(entries) as ToolSet;
};
