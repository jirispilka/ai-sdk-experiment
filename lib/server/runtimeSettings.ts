import { Actor } from 'apify';

import { processInput } from './input';
import type { Input, RuntimeSettings } from './types';
import { ensureActor } from './actor';

let runtimeSettings: RuntimeSettings | null = null;
let defaultSettings: RuntimeSettings | null = null;
let inputHeaders: Record<string, string> = {};
let initPromise: Promise<void> | null = null;

const initSettings = async () => {
  await ensureActor();
  const actorInput = (await Actor.getInput<Partial<Input>>()) ?? ({} as Input);
  const input = processInput(actorInput ?? ({} as Input));
  inputHeaders = (input.headers ?? {}) as Record<string, string>;
  defaultSettings = {
    mcpUrl: input.mcpUrl,
    mcpTransportType: input.mcpTransportType,
    systemPrompt: input.systemPrompt,
    modelName: input.modelName,
    modelMaxOutputTokens: input.modelMaxOutputTokens,
    maxNumberOfToolCallsPerQuery: input.maxNumberOfToolCallsPerQuery,
    toolCallTimeoutSec: input.toolCallTimeoutSec,
  };
  runtimeSettings = { ...defaultSettings };
};

export const ensureRuntimeSettings = async () => {
  if (!initPromise) {
    initPromise = initSettings();
  }
  await initPromise;
};

export const getRuntimeSettings = async () => {
  await ensureRuntimeSettings();
  return runtimeSettings as RuntimeSettings;
};

export const getDefaultSettings = async () => {
  await ensureRuntimeSettings();
  return defaultSettings as RuntimeSettings;
};

export const getInputHeaders = async () => {
  await ensureRuntimeSettings();
  return inputHeaders;
};

export const updateRuntimeSettings = async (patch: Partial<RuntimeSettings>) => {
  await ensureRuntimeSettings();
  runtimeSettings = { ...(runtimeSettings as RuntimeSettings), ...patch };
  return runtimeSettings;
};

export const resetRuntimeSettings = async () => {
  await ensureRuntimeSettings();
  runtimeSettings = { ...(defaultSettings as RuntimeSettings) };
  return runtimeSettings;
};
