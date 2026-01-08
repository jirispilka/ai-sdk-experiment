import { getLegacyConversation } from '@/lib';

export const runtime = 'nodejs';

export async function GET() {
  const conversation = await getLegacyConversation();
  return Response.json(conversation);
}
