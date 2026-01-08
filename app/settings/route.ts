import { resetClient } from '@/lib/server/mcpClient';
import {
  getRuntimeSettings,
  updateRuntimeSettings,
} from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

export async function GET() {
  const settings = await getRuntimeSettings();
  return Response.json(settings);
}

export async function POST(req: Request) {
  try {
    const patch = (await req.json()) ?? {};
    if (patch.mcpUrl !== undefined && !patch.mcpUrl) {
      return Response.json({ success: false, error: 'MCP URL is required' }, { status: 400 });
    }
    if (patch.modelName !== undefined && !patch.modelName) {
      return Response.json({ success: false, error: 'Model name is required' }, { status: 400 });
    }

    const next = await updateRuntimeSettings(patch);
    if (patch.mcpUrl !== undefined || patch.mcpTransportType !== undefined) {
      await resetClient();
    }
    console.info(`Settings updated: ${JSON.stringify(next)}`);
    return Response.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update settings';
    return Response.json({ success: false, error: message }, { status: 500 });
  }
}
