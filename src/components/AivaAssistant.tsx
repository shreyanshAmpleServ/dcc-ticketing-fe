import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import aivaLogo from '../assets/aiva.png';
import Loader from './Loader';
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  History,
  Maximize2,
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
import { createPortal } from 'react-dom';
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
  {
    title: 'Open & Breached Tickets',
    prompt: 'Summary of open and breached tickets'
  },
  {
    title: 'Unassigned Queue',
    prompt: 'Show unassigned tickets'
  },
  {
    title: 'Agent Workload',
    prompt: 'Agent workload and performance'
  },
  {
    title: 'Top Customers',
    prompt: 'Top customers by ticket count'
  }
];

function renderInlineParts(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, pIdx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={pIdx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={pIdx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#222d59] text-slate-800 dark:text-indigo-100 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={pIdx}>{part}</React.Fragment>;
  });
}

function renderFormattedMessage(text: string, isUser = false) {
  return text.split('\n').map((line, lineIdx) => {
    const trimmed = line.trim();
    if (trimmed === '') {
      return <div key={lineIdx} className="h-1.5" />;
    }

    const bulletMatch = trimmed.match(/^(?:\*|-|•)\s+(.*)$/);
    if (bulletMatch && !isUser) {
      return (
        <div key={lineIdx} className="flex items-start gap-1.5 pl-0.5 py-0.5">
          <span className="text-indigo-500 dark:text-indigo-400 font-bold leading-5 shrink-0">•</span>
          <span className="flex-1 min-w-0">{renderInlineParts(bulletMatch[1])}</span>
        </div>
      );
    }

    return (
      <div key={lineIdx} className="py-0.5">
        {isUser ? line : renderInlineParts(line)}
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

  const isPage = variant === 'page';

  const historyListContent = (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          {!isPage && (
            <button
              type="button"
              onClick={() => setShowHistoryPanel(false)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
              title="Back to chat"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Chat</span>
            </button>
          )}
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            24h History ({sessions.length})
          </span>
        </div>
        <div className="flex items-center gap-2">
          {sessions.length > 0 && (
            <button
              type="button"
              disabled={isClearing}
              onClick={() => clearHistory(null)}
              className="text-[11px] font-medium text-slate-400 hover:text-red-600 dark:hover:text-rose-400 transition-colors"
              title="Clear all 24h chats"
            >
              Clear all
            </button>
          )}
          {isPage && (
            <button
              type="button"
              onClick={() => setShowHistoryPanel(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
              title="Close history"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="px-3 py-10 text-center space-y-2">
          <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-[#1a2347] flex items-center justify-center mx-auto">
            <History className="h-5 w-5 text-slate-400 dark:text-slate-500" />
          </div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">No recent chats</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Conversations from the last 24 hours appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {sessions.map(session => {
            const isActive = session.id === activeSessionId;
            return (
              <div
                key={session.id}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-900 dark:text-indigo-100 border-indigo-200 dark:border-indigo-400/35 font-medium shadow-sm'
                    : 'text-slate-700 dark:text-slate-200 bg-white/70 dark:bg-[#151e3e]/70 hover:bg-white dark:hover:bg-[#1a244a] border-slate-200/70 dark:border-indigo-200/10'
                }`}
                onClick={() => {
                  setSelectedSessionId(session.id);
                  if (!isPage) setShowHistoryPanel(false);
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs truncate">{session.title}</div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-400 mt-0.5">
                    {moment(session.updatedAt).format('hh:mm A')} · {session.messageCount}{' '}
                    {session.messageCount === 1 ? 'msg' : 'msgs'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isClearing}
                  onClick={e => {
                    e.stopPropagation();
                    clearHistory(session.id);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-500/15 transition-colors shrink-0 opacity-100 md:opacity-0 md:group-hover:opacity-100"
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
  );

  return (
    <div
      className={
        isPage
          ? 'w-full h-full bg-white dark:bg-[#0f1630] rounded-2xl shadow-sm border border-slate-200/90 dark:border-indigo-200/15 flex overflow-hidden relative'
          : 'w-full sm:w-[440px] md:w-[460px] max-w-full h-full bg-white dark:bg-[#0f1630] shadow-[-16px_0_44px_-10px_rgba(15,23,42,0.22)] dark:shadow-[-16px_0_48px_-10px_rgba(2,6,23,0.8)] border-l border-slate-200/90 dark:border-indigo-300/15 flex flex-col pointer-events-auto'
      }
    >
      {/* Main Column */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col h-full bg-slate-50/50 dark:bg-[#0c1229]">
        {/* Header */}
        <div
          className={`px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-indigo-200/15 bg-gradient-to-r from-indigo-50/70 via-white to-violet-50/50 dark:from-[#161f42] dark:via-[#121938] dark:to-[#1a1f47] ${
            isPage ? 'flex flex-wrap items-center justify-between gap-3' : 'space-y-2.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={aivaLogo}
                  alt="Aiva"
                  className="h-9 w-9 rounded-full object-cover ring-2 ring-indigo-500/20 dark:ring-indigo-400/30 bg-white"
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#141c3d]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
                    Aiva
                  </h2>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100/80 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border border-indigo-200/70 dark:border-indigo-400/30 whitespace-nowrap shrink-0">
                    <Sparkles className="h-2.5 w-2.5" />
                    AI
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Ticketing &amp; SLA assistant
                </p>
              </div>
            </div>

            {!isPage && (
              <div className="flex items-center gap-1 shrink-0">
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
                      ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-400/40 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200/80 dark:border-indigo-200/15 bg-white/80 dark:bg-[#1a2347] text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#232e59]'
                  }`}
                  title={voiceReplyEnabled ? 'Mute voice replies' : 'Speak replies aloud'}
                >
                  {voiceReplyEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigate('/ai-assistant');
                    onClose?.();
                  }}
                  className="p-1.5 rounded-lg border border-slate-200/80 dark:border-indigo-200/15 bg-white/80 dark:bg-[#1a2347] text-slate-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-200 hover:bg-slate-100 dark:hover:bg-[#232e59] transition-colors"
                  title="Open full page"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>

                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 rounded-lg border border-slate-200/80 dark:border-indigo-200/15 bg-white/80 dark:bg-[#1a2347] text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#232e59] transition-colors"
                    title="Close Aiva"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isCreatingSession || isAsking}
                onClick={() => createNewChat()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200/90 dark:border-indigo-200/20 bg-white dark:bg-[#1a2347] hover:bg-indigo-50 dark:hover:bg-indigo-500/20 hover:border-indigo-200 dark:hover:border-indigo-400/40 text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-100 text-xs font-medium transition-colors whitespace-nowrap shadow-sm"
                title="Start a new chat"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>New Chat</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHistoryPanel(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shadow-sm ${
                  showHistoryPanel
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'border-slate-200/90 dark:border-indigo-200/20 bg-white dark:bg-[#1a2347] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#232e59]'
                }`}
                title="View 24-hour chat history"
              >
                <History className="h-3.5 w-3.5" />
                <span>History</span>
                {sessions.length > 0 && (
                  <span
                    className={`px-1.5 rounded-full text-[10px] ${
                      showHistoryPanel
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sessions.length}
                  </span>
                )}
              </button>
            </div>

            {!isPage ? (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-400 dark:text-slate-400 whitespace-nowrap">
                <Clock className="h-3 w-3" />
                24h saved
              </span>
            ) : (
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
                    ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-400/40 text-indigo-700 dark:text-indigo-200'
                    : 'border-slate-200/90 dark:border-indigo-200/20 bg-white dark:bg-[#1a2347] text-slate-500 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#232e59]'
                }`}
                title={voiceReplyEnabled ? 'Mute voice replies' : 'Speak replies aloud'}
              >
                {voiceReplyEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>

        {/* History View (drawer only) OR Active Chat View */}
        {!isPage && showHistoryPanel ? (
          <div className="flex-1 overflow-y-auto bg-slate-50/80 dark:bg-[#0c1229] flex flex-col">
            {historyListContent}
          </div>
        ) : (
          <>
            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4">
              <div className={isPage ? 'max-w-3xl mx-auto space-y-5' : 'space-y-4'}>
                {historyLoading ? (
                  <Loader
                    variant="dots"
                    size="sm"
                    color="indigo"
                    text="Loading conversation..."
                    minHeight="py-12"
                  />
                ) : history.length === 0 ? (
                  <div className="py-5 sm:py-8 px-1 flex flex-col items-center text-center space-y-5">
                    <div className="space-y-2.5">
                      <div className="relative mx-auto w-fit">
                        <img
                          src={aivaLogo}
                          alt="Aiva"
                          className="h-14 w-14 rounded-full object-cover ring-4 ring-indigo-500/15 dark:ring-indigo-400/25 shadow-md bg-white"
                        />
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                        How can I help with your tickets?
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                        Ask or speak naturally about ticket statuses, SLA breaches, agents, or
                        customers.
                      </p>
                    </div>

                    <div
                      className={`grid gap-2.5 w-full ${
                        isPage ? 'grid-cols-1 sm:grid-cols-2 max-w-xl' : 'grid-cols-1'
                      }`}
                    >
                      {SUGGESTED_QUESTIONS.map(item => (
                        <button
                          key={item.prompt}
                          type="button"
                          disabled={isAsking}
                          onClick={() => handleSend(item.prompt)}
                          className="p-3 rounded-xl border border-slate-200/90 dark:border-indigo-200/15 bg-white dark:bg-[#151e3e] hover:bg-indigo-50/60 dark:hover:bg-indigo-500/15 hover:border-indigo-300 dark:hover:border-indigo-400/40 text-left transition-all group shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-200">
                              {item.title}
                            </span>
                            <Sparkles className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {item.prompt}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  history.map(msg => {
                    const isUser = msg.role === 'user';
                    if (isUser) {
                      return (
                        <div key={msg.id} className="flex justify-end">
                          <div className="max-w-[84%] rounded-2xl rounded-br-sm px-3.5 py-2.5 bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-xs sm:text-[13px] leading-relaxed shadow-sm">
                            <div className="break-words">{msg.content}</div>
                            <div className="mt-1 text-[10px] text-indigo-100/85 text-right">
                              {moment(msg.timestamp).format('hh:mm A')}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={msg.id} className="flex items-start gap-2.5">
                        <img
                          src={aivaLogo}
                          alt="Aiva"
                          className="h-7 w-7 rounded-full object-cover ring-1 ring-indigo-200 dark:ring-indigo-400/30 bg-white shrink-0 mt-0.5"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="rounded-2xl rounded-tl-sm px-3.5 py-3 bg-white dark:bg-[#161f40] border border-slate-200/90 dark:border-indigo-200/15 text-slate-800 dark:text-slate-100 text-xs sm:text-[13px] leading-relaxed shadow-sm">
                            <div className="space-y-0.5 break-words">
                              {renderFormattedMessage(msg.content, false)}
                            </div>

                            {msg.reason && (
                              <div className="mt-2.5 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-400/30 text-amber-800 dark:text-amber-200 text-[11px]">
                                <strong className="font-semibold">Note:</strong> {msg.reason}
                              </div>
                            )}

                            {msg.links && msg.links.length > 0 && (
                              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-indigo-200/10 flex flex-wrap gap-1.5">
                                {msg.links.map(link => (
                                  <button
                                    key={link.path}
                                    type="button"
                                    onClick={() => {
                                      navigate(link.path);
                                      if (variant === 'drawer' && onClose) onClose();
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/30 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-200 text-[11px] font-medium transition-colors"
                                  >
                                    <span>{link.label}</span>
                                    <ArrowUpRight className="h-3 w-3" />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 pl-1">
                            Aiva · {moment(msg.timestamp).format('hh:mm A')}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {isAsking && (
                  <div className="flex items-start gap-2.5">
                    <img
                      src={aivaLogo}
                      alt="Aiva"
                      className="h-7 w-7 rounded-full object-cover ring-1 ring-indigo-200 dark:ring-indigo-400/30 bg-white shrink-0 mt-0.5 animate-pulse"
                    />
                    <div className="rounded-2xl rounded-tl-sm px-4 py-2.5 bg-white dark:bg-[#161f40] border border-slate-200/90 dark:border-indigo-200/15 text-xs text-slate-500 dark:text-slate-300 shadow-sm">
                      Thinking...
                    </div>
                  </div>
                )}

                {lastErrorReason && (
                  <div className="rounded-xl px-3.5 py-2.5 text-xs bg-red-50 dark:bg-rose-500/10 border border-red-200 dark:border-rose-400/30 text-red-700 dark:text-rose-200">
                    <strong className="font-semibold">Question could not proceed:</strong>{' '}
                    {lastErrorReason}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Composer */}
            <div className="px-4 sm:px-5 pb-3 pt-2.5 bg-white dark:bg-[#0f1630] border-t border-slate-200/80 dark:border-indigo-200/15">
              <div className={isPage ? 'max-w-3xl mx-auto' : ''}>
                {isListening && (
                  <div className="mb-2 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-rose-500/15 border border-red-200 dark:border-rose-400/30 text-red-700 dark:text-rose-200 text-xs font-medium flex items-center justify-between">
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

                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-slate-200 dark:border-indigo-200/20 bg-slate-50/80 dark:bg-[#161f40] focus-within:bg-white dark:focus-within:bg-[#1a244a] focus-within:border-indigo-500 dark:focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/15 transition-all shadow-sm">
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
                    placeholder="Ask Aiva about tickets, SLA, users..."
                    className="flex-1 min-w-0 bg-transparent px-1 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    disabled={isAsking}
                    className={`p-2 rounded-xl transition-all shrink-0 ${
                      isListening
                        ? 'bg-red-600 text-white animate-pulse'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-indigo-600 dark:hover:text-indigo-300'
                    }`}
                    title={isListening ? 'Stop listening' : 'Speak to ask Aiva'}
                  >
                    {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    disabled={!input.trim() || isAsking}
                    onClick={() => handleSend()}
                    className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-slate-700/60 disabled:text-slate-400 dark:disabled:text-slate-500 text-white transition-colors shrink-0 shadow-sm"
                    title="Send question"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-[10px] text-center text-slate-400 dark:text-slate-500 mt-1.5">
                  Aiva answers using live ticketing data · 24h chat history
                </p>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Right-side Collapsible History Panel in Full-Screen Mode */}
      {isPage && showHistoryPanel && (
        <>
          <div
            className="md:hidden absolute inset-0 z-20 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setShowHistoryPanel(false)}
          />
          <aside className="absolute md:static inset-y-0 right-0 z-30 md:z-auto w-[85%] max-w-[320px] md:w-80 md:max-w-none md:shrink-0 border-l border-slate-200 dark:border-indigo-200/15 bg-white dark:bg-[#111834] md:bg-slate-50/80 md:dark:bg-[#101733] shadow-xl md:shadow-none flex flex-col">
            {historyListContent}
          </aside>
        </>
      )}
    </div>
  );
}

export default function AivaAssistant() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <>
      {/* Header Trigger Button */}
      <button
        type="button"
        onClick={() => {
          if (typeof window !== 'undefined' && window.innerWidth < 768) {
            navigate('/ai-assistant');
            return;
          }
          setOpen(prev => !prev);
        }}
        className="dash-aiva-btn inline-flex items-center gap-2 h-10 sm:h-[42px] px-2.5 sm:px-3.5 rounded-full border border-indigo-200/90 bg-indigo-50/90 hover:bg-indigo-100/90 dark:bg-indigo-500/15 dark:border-indigo-400/30 dark:hover:bg-indigo-500/25 text-indigo-900 dark:text-indigo-100 transition-all shadow-sm shrink-0"
        title="Ask Aiva AI Assistant"
      >
        <span className="relative flex h-6 w-6 shrink-0">
          <img
            src={aivaLogo}
            alt="Aiva"
            className="h-6 w-6 rounded-full object-cover border border-indigo-200 dark:border-indigo-400/40 bg-white"
          />
          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0f1630]" />
        </span>
        <span className="hidden sm:inline text-[12.5px] font-semibold tracking-tight">Aiva</span>
      </button>

      {/* Non-blocking Slide-Over Aiva Drawer rendered via Portal to escape Header backdrop-blur containing block */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-y-0 right-0 z-[70] flex justify-end pointer-events-none max-w-full">
            <AivaChatPanel variant="drawer" isOpen={open} onClose={() => setOpen(false)} />
          </div>,
          document.body
        )}
    </>
  );
}
