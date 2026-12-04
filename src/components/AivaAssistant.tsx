import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import aivaLogo from '../assets/aiva.png';
import {
  ArrowUpRight,
  Clock,
  History,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import moment from 'moment';
import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import {
  AivaChatMessage,
  AivaSessionSummary,
  askAivaFn,
  clearAivaHistoryFn,
  createAivaSessionFn,
  getAivaHistoryFn
} from 'services/Aiva';

const SUGGESTED_QUESTIONS = [
  'Summary of open and breached tickets',
  'Show unassigned tickets',
  'Agent workload and performance',
  'Top customers by ticket count',
  'What are our active SLA rules?'
];

function renderFormattedMessage(text: string) {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <div key={lineIdx} className={line.trim() === '' ? 'h-2' : ''}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
      </div>
    );
  });
}

export function AivaChatPanel({
  variant = 'drawer',
  onClose,
  isOpen = true
}: {
  variant?: 'drawer' | 'page';
  onClose?: () => void;
  isOpen?: boolean;
}) {
  const [input, setInput] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [lastErrorReason, setLastErrorReason] = useState<string | null>(null);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['aiva-history', selectedSessionId],
    queryFn: () => getAivaHistoryFn(selectedSessionId),
    enabled: isOpen,
    refetchInterval: isOpen ? 60 * 1000 : false
  });

  const sessions: AivaSessionSummary[] = historyData?.data?.sessions || [];
  const activeSessionId: string | null =
    selectedSessionId ?? historyData?.data?.activeSessionId ?? null;
  const history: AivaChatMessage[] = historyData?.data?.history || [];

  const speakText = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const plain = text.replace(/\*\*/g, '').replace(/[•#]/g, ' ');
      const utterance = new SpeechSynthesisUtterance(plain);
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors
    }
  };

  const { mutate: createNewChat, isPending: isCreatingSession } = useMutation({
    mutationFn: createAivaSessionFn,
    onSuccess: res => {
      const nextId = res.data.activeSessionId;
      setSelectedSessionId(nextId);
      setShowHistoryPanel(false);
      queryClient.setQueryData(['aiva-history', nextId], res);
      queryClient.invalidateQueries({ queryKey: ['aiva-history'] });
    }
  });

  const { mutate: sendQuestion, isPending: isAsking } = useMutation({
    mutationFn: askAivaFn,
    onSuccess: res => {
      setLastErrorReason(null);
      const nextId = res.data.activeSessionId;
      setSelectedSessionId(nextId);
      queryClient.setQueryData(['aiva-history', nextId], {
        success: true,
        data: {
          sessions: res.data.sessions,
          activeSessionId: nextId,
          history: res.data.history
        }
      });
      queryClient.invalidateQueries({ queryKey: ['aiva-history'] });
      if (res.data?.reply?.content) {
        speakText(res.data.reply.content);
      }
    },
    onError: (err: any) => {
      const reason =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Aiva could not process your question';
      setLastErrorReason(reason);
      toast.error(reason);
    }
  });

  const { mutate: clearHistory, isPending: isClearing } = useMutation({
    mutationFn: clearAivaHistoryFn,
    onSuccess: res => {
      const nextId = res.data.activeSessionId;
      setSelectedSessionId(nextId);
      queryClient.setQueryData(['aiva-history', nextId], res);
      queryClient.invalidateQueries({ queryKey: ['aiva-history'] });
      toast.success(res.message || 'Cleared');
    }
  });

  useEffect(() => {
    if (isOpen && !showHistoryPanel) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, showHistoryPanel, history.length, isAsking]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSend = (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || isAsking) return;
    setInput('');
    setLastErrorReason(null);
    setShowHistoryPanel(false);
    sendQuestion({ question: q, sessionId: activeSessionId });
  };

  const toggleVoiceInput = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      toast.error('Voice input is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;

      let latestTranscript = '';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
        }
        latestTranscript = combined.trim();
        setInput(latestTranscript);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event?.error !== 'aborted') {
          toast.error(
            event?.error === 'not-allowed'
              ? 'Microphone permission denied'
              : 'Could not recognize speech. Please try again.'
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (latestTranscript.trim()) {
          handleSend(latestTranscript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      toast.error('Unable to start microphone');
    }
  };

  return (
    <div
      className={
        variant === 'page'
          ? 'w-full h-full bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden'
          : 'relative w-full sm:w-[450px] max-w-full h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col z-10'
      }
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-gradient-to-r from-indigo-50 via-white to-blue-50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={aivaLogo}
            alt="Aiva"
            className="h-9 w-9 rounded-full object-cover border border-indigo-200 bg-white shadow-sm shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 truncate">Aiva</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-700">
                <Clock className="h-2.5 w-2.5" />
                24h History
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              Ticketing, SLA, Users &amp; Customer AI Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={isCreatingSession || isAsking}
            onClick={() => createNewChat()}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 text-[11px] font-semibold transition-colors"
            title="Start a new chat"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHistoryPanel(prev => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
              showHistoryPanel
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
            title="View 24-hour chat history"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">History</span>
            {sessions.length > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  showHistoryPanel ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {sessions.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !voiceReplyEnabled;
              setVoiceReplyEnabled(next);
              if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
            className={`p-1.5 rounded-lg border text-xs transition-colors ${
              voiceReplyEnabled
                ? 'bg-indigo-100 border-indigo-200 text-indigo-700'
                : 'border-slate-200 text-slate-500 hover:bg-slate-100'
            }`}
            title={voiceReplyEnabled ? 'Mute voice replies' : 'Speak replies aloud'}
          >
            {voiceReplyEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {variant === 'drawer' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              title="Close Aiva"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* History View OR Active Chat View */}
      {showHistoryPanel ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                24-Hour Chat History ({sessions.length})
              </h3>
              <p className="text-[11px] text-slate-400">
                Chats older than 24 hours are automatically removed.
              </p>
            </div>
            {sessions.length > 0 && (
              <button
                type="button"
                disabled={isClearing}
                onClick={() => clearHistory(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold transition-colors"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          {sessions.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
              <History className="h-7 w-7 text-slate-300 mx-auto" />
              <p className="text-xs font-medium text-slate-700">No chat history in the last 24 hours</p>
              <p className="text-[11px] text-slate-400">
                Start a new chat to ask Aiva about tickets, SLA, users, or customers.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {sessions.map(session => {
                const isActive = session.id === activeSessionId;
                return (
                  <div
                    key={session.id}
                    className={`group flex items-start justify-between gap-2 p-3 rounded-xl border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50/70 border-indigo-300 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-indigo-200 hover:bg-slate-50'
                    }`}
                    onClick={() => {
                      setSelectedSessionId(session.id);
                      setShowHistoryPanel(false);
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {session.title}
                        </span>
                        {isActive && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-semibold shrink-0">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{session.preview}</p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {moment(session.updatedAt).format('hh:mm A')} · {session.messageCount}{' '}
                        {session.messageCount === 1 ? 'message' : 'messages'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isClearing}
                      onClick={e => {
                        e.stopPropagation();
                        clearHistory(session.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                      title="Delete this chat"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Quick Prompts Bar */}
          <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/70">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mb-1.5">
              <Sparkles className="h-3 w-3 text-indigo-500" />
              <span>Quick Questions</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.map(q => (
                <button
                  key={q}
                  type="button"
                  disabled={isAsking}
                  onClick={() => handleSend(q)}
                  className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/60 text-[11px] font-medium text-slate-700 transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
            {historyLoading ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Loading today&apos;s conversation...
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-10 px-4 space-y-2.5">
                <img
                  src={aivaLogo}
                  alt="Aiva"
                  className="h-14 w-14 rounded-full mx-auto object-cover border border-indigo-200 shadow-sm bg-white"
                />
                <h3 className="text-sm font-semibold text-slate-900">Hi! I&apos;m Aiva</h3>
                <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                  Ask me anything about tickets (e.g. &ldquo;Status of #13458&rdquo;), SLA breaches,
                  agents, or customers. Your chat history is stored for 24 hours only.
                </p>
              </div>
            ) : (
              history.map(msg => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                        isUser
                          ? 'bg-blue-600 text-white rounded-br-sm'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                      }`}
                    >
                      <div className="space-y-0.5 break-words">
                        {renderFormattedMessage(msg.content)}
                      </div>

                      {!isUser && msg.reason && (
                        <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
                          <strong className="font-semibold">Note:</strong> {msg.reason}
                        </div>
                      )}

                      {!isUser && msg.links && msg.links.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                          {msg.links.map(link => (
                            <button
                              key={link.path}
                              type="button"
                              onClick={() => {
                                navigate(link.path);
                                if (variant === 'drawer' && onClose) onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition-colors"
                            >
                              <span>{link.label}</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      )}

                      <div
                        className={`mt-1 text-[10px] ${
                          isUser ? 'text-blue-100 text-right' : 'text-slate-400'
                        }`}
                      >
                        {moment(msg.timestamp).format('hh:mm A')}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {isAsking && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-slate-500 shadow-sm">
                  Aiva is checking the ticketing system...
                </div>
              </div>
            )}

            {lastErrorReason && (
              <div className="flex justify-start">
                <div className="max-w-[90%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs bg-red-50 border border-red-200 text-red-700 shadow-sm">
                  <strong className="font-semibold">Question could not proceed:</strong>{' '}
                  {lastErrorReason}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Voice + Text Input Bar */}
          <div className="p-3 border-t border-slate-200 bg-white">
            {isListening && (
              <div className="mb-2 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-600 animate-ping" />
                  Listening... Speak your ticketing question
                </span>
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className="text-[11px] font-semibold underline"
                >
                  Stop
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={isAsking}
                className={`p-2.5 rounded-xl border transition-all shrink-0 ${
                  isListening
                    ? 'bg-red-600 border-red-600 text-white shadow-sm animate-pulse'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
                }`}
                title={isListening ? 'Stop listening' : 'Speak to ask Aiva'}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask about tickets, SLA, users, customers..."
                className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />

              <button
                type="button"
                disabled={!input.trim() || isAsking}
                onClick={() => handleSend()}
                className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors shrink-0 shadow-sm"
                title="Send question"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function AivaAssistant() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Header Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-800 transition-all shadow-sm"
        title="Ask Aiva AI Assistant"
      >
        <span className="relative flex h-6 w-6 shrink-0">
          <img
            src={aivaLogo}
            alt="Aiva"
            className="h-6 w-6 rounded-full object-cover border border-indigo-200 bg-white"
          />
          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
        </span>
        <span className="hidden sm:inline text-xs font-semibold tracking-tight">Aiva</span>
      </button>

      {/* Slide-Over Aiva Assistant Drawer */}
      {open && (
        <div className="fixed inset-0 z-[70] flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={() => setOpen(false)}
          />
          <AivaChatPanel variant="drawer" isOpen={open} onClose={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
