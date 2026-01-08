import { ensureToolsCache, getToolsCache } from '@/lib/server/mcpClient';
import { getInputHeaders, getRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const settings = await getRuntimeSettings();
    const headers = await getInputHeaders();
    const hasAuthHeader =
      Boolean(headers?.Authorization) || Boolean(headers?.authorization);
    if (!process.env.APIFY_TOKEN && !hasAuthHeader) {
      console.warn('[mcp] Missing APIFY_TOKEN for /api/tools.');
      return new Response(
        JSON.stringify({ error: 'Missing APIFY_TOKEN.', tools: [] }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    await ensureToolsCache(settings, headers);
    const tools = getToolsCache().map((tool) => ({
      name: tool.name,
      title: tool.title ?? tool.name,
    }));

    return new Response(JSON.stringify({ tools }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[mcp] Failed to load tools.', error);
    return new Response(
      JSON.stringify({ error: 'Failed to load tools.', tools: [] }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
