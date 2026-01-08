import { ensureToolsCache, getToolsCache } from '@/lib/server/mcpClient';
import { getInputHeaders, getRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const settings = await getRuntimeSettings();
    const headers = await getInputHeaders();
    await ensureToolsCache(settings, headers);
    return Response.json({ tools: getToolsCache() });
  } catch (error) {
    console.error('[mcp] Failed to fetch tools.', error);
    return Response.json({ error: 'Failed to fetch tools' }, { status: 500 });
  }
}
