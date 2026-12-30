import * as React from 'react';
import {
  Bot,
  Sparkles,
  Send,
  Terminal,
  CheckCircle2,
  Plus,
  Trash2,
  FileText,
  MessageSquare,
  RotateCcw
} from 'lucide-react';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { toast } from '../components/ui/toast';
import { apiClient } from '../lib/apiClient';

interface ToolCallItem {
  name: string;
  args: Record<string, any> | string;
  result: string;
}

interface SourceRef {
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
  score: number;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
}

interface Message {
  id: string;
  senderType: 'USER' | 'AGENT' | 'SYSTEM';
  content: string;
  toolCalls?: ToolCallItem[];
  sources?: SourceRef[];
  tokenCount?: number;
  createdAt: string;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-accent/70 border border-border/60 text-[11px] font-mono text-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, i) => {
        const line = rawLine.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="text-sm font-bold text-foreground pt-1">
              {renderInlineMarkdown(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="text-sm font-bold text-foreground pt-1">
              {renderInlineMarkdown(line.slice(3))}
            </h3>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          const indent = rawLine.startsWith('  ') ? 'pl-6' : 'pl-3';
          return (
            <div key={i} className={`flex items-start gap-2 ${indent}`}>
              <span className="text-primary mt-0.5 shrink-0">•</span>
              <span>{renderInlineMarkdown(line.replace(/^[-*]\s+/, ''))}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={i} className="flex items-start gap-2 pl-2">
              <span className="font-semibold text-primary shrink-0">{match?.[1]}</span>
              <span>{renderInlineMarkdown(match?.[2] || line)}</span>
            </div>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={i}
              className="border-l-2 border-primary/50 pl-3 py-0.5 text-muted-foreground italic"
            >
              {renderInlineMarkdown(line.slice(2))}
            </blockquote>
          );
        }
        return <p key={i}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export function AiAssistantPage() {
  const [sessions, setSessions] = React.useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(null);
  const [showSessionsMobile, setShowSessionsMobile] = React.useState(false);
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState('');
  const [isTyping, setIsTyping] = React.useState(false);
  const [agentModel, setAgentModel] = React.useState('gemini-2.5-flash');
  const [lastLatencyMs, setLastLatencyMs] = React.useState<number | null>(null);

  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const loadSessions = React.useCallback(async () => {
    try {
      const res = await apiClient.get('/agents/chat/sessions');
      const list = res.data?.data;
      if (Array.isArray(list)) {
        setSessions(list);
        if (list.length > 0 && !activeSessionId) {
          setActiveSessionId(list[0].id);
        }
      }
    } catch {
      // Keep UI functional offline
    }
  }, [activeSessionId]);

  React.useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  React.useEffect(() => {
    if (!activeSessionId) return;
    apiClient
      .get(`/agents/chat/sessions/${encodeURIComponent(activeSessionId)}/messages`)
      .then((res) => {
        const list = res.data?.data;
        if (Array.isArray(list)) setMessages(list);
      })
      .catch(() => setMessages([]));
  }, [activeSessionId]);

  const handleNewSession = async () => {
    try {
      const res = await apiClient.post('/agents/chat/sessions', {
        title: `Workspace Chat (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
      });
      const created = res.data?.data;
      if (created) {
        setSessions((prev) => [created, ...prev]);
        setActiveSessionId(created.id);
        setMessages([]);
      }
    } catch {
      toast('Error', 'Could not create a new chat session.', 'error');
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await apiClient.delete(`/agents/chat/sessions/${encodeURIComponent(sessionId)}`);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        setActiveSessionId(remaining[0]?.id || null);
        setMessages([]);
      }
      toast('Session Deleted', 'Conversation history removed.', 'success');
    } catch {
      toast('Error', 'Failed to delete session.', 'error');
    }
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || isTyping) return;

    const optimisticUser: Message = {
      id: `usr-${Date.now()}`,
      senderType: 'USER',
      content: text,
      createdAt: new Date().toISOString()
    };

    setMessages((prev) => [...prev, optimisticUser]);
    setInput('');
    setIsTyping(true);

    try {
      const endpoint = activeSessionId
        ? `/agents/chat/sessions/${encodeURIComponent(activeSessionId)}/messages`
        : '/agents/chat';

      const res = await apiClient.post(endpoint, {
        message: text,
        model: agentModel
      });

      const data = res.data?.data;
      if (data) {
        if (!activeSessionId && data.sessionId) {
          setActiveSessionId(data.sessionId);
          loadSessions();
        }
        setLastLatencyMs(data.tokenUsage?.latencyMs ?? null);
        const agentMsg: Message = {
          id: data.messageId || `agt-${Date.now()}`,
          senderType: 'AGENT',
          content: data.answer,
          toolCalls: data.toolCalls,
          sources: data.sources,
          tokenCount: data.tokenUsage?.totalTokens,
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, agentMsg]);
      }
    } catch (err: any) {
      toast(
        'Assistant Error',
        err?.response?.data?.detail || 'Could not reach AI Workspace Assistant.',
        'error'
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          senderType: 'AGENT',
          content: 'Unable to reach the AI backend right now. Please verify the API server is running.',
          createdAt: new Date().toISOString()
        }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="h-[calc(100dvh-148px)] md:h-[calc(100dvh-120px)] flex flex-col space-y-3 md:space-y-4">
      {/* Agent Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-border/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center justify-center shadow-xs shrink-0">
            <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                AI WorkOS Sentinel
              </h1>
              <Badge variant="purple" className="text-[10px]">
                pgvector RAG
              </Badge>
              {lastLatencyMs !== null && (
                <Badge variant="outline" className="hidden sm:inline-flex text-[10px] font-mono">
                  {lastLatencyMs}ms
                </Badge>
              )}
            </div>
            <p className="hidden sm:block text-xs text-muted-foreground">
              Context-aware project assistant connected to live workspace data & indexed documents.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSessionsMobile((v) => !v)}
            className="md:hidden h-8 px-2.5 text-xs"
            title="Toggle Conversations"
          >
            <MessageSquare className="w-3.5 h-3.5 mr-1" /> Chats ({sessions.length})
          </Button>
          <select
            value={agentModel}
            onChange={(e) => setAgentModel(e.target.value)}
            className="h-8 rounded-lg border border-border bg-card px-2 text-xs text-foreground outline-none cursor-pointer flex-1 sm:flex-none min-w-0"
          >
            <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
            <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
          </select>
          <Button variant="outline" size="sm" onClick={handleNewSession} className="h-8 px-2.5 text-xs" title="New Chat Session">
            <Plus className="w-3.5 h-3.5 sm:mr-1" />
            <span className="hidden sm:inline">New Chat</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMessages([]);
              if (activeSessionId) handleNewSession();
            }}
            title="Reset View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Main Split: Sessions Sidebar + Chat Stream */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-4">
        {/* Sessions List */}
        <Card
          className={`${
            showSessionsMobile ? 'flex max-h-40' : 'hidden'
          } md:flex md:max-h-none md:w-60 shrink-0 flex-col p-3 overflow-y-auto space-y-1.5`}
        >
          <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground px-2 pb-1">
            Conversations ({sessions.length})
          </div>
          {sessions.map((s) => (
            <div
              key={s.id}
              onClick={() => setActiveSessionId(s.id)}
              className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                s.id === activeSessionId
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-muted-foreground hover:bg-accent/40 hover:text-foreground'
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{s.title}</span>
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteSession(s.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive cursor-pointer"
                title="Delete session"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          {sessions.length === 0 && (
            <p className="text-[11px] text-muted-foreground px-2 py-4">
              Send a message or click New Chat to begin.
            </p>
          )}
        </Card>

        {/* Chat Messages Viewport */}
        <Card className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-2 text-muted-foreground">
              <Bot className="w-8 h-8 text-primary/60" />
              <div className="text-sm font-semibold text-foreground">Ask your AI Project Assistant</div>
              <p className="text-xs max-w-md">
                I search your tenant's live projects, tasks, overdue deadlines, blockers, and indexed RAG documents.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.senderType === 'USER' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground mb-1 px-1">
                <span>{msg.senderType === 'USER' ? 'You' : 'AI Sentinel'}</span>
                <span>·</span>
                <span>
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
                {msg.tokenCount ? (
                  <>
                    <span>·</span>
                    <span className="font-mono">{msg.tokenCount} tok</span>
                  </>
                ) : null}
              </div>

              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <div className="mb-2 space-y-1.5 max-w-xl">
                  {msg.toolCalls.map((tc, i) => (
                    <div
                      key={i}
                      className="p-2 rounded-lg bg-accent/40 border border-border text-[11px] font-mono space-y-0.5"
                    >
                      <div className="flex items-center gap-1.5 text-primary font-semibold">
                        <Terminal className="w-3 h-3" /> {tc.name}
                      </div>
                      <div className="text-emerald-500 text-[10px] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 shrink-0" /> {tc.result}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div
                className={`max-w-[92%] sm:max-w-3xl rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm leading-relaxed break-words ${
                  msg.senderType === 'USER'
                    ? 'bg-primary text-primary-foreground font-medium rounded-tr-none'
                    : 'bg-card border border-border text-foreground rounded-tl-none'
                }`}
              >
                {msg.senderType === 'AGENT' ? <SafeMarkdown content={msg.content} /> : msg.content}
              </div>

              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 max-w-3xl">
                  {msg.sources.map((src, idx) => (
                    <div
                      key={`${src.documentId}-${src.chunkIndex}-${idx}`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-accent/40 border border-border text-[10px] text-muted-foreground"
                      title={src.content}
                    >
                      <FileText className="w-3 h-3 text-primary" />
                      <span className="font-medium text-foreground">{src.documentTitle}</span>
                      <span className="font-mono">#{src.chunkIndex}</span>
                      <span className="text-emerald-500 font-mono">
                        {(src.score * 100).toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          {isTyping && (
            <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground bg-accent/30 rounded-xl w-fit">
              <Sparkles className="w-4 h-4 text-primary animate-spin" />
              <span>AI Sentinel is searching pgvector & reasoning...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </Card>
      </div>

      {/* Prompt Suggestions */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible pb-0.5 shrink-0">
        {[
          'What is the current project status?',
          'Which tasks are overdue?',
          'What is blocking development right now?',
          'Summarize the board meeting minutes'
        ].map((promptText, i) => (
          <button
            key={i}
            onClick={() => handleSend(promptText)}
            className="px-3 py-1.5 rounded-full text-[11px] bg-accent/40 hover:bg-accent text-muted-foreground hover:text-foreground border border-border transition-colors whitespace-nowrap cursor-pointer"
          >
            {promptText}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 p-1.5 rounded-xl border border-border bg-card shadow-lg shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask AI Sentinel anything..."
          className="flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-base sm:text-xs text-foreground placeholder:text-muted-foreground outline-none"
        />
        <Button type="submit" size="sm" disabled={!input.trim() || isTyping} className="shrink-0">
          <Send className="w-3.5 h-3.5 sm:mr-1" />
          <span className="hidden sm:inline">Send</span>
        </Button>
      </form>
    </div>
  );
}
