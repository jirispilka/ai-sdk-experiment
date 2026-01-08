import type { ModelMessage } from '@ai-sdk/provider-utils';
import { Actor } from 'apify';

import { CONVERSATION_RECORD_NAME } from './const';
import {
  coerceStoredConversation,
  modelMessagesToLegacyConversation,
} from './conversationUtils';
import { ensureActor } from './actor';

let conversationInitPromise: Promise<void> | null = null;
let modelConversation: ModelMessage[] = [];

const initConversation = async () => {
  await ensureActor();
  const persisted = await Actor.getValue(CONVERSATION_RECORD_NAME);
  modelConversation = coerceStoredConversation(persisted);
  Actor.on('migrating', async () => {
    await persistConversation();
  });
};

export const ensureConversation = async () => {
  if (!conversationInitPromise) {
    conversationInitPromise = initConversation();
  }
  await conversationInitPromise;
};

export const getModelConversation = async () => {
  await ensureConversation();
  return modelConversation;
};

export const setModelConversation = async (next: ModelMessage[]) => {
  await ensureConversation();
  modelConversation = next;
  await persistConversation();
};

export const resetConversation = async () => {
  await ensureConversation();
  modelConversation = [];
  await persistConversation();
};

export const persistConversation = async () => {
  await ensureConversation();
  await Actor.setValue(CONVERSATION_RECORD_NAME, modelConversation);
};

export const getLegacyConversation = async () => {
  await ensureConversation();
  return modelMessagesToLegacyConversation(modelConversation);
};
