import { streamText, UIMessage, convertToModelMessages } from 'ai';
import { openai } from '@ai-sdk/openai';
// Allow streaming responses up to 30 seconds
export const maxDuration = 30;
export async function POST(req: Request) {
    const {
        messages,
        model,
        webSearch,
    }: {
        messages: UIMessage[];
        model?: string;
        webSearch?: boolean;
    } = await req.json();

    const selectedModelId =
        typeof model === 'string' && model.startsWith('openai/')
            ? (model.split('/')[1] ?? 'gpt-4o-mini')
            : 'gpt-4o-mini';

    const system =
        'You are a helpful assistant that can answer questions and help with tasks' +
        (webSearch ? '. If relevant, consider using web search.' : '');

    const result = streamText({
        model: openai(selectedModelId),
        messages: await convertToModelMessages(messages),
        system,
    });
    // send sources and reasoning back to the client
    return result.toUIMessageStreamResponse({
        sendSources: true,
        sendReasoning: true,
    });
}
