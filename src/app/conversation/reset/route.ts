import { resetConversation } from '@/lib';

export const runtime = 'nodejs';

export async function POST() {
  await resetConversation();
  return Response.json({ ok: true });
}
