import { resetClient } from '@/lib/server/mcpClient';
import { resetRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

export async function POST() {
  try {
    await resetRuntimeSettings();
    await resetClient();
    return Response.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to reset settings';
    return Response.json({ success: false, error: message }, { status: 500 });
  }
}
