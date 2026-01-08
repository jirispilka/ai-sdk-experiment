import { BASIC_INFORMATION } from '@/lib/server/const';
import { getPublicUrl } from '@/lib/server/actor';
import { getRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

export async function GET() {
  const settings = await getRuntimeSettings();
  const publicUrl = await getPublicUrl();
  return Response.json({
    mcpUrl: settings.mcpUrl,
    mcpTransportType: settings.mcpTransportType,
    systemPrompt: settings.systemPrompt,
    modelName: settings.modelName,
    publicUrl,
    information: BASIC_INFORMATION,
  });
}
