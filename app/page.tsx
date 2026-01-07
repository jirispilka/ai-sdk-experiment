'use client';
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from '@/components/ai-elements/conversation';
import {
  Message,
  MessageContent,
  MessageResponse,
  MessageActions,
  MessageAction,
} from '@/components/ai-elements/message';
import {
  PromptInput,
  PromptInputActionAddAttachments,
  PromptInputActionMenu,
  PromptInputActionMenuContent,
  PromptInputActionMenuTrigger,
  PromptInputAttachment,
  PromptInputAttachments,
  PromptInputBody,
  PromptInputButton,
  PromptInputHeader,
  type PromptInputMessage,
  PromptInputSelect,
  PromptInputSelectContent,
  PromptInputSelectItem,
  PromptInputSelectTrigger,
  PromptInputSelectValue,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputTools,
} from '@/components/ai-elements/prompt-input';
import { useEffect, useMemo, useState } from 'react';
import { getToolName, isToolUIPart, type ToolUIPart } from 'ai';
import { useChat } from '@ai-sdk/react';
import { CopyIcon, GlobeIcon, RefreshCcwIcon, WrenchIcon } from 'lucide-react';
import {
  Source,
  Sources,
  SourcesContent,
  SourcesTrigger,
} from '@/components/ai-elements/sources';
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from '@/components/ai-elements/reasoning';
import { Loader } from '@/components/ai-elements/loader';
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from '@/components/ai-elements/tool';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
const models = [
  {
    name: 'GPT 4o',
    value: 'openai/gpt-4o',
  },
  {
    name: 'Deepseek R1',
    value: 'deepseek/deepseek-r1',
  },
];

type ToolSummary = {
  name: string;
  title?: string;
  description?: string;
  destructiveHint?: boolean;
  readOnlyHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
};

const TOOL_PREFERENCES_KEY = 'ai-chatbot-tool-preferences';

