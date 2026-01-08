import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {
  LoggingMessageNotificationSchema,
  ToolListChangedNotificationSchema,
} from '@modelcontextprotocol/sdk/types.js';
import type {
  ListToolsResult,
  LoggingMessageNotification,
} from '@modelcontextprotocol/sdk/types.js';

import type { RuntimeSettings } from './types';

type ToolCacheEntry = {
  name: string;
  description?: string;
  input_schema?: unknown;
  title?: string;
};

let client: Client | null = null;
let toolsCache: ToolCacheEntry[] = [];
let lastConfigKey: string | null = null;

const updateToolsCache = (listTools: ListToolsResult) => {
  toolsCache = listTools.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema,
    title: tool.annotations?.title,
  }));
};

const handleNotification = (notification: LoggingMessageNotification) => {
  console.debug(
    `Notification received: ${notification.params.level} - ${notification.params.data}`
  );
};

const buildConfigKey = (settings: RuntimeSettings, headers: Record<string, string>) =>
  `${settings.mcpTransportType}:${settings.mcpUrl}:${JSON.stringify(headers)}`;

const createClient = async (
  settings: RuntimeSettings,
  headers: Record<string, string>
) => {
  const mcpClient = new Client(
    { name: 'apify-mcp-client', version: '1.0.0' },
    { capabilities: {} }
  );

  const transport = new StreamableHTTPClientTransport(new URL(settings.mcpUrl), {
    requestInit: { headers: headers || undefined },
  });

  await mcpClient.connect(transport);
  updateToolsCache(await mcpClient.listTools());

  mcpClient.setNotificationHandler(LoggingMessageNotificationSchema, (notification) => {
    handleNotification(notification);
  });

  mcpClient.setNotificationHandler(ToolListChangedNotificationSchema, async () => {
    console.debug('Received tools list changed, refreshing cache.');
    updateToolsCache(await mcpClient.listTools());
  });

  return mcpClient;
};

export const getOrCreateClient = async (
  settings: RuntimeSettings,
  headers: Record<string, string>
) => {
  const configKey = buildConfigKey(settings, headers);
  if (!client || configKey !== lastConfigKey) {
    if (client) {
      try {
        await client.close();
      } catch (error) {
        console.warn('Error closing MCP client.', error);
      }
    }
    client = await createClient(settings, headers);
    lastConfigKey = configKey;
  }
  return client;
};

export const resetClient = async () => {
  if (client) {
    try {
      await client.close();
    } catch (error) {
      console.warn('Error closing MCP client.', error);
    }
  }
  client = null;
  toolsCache = [];
  lastConfigKey = null;
};

export const ensureToolsCache = async (
  settings: RuntimeSettings,
  headers: Record<string, string>
) => {
  const mcpClient = await getOrCreateClient(settings, headers);
  if (toolsCache.length === 0) {
    updateToolsCache(await mcpClient.listTools());
  }
};

export const getToolsCache = () => toolsCache;
