export type McpTransportType = 'sse' | 'http' | 'http-streamable-json-response';

export type Input = {
  modelName: string;
  headers: Record<string, string>;
  maxNumberOfToolCallsPerQuery: number;
  modelMaxOutputTokens: number;
  /**
   * @deprecated Use mcpUrl instead.
   */
  mcpSseUrl: string;
  mcpUrl: string;
  mcpTransportType: McpTransportType;
  systemPrompt: string;
  toolCallTimeoutSec: number;
  telemetry?: boolean;
};

export type StandbyInput = Input & {
  /**
   * @deprecated Use mcpUrl instead.
   */
  mcpSseUrl: string;
  mcpUrl: string;
  headers: string | Record<string, string>;
};

export type RuntimeSettings = {
  mcpUrl: string;
  mcpTransportType: McpTransportType;
  systemPrompt: string;
  modelName: string;
  modelMaxOutputTokens: number;
  maxNumberOfToolCallsPerQuery: number;
  toolCallTimeoutSec: number;
};
