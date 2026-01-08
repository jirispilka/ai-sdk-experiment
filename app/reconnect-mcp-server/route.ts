import { getOrCreateClient } from '@/lib/server/mcpClient';
import { getInputHeaders, getRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const settings = await getRuntimeSettings();
    const headers = await getInputHeaders();
    const mcpClient = await getOrCreateClient(settings, headers);
    await mcpClient.ping();
    return Response.json({ status: 'OK' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to reconnect';
    return Response.json({ ok: false, error: message });
  }
}