const ChatBotDemo = () => {
  const [input, setInput] = useState('');
  const [model, setModel] = useState<string>(models[0].value);
  const [webSearch, setWebSearch] = useState(false);
  const [tools, setTools] = useState<ToolSummary[]>([]);
  const [enabledTools, setEnabledTools] = useState<Record<string, boolean>>({});
  const { messages, sendMessage, status, regenerate } = useChat();

  useEffect(() => {
    let active = true;

    const loadTools = async () => {
      try {
        const response = await fetch('/api/tools');
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as { tools?: ToolSummary[] };
        const toolList = Array.isArray(data.tools) ? data.tools : [];
        if (!active) {
          return;
        }
        setTools(toolList);

        const defaults = Object.fromEntries(
          toolList.map((tool) => [tool.name, true])
        );
        const storedRaw =
          typeof window !== 'undefined'
            ? window.localStorage.getItem(TOOL_PREFERENCES_KEY)
            : null;
        const stored = storedRaw ? JSON.parse(storedRaw) : {};
        const merged = { ...defaults, ...stored };
        const filtered = Object.fromEntries(
          Object.entries(merged).filter(([name]) => name in defaults)
        );
        setEnabledTools(filtered);
      } catch {
        // Ignore tool loading errors to keep chat usable.
      }
    };

    loadTools();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    if (Object.keys(enabledTools).length === 0) {
      return;
    }
    window.localStorage.setItem(
      TOOL_PREFERENCES_KEY,
      JSON.stringify(enabledTools)
    );
  }, [enabledTools]);

  const enabledToolNames = useMemo(
    () =>
      Object.entries(enabledTools)
        .filter(([, enabled]) => enabled)
        .map(([name]) => name),
    [enabledTools]
  );

  const enabledCount = enabledToolNames.length;

  const handleSubmit = (message: PromptInputMessage) => {
    const hasText = Boolean(message.text);
    const hasAttachments = Boolean(message.files?.length);
    if (!(hasText || hasAttachments)) {
      return;
    }
    sendMessage(
        {
          text: message.text || 'Sent with attachments',
          files: message.files
        },
        {
          body: {
            model: model,
            webSearch: webSearch,
            enabledTools: enabledToolNames,
          },
        },
    );
    setInput('');
  };
  return (
      <div className="max-w-4xl mx-auto p-6 relative size-full h-screen">
        <div className="flex flex-col h-full">
          <Conversation className="h-full">
            <ConversationContent>
              {messages.map((message) => (
                  <div key={message.id}>
                    {message.role === 'assistant' && message.parts.filter((part) => part.type === 'source-url').length > 0 && (
                        <Sources>
                          <SourcesTrigger
                              count={
                                message.parts.filter(
                                    (part) => part.type === 'source-url',
                                ).length
                              }
                          />
                          {message.parts.filter((part) => part.type === 'source-url').map((part, i) => (
                              <SourcesContent key={`${message.id}-${i}`}>
                                <Source
                                    key={`${message.id}-${i}`}
                                    href={part.url}
                                    title={part.url}
                                />
                              </SourcesContent>
                          ))}
                        </Sources>
                    )}
                    {message.parts.map((part, i) => {
                      if (isToolUIPart(part)) {
                        const toolName = getToolName(part);
                        const toolTitle = part.title ?? toolName;
                        const hasInput = part.input !== undefined;
                        const output =
                          'output' in part ? part.output : undefined;
                        const errorText =
                          'errorText' in part ? part.errorText : undefined;

                        return (
                          <Tool
                            key={`${message.id}-${i}`}
                            defaultOpen={part.state !== 'input-streaming'}
                          >
                            <ToolHeader
                              title={toolTitle}
                              type={part.type as ToolUIPart['type']}
                              state={part.state}
                            />
                            <ToolContent>
                              {hasInput && <ToolInput input={part.input} />}
                              <ToolOutput output={output} errorText={errorText} />
                            </ToolContent>
                          </Tool>
                        );
                      }

                      switch (part.type) {
                        case 'text':
                          return (
                              <Message key={`${message.id}-${i}`} from={message.role}>
                                <MessageContent>
                                  <MessageResponse>
                                    {part.text}
                                  </MessageResponse>
                                </MessageContent>
                                {message.role === 'assistant' && i === messages.length - 1 && (
                                    <MessageActions>
                                      <MessageAction
                                          onClick={() => regenerate()}
                                          label="Retry"
                                      >
                                        <RefreshCcwIcon className="size-3" />
                                      </MessageAction>
                                      <MessageAction
                                          onClick={() =>
                                              navigator.clipboard.writeText(part.text)
                                          }
                                          label="Copy"
                                      >
                                        <CopyIcon className="size-3" />
                                      </MessageAction>
                                    </MessageActions>
                                )}
                              </Message>
                          );
                        case 'reasoning':
                          return (
                              <Reasoning
                                  key={`${message.id}-${i}`}
                                  className="w-full"
                                  isStreaming={status === 'streaming' && i === message.parts.length - 1 && message.id === messages.at(-1)?.id}
                              >
                                <ReasoningTrigger />
                                <ReasoningContent>{part.text}</ReasoningContent>
                              </Reasoning>
                          );
                        default:
                          return null;
                      }
                    })}
                  </div>
              ))}
              {status === 'submitted' && <Loader />}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>
          <PromptInput onSubmit={handleSubmit} className="mt-4" globalDrop multiple>
            <PromptInputHeader>
              <PromptInputAttachments>
                {(attachment) => <PromptInputAttachment data={attachment} />}
              </PromptInputAttachments>
            </PromptInputHeader>
            <PromptInputBody>
              <PromptInputTextarea
                  onChange={(e) => setInput(e.target.value)}
                  value={input}
              />
            </PromptInputBody>
            <PromptInputFooter>
              <PromptInputTools>
                <PromptInputActionMenu>
                  <PromptInputActionMenuTrigger />
                  <PromptInputActionMenuContent>
                    <PromptInputActionAddAttachments />
                  </PromptInputActionMenuContent>
                </PromptInputActionMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <PromptInputButton variant="ghost">
                      <WrenchIcon size={16} />
                      <span>
                        Tools{tools.length > 0 ? ` (${enabledCount})` : ''}
                      </span>
                    </PromptInputButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuLabel>Tools</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {tools.length === 0 && (
                      <DropdownMenuLabel className="text-muted-foreground">
                        No tools available
                      </DropdownMenuLabel>
                    )}
                    {tools.map((tool) => {
                      const checked = enabledTools[tool.name] ?? false;
                      return (
                        <DropdownMenuCheckboxItem
                          key={tool.name}
                          checked={checked}
                          onCheckedChange={(value) => {
                            setEnabledTools((prev) => ({
                              ...prev,
                              [tool.name]: Boolean(value),
                            }));
                          }}
                        >
                          {tool.title ?? tool.name}
                          {tool.destructiveHint ? ' (blocked)' : ''}
                        </DropdownMenuCheckboxItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
                <PromptInputButton
                    variant={webSearch ? 'default' : 'ghost'}
                    onClick={() => setWebSearch(!webSearch)}
                >
                  <GlobeIcon size={16} />
                  <span>Search</span>
                </PromptInputButton>
                <PromptInputSelect
                    onValueChange={(value) => {
                      setModel(value);
                    }}
                    value={model}
                >
                  <PromptInputSelectTrigger>
                    <PromptInputSelectValue />
                  </PromptInputSelectTrigger>
                  <PromptInputSelectContent>
                    {models.map((model) => (
                        <PromptInputSelectItem key={model.value} value={model.value}>
                          {model.name}
                        </PromptInputSelectItem>
                    ))}
                  </PromptInputSelectContent>
                </PromptInputSelect>
              </PromptInputTools>
              <PromptInputSubmit disabled={!input && !status} status={status} />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
  );
};
export default ChatBotDemo;
