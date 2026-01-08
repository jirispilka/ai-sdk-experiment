import { Actor } from 'apify';

let actorInitPromise: Promise<void> | null = null;

export const ensureActor = async () => {
  if (!actorInitPromise) {
    actorInitPromise = Actor.init();
  }
  await actorInitPromise;
  return Actor;
};

export const getPublicUrl = async () => {
  await ensureActor();
  const standby = Actor.getEnv().metaOrigin === 'STANDBY';
  if (Actor.isAtHome()) {
    const host = standby ? process.env.ACTOR_STANDBY_URL : process.env.ACTOR_WEB_SERVER_URL;
    const port = standby ? process.env.ACTOR_STANDBY_PORT : process.env.ACTOR_WEB_SERVER_PORT;
    if (host) {
      return port ? `${host}` : host;
    }
  }
  return process.env.PUBLIC_URL ?? 'http://localhost:3000';
};

export const getActorTimeoutAt = () => {
  try {
    return process.env.ACTOR_TIMEOUT_AT
      ? new Date(process.env.ACTOR_TIMEOUT_AT).getTime()
      : undefined;
  } catch {
    return undefined;
  }
};
