import { getRuntimeSettings } from '@/lib/server/runtimeSettings';

export const runtime = 'nodejs';

export async function GET() {
  const settings = await getRuntimeSettings();
  const modelOptions = [
    {
      value: settings.modelName,
      label: settings.modelName,
    },
  ];
  return Response.json(modelOptions);
}
