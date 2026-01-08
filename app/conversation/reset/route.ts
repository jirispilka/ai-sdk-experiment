import { resetConversation } from '@/lib/server/conversation';

export const runtime = 'nodejs';

export async function POST() {
  await resetConversation();
  return Response.json({ ok: true });
}
