import { BASIC_INFORMATION } from '@/lib';
import { getPublicUrl } from '@/lib';
import { getRuntimeSettings } from '@/lib';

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
