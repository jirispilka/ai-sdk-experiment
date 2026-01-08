import { getActorTimeoutAt } from '@/lib/server/actor';

export const runtime = 'nodejs';

export async function GET() {
  const timeoutAt = getActorTimeoutAt();
  if (!timeoutAt) {
    return Response.json({ timeoutImminent: false });
  }

  const now = Date.now();
  const timeUntilTimeout = timeoutAt - now;
  const timeoutImminent = timeUntilTimeout < 60000;

  return Response.json({
    timeoutImminent,
    timeUntilTimeout,
    timeoutAt,
  });
}
