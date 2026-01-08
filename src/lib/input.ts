import { defaults, MISSING_PARAMETER_ERROR } from './const';
import type { Input, StandbyInput } from './types';

export function processInput(originalInput: Partial<Input> | Partial<StandbyInput>): Input {
  let { mcpTransportType } = originalInput;
  if (mcpTransportType === 'sse') {
    throw new Error('SSE transport is no longer supported. Use Streamable HTTP.');
  }
  if (mcpTransportType === 'http-streamable-json-response') {
    mcpTransportType = 'http';
  }

  const input = { ...defaults, ...originalInput, mcpTransportType } as StandbyInput;

  if (input.mcpSseUrl && !input.mcpUrl) {
    input.mcpUrl = input.mcpSseUrl;
  }
  if (!input.mcpUrl) {
    throw new Error(
      `MCP Server URL is not provided. ${MISSING_PARAMETER_ERROR}: 'mcpUrl'`
    );
  }

  if (input.mcpUrl.includes('/sse')) {
    throw new Error('SSE transport is no longer supported. Use a non-/sse MCP URL.');
  }
  input.mcpTransportType = 'http';

  if (!input.headers) {
    input.headers = {};
  }
  if (input.headers && typeof input.headers === 'string') {
    try {
      input.headers = JSON.parse(input.headers);
    } catch (error) {
      throw new Error(`Invalid JSON string in headers: ${(error as Error).message}`);
    }
  }

  if (
    typeof input.headers === 'object' &&
    !('Authorization' in input.headers) &&
    process.env.APIFY_TOKEN
  ) {
    input.headers = {
      ...input.headers,
      Authorization: `Bearer ${process.env.APIFY_TOKEN}`,
    };
  }

  if (!input.modelName) {
    throw new Error(`LLM model name is not provided. ${MISSING_PARAMETER_ERROR}: 'modelName'`);
  }

  const currentDate = new Date().toUTCString();
  const datePrompt = `\nCurrent date and UTC time ${currentDate}`;
  if (!input.systemPrompt.includes('Current date and UTC time')) {
    input.systemPrompt += datePrompt;
  }

  return input as Input;
}
