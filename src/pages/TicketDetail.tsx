// TicketDetail.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AllocateCCUser from 'components/AddCCModal';
import { TicketAttachmentsCard } from 'components/AttachmentsFile';
import CustomEditor from 'components/CostomEditor';
import CustomerInfoManage from 'components/CustomerInfoCard';
import InlineSelectBadge from 'components/InlineSelection';
import PrintOptionsModal from 'components/PrintOptionModal';
import PrintTicket from 'components/PrintTicket';
import { EditTicketButton } from 'components/TicketEditButton';
import { RemarkModal } from 'components/TicketStatusModal';
import { BusinessCountdown } from 'components/TicketTimer';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  File,
  FileText,
  GitMerge,
  Lock,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Send,
  ShieldAlert,
  Square,
  Star,
  Tag,
  User,
  UserCheck,
  X,
  Zap
} from 'lucide-react';
import moment from 'moment';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import 'react-quill/dist/quill.bubble.css';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { useLayout } from 'context/LayoutSideBarContext';
import { useNotifications } from 'context/NotificationContext';
import { useAuth } from 'context/AuthContext';
import { categoriesFn } from 'services/Category';
import { microServicesFn } from 'services/MicroService';
import { slaFn } from 'services/SLAConfiguration';
import {
  createCommentFn,
  createTicketAttachmentFn,
  mergeTicketFn,
  ticketFn,
  ticketsFn,
  updateTicketActionFn,
  updateTicketFn
} from 'services/Ticket';
import { usersOptionFn } from 'services/users';
import { MicroService, Ticket } from 'types/index';
import TicketActions from '../components/TicketActions';
import { supportLevelOptions } from './Ticket/ManageTickets';
import TicketDetailSkeleton from './Ticket/TicketDetailSkeleton';
import './print.css';

interface PriorityBadgeProps {
  priority?: string;
}

const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority = '' }) => {
  const colors: Record<string, string> = {
    Critical: '!bg-red-100 !text-red-800 !border-red-200',
    High: '!bg-orange-100 !text-orange-800 !border-orange-200',
    Medium: '!bg-amber-100 !text-amber-800 !border-amber-200',
    Low: '!bg-emerald-100 !text-emerald-800 !border-emerald-200'
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${colors[priority] || 'bg-slate-100 text-slate-700 border-slate-200'
        }`}
    >
      {priority || '—'}
    </span>
  );
};

const STATUS_OPTIONS = [
  'Open',
  'In Progress',
  'Waiting for Customer Response',
  'Waiting for Technical Team Response',
  'Resolved',
  'Closed'
];

const parseAttachmentUrls = (raw: any): string[] => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
  if (typeof raw !== 'string') return [];

  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
    } catch {
      return [];
    }
  }

  return trimmed
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
};

const isImageUrl = (url = ''): boolean => /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?|$)/i.test(url);

const getFileNameFromUrl = (url = ''): string => {
  try {
    const clean = url.split('?')[0];
    const last = clean.split('/').pop() || 'attachment';
    return decodeURIComponent(last).replace(/^\d+_/, '');
  } catch {
    return url.split('/').pop()?.split('?')[0] || 'attachment';
  }
};

const getInitials = (name = ''): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDuration = (totalSecs: number): string => {
  const safe = Math.max(0, Math.floor(totalSecs || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${h}h ${m}m ${s}s`;
};

const downloadAttachmentFile = async (url: string, preferredName?: string) => {
  const fileName = preferredName || getFileNameFromUrl(url);
  try {
    const fetchResponse = await fetch(url);
    const blob = await fetchResponse.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  } catch {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.target = '_blank';
    link.click();
  }
};

export default function TicketDetail() {
  const { sidebarCollapsed } = useLayout();
  const { user: authUser } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const mentionRef = useRef<HTMLDivElement | null>(null);
  const headerBarRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const conversationRef = useRef<HTMLDivElement | null>(null);

  const [headerHeight, setHeaderHeight] = useState(72);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printInternal, setPrintInternal] = useState(false);
  const [searchUser, setSearchUser] = useState('');
  const [mentionedUsers, setMentionedUsers] = useState<{ id: string; display: string }[]>([]);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [commentFilter, setCommentFilter] = useState<'all' | 'public' | 'internal' | 'system'>('all');
  const [sortNewestFirst, setSortNewestFirst] = useState(false);
  const [copiedField, setCopiedField] = useState<'ticket' | 'email' | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [liveWorkSeconds, setLiveWorkSeconds] = useState(0);
  const [showRightSidebar, setShowRightSidebar] = useState<boolean>(() => {
    const saved = localStorage.getItem('ticket_detail_show_right_panel');
    return saved !== 'false';
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isComposerLarge, setIsComposerLarge] = useState(false);
  const [composerHeight, setComposerHeight] = useState<number | null>(null);
  const [isComposerMinimized, setIsComposerMinimized] = useState(true);
  const [showSignaturePreview, setShowSignaturePreview] = useState(false);
  const [isConversationScrollable, setIsConversationScrollable] = useState(false);
  const [showQuickReplyMenu, setShowQuickReplyMenu] = useState(false);
  const [quickReplySearch, setQuickReplySearch] = useState('');
  const quickReplyRef = useRef<HTMLDivElement | null>(null);
  const [includeSignature, setIncludeSignature] = useState<boolean>(() => {
    const saved = localStorage.getItem('ticket_reply_include_signature');
    return saved !== 'false';
  });

  const userSignature = authUser?.signature || '';
  const hasUserSignature = Boolean(
    userSignature.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() || /<img\s/i.test(userSignature)
  );

  const toggleIncludeSignature = useCallback(() => {
    setIncludeSignature(prev => {
      const next = !prev;
      localStorage.setItem('ticket_reply_include_signature', String(next));
      return next;
    });
  }, []);

  const toggleRightSidebar = useCallback(() => {
    setShowRightSidebar(prev => {
      const next = !prev;
      localStorage.setItem('ticket_detail_show_right_panel', String(next));
      return next;
    });
  }, []);

  const handlePanelButtonClick = useCallback(() => {
    const desktopMinWidth = sidebarCollapsed ? 1024 : 1280;
    if (typeof window !== 'undefined' && window.innerWidth < desktopMinWidth) {
      setMobileDrawerOpen(prev => !prev);
    } else {
      toggleRightSidebar();
    }
  }, [sidebarCollapsed, toggleRightSidebar]);

  const startComposerResize = useCallback(
    (clientY: number) => {
      const startY = clientY;
      const editorEl = composerRef.current?.querySelector('.ProseMirror') as HTMLElement | null;
      const startHeight =
        composerHeight || editorEl?.getBoundingClientRect().height || (isComposerLarge ? 240 : 120);

      const onMove = (moveY: number) => {
        const delta = startY - moveY;
        const next = Math.min(Math.max(startHeight + delta, 96), Math.round(window.innerHeight * 0.6));
        setComposerHeight(next);
      };

      const handleMouseMove = (ev: MouseEvent) => onMove(ev.clientY);
      const handleTouchMove = (ev: TouchEvent) => {
        if (ev.touches[0]) onMove(ev.touches[0].clientY);
      };
      const cleanup = () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', cleanup);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', cleanup);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', cleanup);
      window.addEventListener('touchmove', handleTouchMove, { passive: true });
      window.addEventListener('touchend', cleanup);
    },
    [composerHeight, isComposerLarge]
  );

  const client = useQueryClient();
  const { markTicketAsSeen } = useNotifications();

  useEffect(() => {
    if (id) {
      markTicketAsSeen(Number(id));
    }
  }, [id, markTicketAsSeen]);

  const { data: slaData } = useQuery({ queryKey: ['sla-configs'], queryFn: slaFn });

  const { data: microServicesData } = useQuery({
    queryKey: ['micro-services', 'active'],
    queryFn: () => microServicesFn({ page: 1, limit: 200, activeOnly: true }),
    staleTime: 60_000
  });

  const activeMicroServices: MicroService[] = useMemo(
    () => microServicesData?.data || [],
    [microServicesData]
  );

  const filteredMicroServices = useMemo(() => {
    const q = quickReplySearch.trim().toLowerCase();
    if (!q) return activeMicroServices;
    return activeMicroServices.filter(
      s =>
        s.service_name.toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q)
    );
  }, [activeMicroServices, quickReplySearch]);

  useEffect(() => {
    if (!showQuickReplyMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (quickReplyRef.current && !quickReplyRef.current.contains(e.target as Node)) {
        setShowQuickReplyMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showQuickReplyMenu]);

  const handleSelectMicroService = (service: MicroService) => {
    const rawDesc = (service.description || '').trim();
    const formattedDesc = /<[a-z][\s\S]*>/i.test(rawDesc)
      ? rawDesc
      : `<p>${rawDesc
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r?\n/g, '<br />')}</p>`;

    const currentPlain = newMessage.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    const hasExisting = Boolean(currentPlain) || /<img\s/i.test(newMessage);

    setNewMessage(hasExisting ? `${newMessage}${formattedDesc}` : formattedDesc);
    setIsComposerMinimized(false);
    setShowQuickReplyMenu(false);
    setQuickReplySearch('');
    toast.success(`Inserted "${service.service_name}"`);
  };

  const { data: ticketsData } = useQuery({
    queryKey: ['ticket'],
    queryFn: () => ticketsFn({ status: '', priority: '' })
  });

  const {
    data: TicketDetail,
    isLoading,
    isFetching
  } = useQuery({
    queryKey: ['tickets-details', id],
    queryFn: () => ticketFn(Number(id)),
    refetchOnMount: 'always',
    staleTime: 0,
    refetchInterval: 30000,
    refetchIntervalInBackground: false
  });

  const ticket = TicketDetail?.data;

  // Measure fixed header height so main content never overlaps on any breakpoint
  useEffect(() => {
    const el = headerBarRef.current;
    if (!el) return;

    const updateHeight = () => {
      setHeaderHeight(el.offsetHeight || 72);
    };
    updateHeight();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [ticket?.id, ticket?.status, ticket?.subject, sidebarCollapsed]);

  // Close image preview lightbox on Escape
  useEffect(() => {
    if (!previewImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewImage]);

  // Live active work elapsed seconds while In Progress
  useEffect(() => {
    const baseSeconds = ticket?.time_spent_minutes || 0;
    const computeWorkSeconds = () => {
      if (ticket?.status === 'In Progress' && ticket?.start_timer_at) {
        const started = new Date(ticket.start_timer_at).getTime();
        if (!isNaN(started)) {
          const delta = Math.max(0, Math.floor((Date.now() - started) / 1000));
          return baseSeconds + delta;
        }
      }
      return baseSeconds;
    };

    setLiveWorkSeconds(computeWorkSeconds());
    if (ticket?.status !== 'In Progress' || !ticket?.start_timer_at) return;

    const timer = window.setInterval(() => {
      setLiveWorkSeconds(computeWorkSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, [ticket?.status, ticket?.start_timer_at, ticket?.time_spent_minutes]);

  // Scroll helpers visibility
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;

      setShowScrollTop(scrollTop > 280);
      setShowScrollBottom(scrollTop + windowHeight < docHeight - 280);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToComposer = () => {
    setIsComposerMinimized(false);
    setTimeout(() => {
      const editorEl = composerRef.current?.querySelector('.ProseMirror') as HTMLElement | null;
      editorEl?.focus();
    }, 60);
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopy = async (text: string, field: 'ticket' | 'email', label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedField(prev => (prev === field ? null : prev)), 1800);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  };

  const slaDatas = useMemo(
    () =>
      slaData?.data?.find(
        (val: any) =>
          (ticket?.sla_priority?.priority && val?.priority === ticket.sla_priority.priority) ||
          (ticket?.priority && val?.id === ticket.priority)
      ),
    [slaData, ticket?.sla_priority?.priority, ticket?.priority]
  );

  const canAllocate = ticket?.status !== 'Closed' && ticket?.status !== 'Merged';

  const { mutateAsync: createComment, isPending: isCreating } = useMutation({
    mutationFn: createCommentFn,
    onSuccess: (res: any) => {
      toast.success(res.data?.message || 'Reply sent successfully!');
      client.refetchQueries({ queryKey: ['tickets-details'] });
    }
  });

  const { mutate: createTicketAttachment } = useMutation({
    mutationFn: createTicketAttachmentFn,
    onSuccess: (res: any) => {
      toast.success(res.data?.message || 'Attachment uploaded!');
      client.refetchQueries({ queryKey: ['tickets-details'] });
    }
  });

  const { mutate: updateTicketProgress, isPending: isUpdatingProgress } = useMutation({
    mutationFn: updateTicketFn,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['tickets-details', id] });
    }
  });

  const { mutate: updateTicketStatus } = useMutation({
    mutationFn: updateTicketActionFn,
    onSuccess: (response: any) => {
      toast.success(response.message || 'Ticket updated successfully!');
      client.refetchQueries({ queryKey: ['tickets-details'] });
    }
  });

  const { mutate: mergeTicketStatus } = useMutation({
    mutationFn: mergeTicketFn,
    onSuccess: (response: any) => {
      toast.success(response.message || 'Ticket merged successfully!');
      client.refetchQueries({ queryKey: ['tickets-details'] });
    }
  });

  const { data: usersData } = useQuery({
    queryKey: ['users-option'],
    queryFn: () => usersOptionFn({})
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories-details'],
    queryFn: () => categoriesFn({ page: 1, limit: 1000 })
  });
  const categories = categoriesData?.data || [];

  const mentionData = useMemo(
    () =>
      usersData?.data?.map((u: any) => ({
        id: String(u.id),
        display: u.email || u.name || `${u.first_name || ''} ${u.last_name || ''}`.trim()
      })) || [],
    [usersData]
  );

  const searchUsersAsync = useCallback(
    async (query: string) => {
      setSearchUser(query);
      if (!mentionData.length) return [];
      const q = (query || '').toLowerCase();
      return mentionData.filter((u: any) => u.display.toLowerCase().includes(q));
    },
    [mentionData]
  );

  // Classify and count comments for filter tabs
  const classifiedComments = useMemo(() => {
    const comments = Array.isArray(ticket?.ticket_comments) ? ticket.ticket_comments : [];
    const mapped = comments.map((c: any) => {
      const cType = (c?.comment_type || '').toLowerCase();
      const explicitInternal =
        typeof c?.is_internal === 'boolean'
          ? c.is_internal
          : c?.is_internal == null
            ? null
            : Boolean(c.is_internal);

      let kind: 'system' | 'internal' | 'customer' | 'agent' = 'agent';
      if (cType === 'system') {
        kind = 'system';
      } else if (cType === 'email' || cType === 'email_reply' || Boolean(c?.ticket_comment_customers?.id || c?.customer_id)) {
        kind = 'customer';
      } else if (explicitInternal === true || (explicitInternal === null && cType === 'internal')) {
        kind = 'internal';
      }
      return { ...c, _kind: kind };
    });

    return sortNewestFirst ? [...mapped].reverse() : mapped;
  }, [ticket?.ticket_comments, sortNewestFirst]);

  const commentCounts = useMemo(() => {
    const counts = { all: classifiedComments.length, public: 0, internal: 0, system: 0 };
    for (const c of classifiedComments) {
      if (c._kind === 'system') counts.system++;
      else if (c._kind === 'internal') counts.internal++;
      else counts.public++;
    }
    return counts;
  }, [classifiedComments]);

  const filteredComments = useMemo(() => {
    if (commentFilter === 'all') return classifiedComments;
    if (commentFilter === 'public') return classifiedComments.filter((c: any) => c._kind === 'customer' || c._kind === 'agent');
    return classifiedComments.filter((c: any) => c._kind === commentFilter);
  }, [classifiedComments, commentFilter]);

  const hasComposerContent = useMemo(() => {
    const stripped = newMessage
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim();
    const hasInlineImg = /<img\s/i.test(newMessage);
    return stripped.length > 0 || hasInlineImg || attachments.length > 0;
  }, [newMessage, attachments.length]);

  if (isLoading) {
    return <TicketDetailSkeleton />;
  }

  if (!ticket && !isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
          <FileText className="h-6 w-6 text-slate-400" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900">Ticket not found</h3>
        <p className="text-sm text-slate-500 mt-1">This ticket may have been deleted or merged.</p>
        <button
          onClick={() => navigate('/tickets')}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to tickets
        </button>
      </div>
    );
  }

  const extractMentions = (text: string) => {
    const regex = /@\[(.+?)\]\((.+?)\)/g;
    const mentioned: { id: string; display: string }[] = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      mentioned.push({ id: match[2], display: match[1] });
    }
    return mentioned;
  };

  // Handlers
  const handleAllocateTicket = (ticketId: number, userId: number, reason?: string) => {
    updateTicketStatus({ id: ticketId, assigned_agent_id: Number(userId), action: 'Allocate', reason });
  };

  const handleMergeTickets = (parentTicketId: number, childTicketId: number, reason: string) => {
    mergeTicketStatus({ id: childTicketId, parent_id: parentTicketId, reason });
  };

  const handleReopenTicket = (ticketId: number, reason: string) => {
    updateTicketStatus({
      id: ticketId,
      status: 'Open',
      reopen_count: (ticket?.reopen_count || 0) + 1,
      last_reopened_at: new Date().toISOString(),
      action: 'ReOpen',
      reason
    });
  };

  const handleAddAttachment = (ticketId: number, fileName: string, file: File, isPublic: boolean) => {
    createTicketAttachment({ ticket_id: ticketId, file_name: fileName, file_path: file, is_public: isPublic });
  };

  const toPlainText = (val: string = '') =>
    val
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/\r?\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

  function parseIfArrayString(val: string): string[] {
    const s = val.trim();
    if (s.startsWith('[') && s.endsWith(']')) {
      try {
        const parsed = JSON.parse(s);
        return Array.isArray(parsed) ? parsed.map(String) : [val];
      } catch {
        return [val];
      }
    }
    return [val];
  }

  function buildConversation(allComments: any[]): string[] {
    const raw = (allComments || [])
      .filter(c => (c?.comment_type || '').toLowerCase() !== 'system')
      .map(c =>
        c.comment_type !== 'email_reply' && c.comment_type !== 'Email'
          ? 'Agent-' + (c?.email_body_text ?? c?.comment_text ?? '')
          : (c?.email_body_text ?? c?.comment_text ?? '')
      )
      .filter(Boolean)
      .map(toPlainText)
      .filter(Boolean);

    const flattened: string[] = raw.flatMap(parseIfArrayString);

    const out: string[] = [];
    for (const s of flattened) {
      if (!s) continue;
      if (out.length === 0 || out[out.length - 1] !== s) out.push(s);
    }
    return out;
  }

  async function postAskToAI(question: string, allComments: any[]) {
    const conversation = buildConversation(allComments);

    const { data } = await axios.post(
      'https://ai.dcctz.com/ticket-system/train-model',
      {
        question: String(question ?? '').trim(),
        conversation: JSON.stringify(conversation)
      },
      { headers: { 'Content-Type': 'application/json' } }
    );

    return data;
  }

  const handleStatusChange = (newStatus: string, remark: string) => {
    const updatedTicket = {
      ...ticket,
      status: newStatus as any,
      updatedAt: new Date().toISOString(),
      ...(remark && { reason: remark }),
      ...(newStatus === 'Resolved' && { resolved_at: new Date().toISOString() }),
      ...(newStatus === 'Closed' && { closed_at: new Date().toISOString() })
    };
    updateTicketProgress(updatedTicket);
  };

  const handleResolveWithRemark = async (remark: string) => {
    handleStatusChange('Resolved', remark);
    setShowResolveModal(false);
    try {
      await postAskToAI(ticket?.email_body_text || ticket?.description, ticket?.ticket_comments);
    } catch (err) {
      console.error('❌ AI ask error:', err);
    }
  };

  const handleCloseWithRemark = async (remark: string) => {
    handleStatusChange('Closed', remark);
    setShowCloseModal(false);
    try {
      await postAskToAI(ticket?.email_body_text || ticket?.description, ticket?.ticket_comments);
    } catch (err) {
      console.error('❌ AI ask error:', err);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setAttachments(prev => [...prev, ...files]);
    }
    e.target.value = '';
  };

  const handleComposerDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      setAttachments(prev => [...prev, ...files]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSendMessage = async () => {
    if (!hasComposerContent || isCreating) return;

    const cleanedText = newMessage.replace(/\@\[@(.+?)\]\((.+?)\)/g, '@$1');
    const regexMentions = extractMentions(newMessage);
    const mentionedUserIds = Array.from(
      new Set([
        ...mentionedUsers.map(m => String(m.id)),
        ...regexMentions.map(m => String(m.id))
      ].filter(Boolean))
    );

    const stripped = cleanedText.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    const finalCommentText =
      stripped.length > 0 || /<img\s/i.test(cleanedText)
        ? cleanedText
        : '<p>Attached file(s)</p>';

    const formData = new FormData();
    formData.append('ticket_id', ticket?.id || '');
    formData.append('is_internal', isInternal ? 'true' : 'false');
    formData.append('comment_type', isInternal ? 'internal' : 'public');
    formData.append('include_signature', includeSignature && hasUserSignature ? 'true' : 'false');
    if (mentionedUserIds.length > 0) {
      formData.append('mentioned_users', JSON.stringify(mentionedUserIds));
    }
    if (attachments.length > 0) {
      attachments.forEach(file => {
        formData.append('attachments', file);
      });
    }
    formData.append('comment_text', finalCommentText);

    await createComment(formData as any);

    setNewMessage('');
    setSearchUser('');
    setAttachments([]);
    setMentionedUsers([]);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'Critical':
        return 'text-red-700 bg-red-50 border-red-200';
      case 'High':
        return 'text-orange-700 bg-orange-50 border-orange-200';
      case 'Medium':
        return 'text-amber-700 bg-amber-50 border-amber-200';
      case 'Low':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      default:
        return 'text-slate-700 bg-slate-50 border-slate-200';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Open':
        return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'In Progress':
        return 'text-orange-700 bg-orange-50 border-orange-200';
      case 'Waiting for Customer Response':
        return 'text-amber-700 bg-amber-50 border-amber-200';
      case 'Waiting for Technical Team Response':
        return 'text-indigo-700 bg-indigo-50 border-indigo-200';
      case 'Resolved':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'Closed':
        return 'text-slate-700 bg-slate-100 border-slate-300';
      case 'Merged':
        return 'text-purple-700 bg-purple-50 border-purple-200';
      default:
        return 'text-slate-700 bg-slate-50 border-slate-200';
    }
  };

  const getSLAColor = (slaStatus: string) => {
    switch (slaStatus) {
      case 'Breached':
        return 'text-red-700 bg-red-50 border border-red-200';
      case 'Approaching':
        return 'text-amber-700 bg-amber-50 border border-amber-200';
      case 'Within':
      case 'Met':
      case 'Closed':
      case 'Resolved':
        return 'text-emerald-700 bg-emerald-50 border border-emerald-200';
      case 'Paused':
        return 'text-amber-800 bg-amber-100 border border-amber-300';
      case 'Pending':
        return 'text-blue-700 bg-blue-50 border border-blue-200';
      default:
        return 'text-slate-600 bg-slate-50 border border-slate-200';
    }
  };

  const ticketAttachments = parseAttachmentUrls(ticket?.attachment_urls);
  const responseSLA = ticket?.ticket_sla_history?.find((s: any) => s.sla_type === 'Response');
  const resolutionSLA = ticket?.ticket_sla_history?.find((s: any) => s.sla_type === 'Resolution');
  const isTicketStopped =
    ticket?.status === 'Resolved' || ticket?.status === 'Closed' || ticket?.status === 'Merged';
  const isSLAPaused =
    ticket?.sla_status === 'Paused' || ticket?.status === 'Waiting for Customer Response';

  const requesterName =
    ticket?.customer_name ||
    `${ticket?.customers?.first_name || ''} ${ticket?.customers?.last_name || ''}`.trim() ||
    ticket?.customer_email ||
    'Customer';
  const requesterEmail = ticket?.customer_email || ticket?.customers?.email || '';
  const assignedAgentName = ticket?.agents_user
    ? `${ticket.agents_user.first_name || ''} ${ticket.agents_user.last_name || ''}`.trim()
    : '';
  const ccCount = Array.isArray(ticket?.cc_of_ticket) ? ticket.cc_of_ticket.length : 0;

  const ticketTags = (() => {
    if (!ticket?.tags) return [];
    if (Array.isArray(ticket.tags)) return ticket.tags.filter(Boolean);
    if (typeof ticket.tags === 'string') {
      try {
        const parsed = JSON.parse(ticket.tags);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch {
        // comma-separated fallback
      }
      return ticket.tags
        .split(',')
        .map((t: string) => t.trim())
        .filter(Boolean);
    }
    return [];
  })();

  const csRating = ticket?.customer_satisfaction_rating ?? ticket?.customerSatisfaction;
  const csFeedback = ticket?.customer_feedback ?? ticket?.feedbackComment;

  const handlePrint = () => {
    setShowPrintModal(false);
    requestAnimationFrame(() => {
      window.print();
    });
  };

  return (
    <div className={`main-wrapper relative ${isComposerMinimized ? 'pb-20' : 'pb-64'}`}>
      {/* PINNED TOP WORKSPACE COMMAND BAR */}
      <div
        ref={headerBarRef}
        className={`fixed top-16 right-0 left-0 ${
          sidebarCollapsed ? 'md:left-16' : 'md:left-64'
        } z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs transition-all duration-300`}
      >
        <div
          className={`px-3 sm:px-5 py-2 flex flex-col gap-2 ${
            sidebarCollapsed
              ? 'lg:flex-row lg:items-center lg:justify-between lg:gap-3'
              : 'xl:flex-row xl:items-center xl:justify-between xl:gap-3'
          }`}
        >
          {/* Left: Back, Ticket # & Subject (+ Mobile Print/Edit) */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
              title="Go back"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => handleCopy(ticket?.ticket_number || '', 'ticket', 'Ticket number')}
              className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-mono text-xs font-bold border border-slate-200 transition-colors shrink-0 whitespace-nowrap"
              title="Copy ticket number"
            >
              <span>#{ticket?.ticket_number}</span>
              {copiedField === 'ticket' ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3 text-slate-400" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <h1
                className="text-sm sm:text-[15px] font-semibold text-slate-900 truncate leading-tight"
                title={ticket?.subject}
              >
                {ticket?.subject || 'Untitled Ticket'}
              </h1>
            </div>

            {/* Mobile/Tablet Quick Print & Edit */}
            <div
              className={`${
                sidebarCollapsed ? 'flex lg:hidden' : 'flex xl:hidden'
              } items-center gap-1.5 shrink-0`}
            >
              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                title="Print ticket"
              >
                <Printer className="h-4 w-4" />
              </button>
              <EditTicketButton ticket={ticket} size={15} />
            </div>
          </div>

          {/* Right: Inline Status/Priority, SLA Countdown & Unified Action Cluster */}
          <div
            className={`flex items-center justify-between flex-wrap gap-2 min-w-0 ${
              sidebarCollapsed ? 'lg:justify-end lg:flex-nowrap lg:shrink-0' : 'xl:justify-end xl:flex-nowrap xl:shrink-0'
            }`}
          >
            <div className="flex items-center flex-wrap gap-1.5 min-w-0">
              <InlineSelectBadge
                value={ticket?.status}
                options={STATUS_OPTIONS}
                disabled={ticket?.status === 'Closed' || ticket?.status === 'Merged'}
                className={getStatusColor(ticket?.status || '')}
                onChange={(newStatus: any) => {
                  if (newStatus === 'Resolved') {
                    setShowResolveModal(true);
                    return;
                  }
                  if (newStatus === 'Closed') {
                    setShowCloseModal(true);
                    return;
                  }
                  updateTicketProgress({
                    id: ticket.id,
                    status: newStatus
                  });
                }}
              />

              <InlineSelectBadge
                value={ticket?.sla_priority?.priority || '—'}
                options={slaData?.data?.map((p: any) => p.priority) || []}
                disabled={ticket?.status === 'Closed' || ticket?.status === 'Merged'}
                className={getPriorityColor(ticket?.sla_priority?.priority || '')}
                onChange={(priorityLabel: any) => {
                  const selected = slaData?.data?.find((p: any) => p.priority === priorityLabel);
                  if (!selected) return;

                  updateTicketProgress({
                    id: ticket.id,
                    priority: selected.id
                  });
                }}
              />

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold capitalize whitespace-nowrap ${getSLAColor(
                  ticket?.sla_status || ''
                )}`}
                title="SLA Health"
              >
                {ticket?.sla_status === 'Breached' && <ShieldAlert className="h-3.5 w-3.5" />}
                <span>SLA: {ticket?.sla_status || '—'}</span>
              </span>

              <BusinessCountdown
                workStartedAt={ticket?.sla_paused_at || ticket.created_at!}
                takenTime={ticket?.sla_taken_time_sec}
                totalSlaHours={slaDatas?.resolution_time_hours || 0}
                businessStartTime={slaDatas?.business_start_time || '09:00:00'}
                businessEndTime={slaDatas?.business_end_time || '18:00:00'}
                businessHoursOnly={slaDatas?.business_hours_only ?? true}
                includeWeekends={slaDatas?.include_weekends ?? false}
                slaDeadline={resolutionSLA?.target_time || ticket?.sla_deadline}
                isPaused={isSLAPaused}
                isStopped={isTicketStopped}
              />
            </div>

            <div
              className={`hidden ${
                sidebarCollapsed ? 'lg:block' : 'xl:block'
              } h-5 w-px bg-slate-200 mx-0.5 shrink-0`}
            />

            <div className="flex items-center gap-1.5 shrink-0">
              {ticket?.status !== 'Closed' && ticket?.status !== 'Merged' && (
                <>
                  {(ticket?.status === 'Open' ||
                    ticket?.status === 'Waiting for Customer Response' ||
                    ticket?.status === 'Waiting for Technical Team Response') && (
                    <button
                      type="button"
                      disabled={isUpdatingProgress || isFetching}
                      onClick={() => handleStatusChange('In Progress', '')}
                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-60 disabled:cursor-wait transition-all shadow-xs whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{ticket?.status === 'Open' ? 'Start Work' : 'Resume Work'}</span>
                    </button>
                  )}

                  {ticket?.status === 'In Progress' && (
                    <>
                      <button
                        type="button"
                        disabled={isUpdatingProgress || isFetching}
                        onClick={() => handleStatusChange('Open', '')}
                        className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200 disabled:opacity-60 disabled:cursor-wait transition-all whitespace-nowrap"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pause</span>
                      </button>
                      <button
                        type="button"
                        disabled={isUpdatingProgress || isFetching}
                        onClick={() => setShowResolveModal(true)}
                        className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-wait transition-all shadow-xs whitespace-nowrap"
                      >
                        <CheckCircle className="h-3.5 w-3.5" />
                        <span>Resolve</span>
                      </button>
                    </>
                  )}

                  {ticket?.status === 'Resolved' && (
                    <button
                      type="button"
                      disabled={isUpdatingProgress || isFetching}
                      onClick={() => setShowCloseModal(true)}
                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-60 disabled:cursor-wait transition-all shadow-xs whitespace-nowrap"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Close Ticket</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={scrollToComposer}
                    className="hidden sm:inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors whitespace-nowrap"
                    title="Jump to reply composer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Reply</span>
                  </button>
                </>
              )}

              <div className="flex items-center gap-1.5 pl-1 border-l border-slate-200">
                <button
                  type="button"
                  onClick={handlePanelButtonClick}
                  className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    showRightSidebar
                      ? 'border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                  }`}
                  title="Toggle ticket details panel"
                >
                  <span className={`${sidebarCollapsed ? 'lg:hidden' : 'xl:hidden'} inline-flex items-center gap-1.5`}>
                    <PanelRightOpen className="h-4 w-4" />
                    <span>Show Panel</span>
                  </span>
                  <span
                    className={`hidden ${sidebarCollapsed ? 'lg:inline-flex' : 'xl:inline-flex'} items-center gap-1.5`}
                  >
                    {showRightSidebar ? (
                      <>
                        <PanelRightClose className="h-4 w-4" />
                        <span>Hide Panel</span>
                      </>
                    ) : (
                      <>
                        <PanelRightOpen className="h-4 w-4" />
                        <span>Show Panel</span>
                      </>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(true)}
                  className={`${
                    sidebarCollapsed ? 'hidden lg:inline-flex' : 'hidden xl:inline-flex'
                  } h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-blue-700 hover:bg-blue-50 hover:border-blue-200 transition-colors`}
                  title="Print ticket"
                >
                  <Printer className="h-4 w-4" />
                </button>
                <div className={sidebarCollapsed ? 'hidden lg:inline-flex' : 'hidden xl:inline-flex'}>
                  <EditTicketButton ticket={ticket} size={15} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

                    {/* Dynamic Spacer matching exact fixed header height */}
                    <div style={{ height: Math.max(headerHeight + 4, 64) }} aria-hidden="true" />

                    {/* CONTEXTUAL STATUS BANNERS */}
                    <div className="space-y-2.5 mb-4">
                      {ticket?.is_merged && ticket?.parent_ticket && (
                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-900">
                          <div className="flex items-center gap-2.5 text-sm">
                            <GitMerge className="h-4 w-4 text-purple-600 shrink-0" />
                            <span>
                              This ticket was merged into parent ticket{' '}
                              <strong className="font-semibold">#{ticket.parent_ticket.ticket_number}</strong> —{' '}
                              <span className="text-purple-700">{ticket.parent_ticket.subject}</span>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(`/tickets/${ticket.parent_ticket.id}`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 transition-colors"
                          >
                            <span>Open Parent Ticket</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      {ticket?.sla_status === 'Breached' && !isTicketStopped && (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-900">
                          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
                            <ShieldAlert className="h-4 w-4 text-red-600 shrink-0" />
                            <span>
                              SLA Breached — Prioritized attention recommended.
                              {resolutionSLA?.target_time && (
                                <span className="text-red-700 font-normal ml-1.5">
                                  Target was {format(new Date(resolutionSLA.target_time), 'MMM d, yyyy · hh:mm a')}
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* MAIN 12-COLUMN ZENDESK WORKSPACE */}
                      <div
                        className={`grid grid-cols-1 ${sidebarCollapsed ? 'lg:grid-cols-12' : 'xl:grid-cols-12'
                          } gap-4 items-start`}
                      >
                        {/* PRIMARY THREAD & COMPOSER COLUMN */}
                        <div
                          className={`${showRightSidebar
                              ? sidebarCollapsed
                                ? 'lg:col-span-8'
                                : 'xl:col-span-8'
                              : sidebarCollapsed
                                ? 'lg:col-span-12'
                                : 'xl:col-span-12'
                            } flex flex-col gap-3 min-w-0`}
                        >
                          <div className="space-y-3">
                            {/* 1. TICKET SUBJECT & ORIGINAL REQUEST CARD */}
                            <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                              {/* Subject Header */}
                              <div className="p-3.5 sm:p-4 border-b border-slate-100 bg-gradient-to-b from-slate-50/70 to-white">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                  {ticket?.source && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 text-xs font-medium capitalize">
                                      <Mail className="h-3 w-3" />
                                      {ticket.source}
                                    </span>
                                  )}
                                  {ticket?.reopen_count > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 border border-orange-200 text-xs font-medium">
                                      <RotateCcw className="h-3 w-3" />
                                      Reopened {ticket.reopen_count}×
                                    </span>
                                  )}
                                  {ticketTags.map((tag: string, idx: number) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium"
                                    >
                                      <Tag className="h-3 w-3 text-slate-400" />
                                      {tag}
                                    </span>
                                  ))}
                                </div>

                                <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug break-words">
                                  {ticket?.subject || 'No Subject'}
                                </h2>

                                {/* Original Requester Meta Row */}
                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                                      {getInitials(requesterName)}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center flex-wrap gap-1.5">
                                        <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">{requesterName}</span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                          Original Request
                                        </span>
                                      </div>
                                      {requesterEmail && (
                                        <button
                                          type="button"
                                          onClick={() => handleCopy(requesterEmail, 'email', 'Requester email')}
                                          className="text-xs text-slate-500 hover:text-blue-600 flex items-center gap-1 truncate transition-colors"
                                          title="Copy email"
                                        >
                                          <span className="truncate">{requesterEmail}</span>
                                          {copiedField === 'email' ? (
                                            <Check className="h-3 w-3 text-emerald-600 shrink-0" />
                                          ) : (
                                            <Copy className="h-3 w-3 opacity-60 shrink-0" />
                                          )}
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    className="text-xs text-slate-500 flex items-center gap-1.5 shrink-0"
                                    title={ticket?.created_at ? format(new Date(ticket.created_at), 'PPpp') : ''}
                                  >
                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                    <span>
                                      {ticket?.created_at ? format(new Date(ticket.created_at), 'MMM d, yyyy · hh:mm a') : '—'}
                                    </span>
                                    {ticket?.created_at && (
                                      <span className="text-slate-400 hidden sm:inline">
                                        ({formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true })})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Email / Ticket Body */}
                              <div className="p-3.5 sm:p-4">
                                {ticket?.description ? (
                                  <div
                                    className="prose prose-sm max-w-none mail-description text-xs sm:text-sm text-slate-800"
                                    onClick={e => {
                                      const target = e.target as HTMLElement;
                                      if (target.tagName === 'IMG') {
                                        const src = (target as HTMLImageElement).src;
                                        if (src) setPreviewImage(src);
                                      }
                                    }}
                                    dangerouslySetInnerHTML={{ __html: ticket.description }}
                                  />
                                ) : (
                                  <p className="text-sm text-slate-400 italic">No description provided.</p>
                                )}

                                {/* Initial Ticket Attachments */}
                                {ticketAttachments.length > 0 && (
                                  <div className="mt-5 pt-4 border-t border-slate-100">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                                      <Paperclip className="h-3.5 w-3.5" />
                                      <span>Initial Attachments ({ticketAttachments.length})</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                      {ticketAttachments.map((attachmentUrl: string, idx: number) => {
                                        const fileName = getFileNameFromUrl(attachmentUrl);
                                        const isImg = isImageUrl(attachmentUrl);
                                        const ext = fileName.split('.').pop()?.toUpperCase()?.slice(0, 4) || 'FILE';

                                        return (
                                          <div
                                            key={idx}
                                            className="flex items-center justify-between gap-2 p-2.5 bg-slate-50/70 hover:bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-all"
                                          >
                                            <button
                                              type="button"
                                              onClick={() =>
                                                isImg
                                                  ? setPreviewImage(attachmentUrl)
                                                  : window.open(attachmentUrl, '_blank', 'noopener,noreferrer')
                                              }
                                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                                            >
                                              {isImg ? (
                                                <img
                                                  src={attachmentUrl}
                                                  alt={fileName}
                                                  className="h-10 w-10 object-cover rounded-md border border-slate-200 bg-white shrink-0"
                                                  onError={e => {
                                                    (e.target as HTMLImageElement).style.display = 'none';
                                                  }}
                                                />
                                              ) : (
                                                <div className="h-10 w-10 rounded-md border border-slate-200 bg-white flex items-center justify-center shrink-0">
                                                  <span className="text-[10px] font-bold text-blue-600">{ext}</span>
                                                </div>
                                              )}
                                              <div className="min-w-0 flex-1">
                                                <p className="text-xs font-semibold text-slate-800 truncate" title={fileName}>
                                                  {fileName}
                                                </p>
                                                <p className="text-[11px] text-slate-400">{isImg ? 'Image · Click to zoom' : ext}</p>
                                              </div>
                                            </button>

                                            <div className="flex items-center gap-0.5 shrink-0">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  isImg
                                                    ? setPreviewImage(attachmentUrl)
                                                    : window.open(attachmentUrl, '_blank', 'noopener,noreferrer')
                                                }
                                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                title={isImg ? 'Preview' : 'Open'}
                                              >
                                                {isImg ? <Maximize2 className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => downloadAttachmentFile(attachmentUrl, fileName)}
                                                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                                                title="Download"
                                              >
                                                <Download className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </section>

                            {/* 2. CONVERSATION & ACTIVITY TIMELINE CARD (Only shown when conversations exist) */}
                            {commentCounts.all > 0 && (
                              <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                                {/* Timeline Toolbar Header */}
                                  <div className="px-3.5 sm:px-5 py-3 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2.5">
                                      <MessageSquare className="h-4 w-4 text-slate-500" />
                                      <h2 className="text-sm sm:text-base font-semibold text-slate-900">Conversation</h2>
                                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-200/80 text-slate-700">
                                        {commentCounts.all}
                                      </span>
                                    </div>

                                      <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 max-w-full">
                                        {/* Filter Tabs */}
                                          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/60 border border-slate-200 text-xs overflow-x-auto max-w-full">
                                            {(
                                              [
                                                { key: 'all', label: `All (${commentCounts.all})` },
                                                { key: 'public', label: `Replies (${commentCounts.public})` },
                                                { key: 'internal', label: `Internal (${commentCounts.internal})` },
                                                { key: 'system', label: `Activity (${commentCounts.system})` }
                                              ] as const
                                            ).map(tab => (
                                              <button
                                                key={tab.key}
                                                type="button"
                                                onClick={() => setCommentFilter(tab.key)}
                                                className={`px-2.5 py-1 rounded-md font-medium transition-all ${commentFilter === tab.key
                                                  ? 'bg-white text-slate-900 shadow-sm'
                                                  : 'text-slate-600 hover:text-slate-900'
                                                  }`}
                                              >
                                                {tab.label}
                                              </button>
                                            ))}
                                          </div>

                                          {/* Sort Toggle */}
                                          <button
                                            type="button"
                                            onClick={() => setSortNewestFirst(prev => !prev)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                                            title="Toggle chronological order"
                                          >
                                            {sortNewestFirst ? (
                                              <>
                                                <ArrowDown className="h-3.5 w-3.5" />
                                                <span>Newest</span>
                                              </>
                                            ) : (
                                              <>
                                                <ArrowUp className="h-3.5 w-3.5" />
                                                <span>Oldest</span>
                                              </>
                                            )}
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => setIsConversationScrollable(prev => !prev)}
                                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${isConversationScrollable
                                              ? 'bg-blue-50 border-blue-200 text-blue-700'
                                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                              }`}
                                            title="Toggle conversation inner scroll"
                                          >
                                            {isConversationScrollable ? 'Inner Scroll' : 'Full Height'}
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => setShowPrintModal(true)}
                                            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-blue-700 hover:border-blue-200 hover:bg-blue-50 transition-colors"
                                            title="Print conversation"
                                          >
                                            <Printer className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Conversation Feed */}
                                      <div
                                        ref={conversationRef}
                                        className={`p-4 sm:p-5 space-y-3.5 bg-slate-50/30 ${isConversationScrollable ? 'max-h-[380px] overflow-y-auto' : ''
                                          }`}
                                      >
                                        {filteredComments.length === 0 ? (
                                          <div className="text-center py-10 px-4">
                                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-2.5">
                                              <MessageSquare className="h-5 w-5 text-slate-400" />
                                            </div>
                                            <p className="text-sm font-medium text-slate-700">
                                              {commentFilter === 'all' ? 'No replies yet' : `No ${commentFilter} entries`}
                                            </p>
                                            <p className="text-xs text-slate-400 mt-0.5">
                                              {commentFilter === 'all'
                                                ? 'Send a public reply or internal note below to start the conversation.'
                                                : 'Switch filters above to view other ticket activity.'}
                                            </p>
                                          </div>
                                        ) : (
                                          filteredComments.map((response: any) => {
                                            const commentAttachments = parseAttachmentUrls(response?.attachment_urls);
                                            const authorName = response?.ticket_comment_customers?.first_name
                                              ? `${response.ticket_comment_customers.first_name} ${response.ticket_comment_customers.last_name || ''
                                                }`.trim()
                                              : response?.ticket_comment_users?.first_name
                                                ? `${response.ticket_comment_users.first_name} ${response.ticket_comment_users.last_name || ''
                                                  }`.trim()
                                                : response?._kind === 'customer'
                                                  ? requesterName
                                                  : 'System';
                                            const authorEmail =
                                              response?.ticket_comment_customers?.email || response?.ticket_comment_users?.email || '';
                                            const formattedDate = response?.created_at
                                              ? moment(response.created_at).calendar(null, {
                                                sameDay: '[Today] hh:mm A',
                                                lastDay: '[Yesterday] hh:mm A',
                                                lastWeek: 'DD/MM/YYYY hh:mm A',
                                                sameElse: 'DD/MM/YYYY hh:mm A'
                                              })
                                              : '—';

                                            // Compact System Audit Timeline Row
                                            if (response._kind === 'system') {
                                              return (
                                                <div
                                                  key={response.id}
                                                  className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-slate-100/80 border border-slate-200/80 text-xs text-slate-600"
                                                >
                                                  <div className="flex items-start gap-2.5 min-w-0">
                                                    <div className="mt-0.5 h-5 w-5 rounded-full bg-white border border-slate-200 flex items-center justify-center shrink-0">
                                                      <Activity className="h-3 w-3 text-slate-500" />
                                                    </div>
                                                    <div className="min-w-0">
                                                      <div
                                                        className="text-xs leading-relaxed text-slate-700 break-words"
                                                        dangerouslySetInnerHTML={{
                                                          __html: response.comment_text || response.email_body_text || ''
                                                        }}
                                                      />
                                                      {authorName !== 'System' && (
                                                        <span className="text-[11px] text-slate-400">by {authorName}</span>
                                                      )}
                                                    </div>
                                                  </div>
                                                  <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0 mt-0.5">
                                                    {formattedDate}
                                                  </span>
                                                </div>
                                              );
                                            }

                                            const isCustomerMsg = response._kind === 'customer';
                                            const isNoteMsg = response._kind === 'internal';

                                            return (
                                              <article
                                                key={response.id}
                                                className={`rounded-xl border p-4 sm:p-5 transition-all ${isNoteMsg
                                                  ? 'bg-amber-50/75 border-amber-200 border-l-4 border-l-amber-400'
                                                  : isCustomerMsg
                                                    ? 'bg-white border-slate-200 border-l-4 border-l-blue-500 shadow-sm'
                                                    : 'bg-white border-slate-200 border-l-4 border-l-emerald-500 shadow-sm'
                                                  }`}
                                              >
                                                {/* Message Header */}
                                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/60">
                                                  <div className="flex items-center gap-2.5 min-w-0">
                                                    {response?.ticket_comment_users?.avatar ? (
                                                      <img
                                                        src={response.ticket_comment_users.avatar}
                                                        alt={authorName}
                                                        className="h-8 w-8 rounded-full object-cover border border-slate-200 shrink-0"
                                                      />
                                                    ) : (
                                                      <div
                                                        className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${isCustomerMsg
                                                          ? 'bg-blue-100 text-blue-700'
                                                          : isNoteMsg
                                                            ? 'bg-amber-200/80 text-amber-900'
                                                            : 'bg-emerald-100 text-emerald-700'
                                                          }`}
                                                      >
                                                        {getInitials(authorName)}
                                                      </div>
                                                    )}

                                                    <div className="min-w-0">
                                                      <div className="flex items-center flex-wrap gap-2">
                                                        <span className="text-sm font-semibold text-slate-900 capitalize truncate">
                                                          {authorName}
                                                        </span>

                                                        {isNoteMsg ? (
                                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300/70">
                                                            <Lock className="h-3 w-3" />
                                                            Internal Note
                                                          </span>
                                                        ) : isCustomerMsg ? (
                                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                                            <Mail className="h-3 w-3" />
                                                            Customer Reply
                                                          </span>
                                                        ) : (
                                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            <Send className="h-3 w-3" />
                                                            Public Reply
                                                          </span>
                                                        )}
                                                      </div>
                                                      {authorEmail && (
                                                        <p className="text-[11px] text-slate-400 truncate">{authorEmail}</p>
                                                      )}
                                                    </div>
                                                  </div>

                                                  <span
                                                    className="text-xs text-slate-500 whitespace-nowrap"
                                                    title={response?.created_at ? format(new Date(response.created_at), 'PPpp') : ''}
                                                  >
                                                    {formattedDate}
                                                  </span>
                                                </div>

                                                {/* Message Body */}
                                                <div
                                                  className="mt-3 text-sm text-slate-800 mail-description"
                                                  onClick={e => {
                                                    const target = e.target as HTMLElement;
                                                    if (target.tagName === 'IMG') {
                                                      const src = (target as HTMLImageElement).src;
                                                      if (src) setPreviewImage(src);
                                                    }
                                                  }}
                                                  dangerouslySetInnerHTML={{
                                                    __html: response.comment_text || response.email_body_text || ''
                                                  }}
                                                />

                                                {/* Message Attachments */}
                                                {commentAttachments.length > 0 && (
                                                  <div className="mt-4 pt-3 border-t border-slate-200/60">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                                      {commentAttachments.map((val: string, i: number) => {
                                                        const fileName = getFileNameFromUrl(val);
                                                        const isImg = isImageUrl(val);
                                                        const ext = fileName.split('.').pop()?.toUpperCase()?.slice(0, 4) || 'FILE';

                                                        return (
                                                          <div
                                                            key={i}
                                                            className="flex items-center justify-between gap-2 p-2 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-all"
                                                          >
                                                            <button
                                                              type="button"
                                                              onClick={() =>
                                                                isImg
                                                                  ? setPreviewImage(val)
                                                                  : window.open(val, '_blank', 'noopener,noreferrer')
                                                              }
                                                              className="flex items-center gap-2 min-w-0 flex-1 text-left"
                                                            >
                                                              {isImg ? (
                                                                <img
                                                                  src={val}
                                                                  alt={fileName}
                                                                  className="h-9 w-9 object-cover rounded border border-slate-200 shrink-0"
                                                                  onError={e => {
                                                                    (e.target as HTMLImageElement).style.display = 'none';
                                                                  }}
                                                                />
                                                              ) : (
                                                                <div className="h-9 w-9 rounded border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                                                                  <span className="text-[10px] font-bold text-blue-600">{ext}</span>
                                                                </div>
                                                              )}
                                                              <div className="min-w-0 flex-1">
                                                                <p className="text-xs font-medium text-slate-800 truncate" title={fileName}>
                                                                  {fileName}
                                                                </p>
                                                                <p className="text-[11px] text-slate-400">{isImg ? 'Image' : ext}</p>
                                                              </div>
                                                            </button>

                                                            <div className="flex items-center gap-0.5 shrink-0">
                                                              <button
                                                                type="button"
                                                                onClick={() =>
                                                                  isImg
                                                                    ? setPreviewImage(val)
                                                                    : window.open(val, '_blank', 'noopener,noreferrer')
                                                                }
                                                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                                title={isImg ? 'Preview' : 'Open'}
                                                              >
                                                                {isImg ? (
                                                                  <Maximize2 className="h-3.5 w-3.5" />
                                                                ) : (
                                                                  <ExternalLink className="h-3.5 w-3.5" />
                                                                )}
                                                              </button>
                                                              <button
                                                                type="button"
                                                                onClick={() => downloadAttachmentFile(val, fileName)}
                                                                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors"
                                                                title="Download"
                                                              >
                                                                <Download className="h-3.5 w-3.5" />
                                                              </button>
                                                            </div>
                                                          </div>
                                                        );
                                                      })}
                                                    </div>
                                                  </div>
                                                )}
                                              </article>
                                            );
                                          })
                                        )}
                                      </div>
                                    </section>
            )}
                                  </div>

                                  {/* 3. PINNED BOTTOM REPLY COMPOSER (ALWAYS VISIBLE AT BOTTOM) */}
                                  <section
                                    className={`fixed bottom-2 z-30 bg-white rounded-xl shadow-xl border border-slate-200 transition-all duration-300 left-3 right-3 ${sidebarCollapsed ? 'md:left-20' : 'md:left-[17rem]'
                                      } ${showRightSidebar
                                        ? sidebarCollapsed
                                          ? 'md:right-4 lg:right-[calc((100vw-2rem)/3)]'
                                          : 'md:right-4 xl:right-[calc((100vw-14rem)/3)]'
                                        : 'md:right-4'
                                      }`}
          >
                                  <div ref={composerRef}>
                                    {ticket.status !== 'Closed' && ticket.status !== 'Merged' ? (
                                      isComposerMinimized ? (
                                        <div
                                          className={`px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 transition-colors ${isInternal ? 'bg-amber-50/70' : 'bg-white'
                                            }`}
                                        >
                                          <div className="flex items-center gap-2 min-w-0 flex-1">
                                            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 shrink-0">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setIsInternal(false);
                                                  setIsComposerMinimized(false);
                                                }}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${!isInternal
                                                  ? 'bg-white text-blue-700 shadow-sm'
                                                  : 'text-slate-600 hover:text-slate-900'
                                                  }`}
                                              >
                                                <Mail className="h-3.5 w-3.5" />
                                                <span>Public Reply</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setIsInternal(true);
                                                  setIsComposerMinimized(false);
                                                }}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${isInternal
                                                  ? 'bg-amber-400 text-amber-950 shadow-sm'
                                                  : 'text-slate-600 hover:text-slate-900'
                                                  }`}
                                              >
                                                <Lock className="h-3.5 w-3.5" />
                                                <span>Internal Note</span>
                                              </button>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => setIsComposerMinimized(false)}
                                              className="hidden sm:block flex-1 min-w-0 text-left px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 text-xs text-slate-500 truncate transition-colors"
                                            >
                                              {isInternal
                                                ? 'Click to write an internal note...'
                                                : `Write a reply to ${requesterEmail || 'customer'}...`}
                                            </button>
                                            {hasComposerContent && (
                                              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-semibold shrink-0">
                                                Draft
                                              </span>
                                            )}
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setIsComposerMinimized(false);
                                              setShowQuickReplyMenu(true);
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-[11px] font-semibold text-indigo-700 transition-colors shrink-0"
                                            title="Insert pre-defined Quick Reply from Micro Services"
                                          >
                                            <Zap className="h-3 w-3" />
                                            <span className="hidden sm:inline">Quick Reply</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setIsComposerMinimized(false)}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition-colors shrink-0"
                                            title="Expand reply input"
                                          >
                                            <ChevronUp className="h-3 w-3" />
                                            <span>Expand</span>
                                          </button>
                                        </div>
                                      ) : (
                                        <div
                                          ref={mentionRef}
                                          onDragOver={e => {
                                            e.preventDefault();
                                            setIsDraggingFiles(true);
                                          }}
                                          onDragLeave={() => setIsDraggingFiles(false)}
                                          onDrop={handleComposerDrop}
                                          className={`rounded-xl transition-colors ${isInternal ? 'bg-amber-50/40' : 'bg-white'
                                            } ${isDraggingFiles ? 'ring-2 ring-blue-400 ring-inset bg-blue-50/40' : ''}`}
                                        >
                                          {/* Drag Resize Handle */}
                                          <div
                                            onMouseDown={e => {
                                              e.preventDefault();
                                              startComposerResize(e.clientY);
                                            }}
                                            onTouchStart={e => {
                                              if (e.touches[0]) startComposerResize(e.touches[0].clientY);
                                            }}
                                            title="Drag up or down to resize reply box"
                                            className="w-full flex items-center justify-center py-1.5 cursor-ns-resize select-none group border-b border-slate-100 hover:bg-slate-50 rounded-t-xl"
                                          >
                                            <span className="w-10 h-1 rounded-full bg-slate-300 group-hover:bg-blue-400 transition-colors" />
                                          </div>
                                          <div className="p-2.5 sm:p-3">
                                          {/* Public Reply vs Internal Note Tab Switcher */}
                                          <div className="flex items-center justify-between gap-1.5 mb-1.5 min-w-0">
                                            <div className="flex items-center gap-1.5 shrink-0">
                                              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 shrink-0">
                                                <button
                                                  type="button"
                                                  onClick={() => setIsInternal(false)}
                                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-all ${!isInternal
                                                    ? 'bg-white text-blue-700 shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                    }`}
                                                >
                                                  <Mail className="h-3 w-3 shrink-0" />
                                                  <span>Public Reply</span>
                                                </button>

                                                <button
                                                  type="button"
                                                  onClick={() => setIsInternal(true)}
                                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-all ${isInternal
                                                    ? 'bg-amber-400 text-amber-950 shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                    }`}
                                                >
                                                  <Lock className="h-3 w-3 shrink-0" />
                                                  <span>Internal Note</span>
                                                </button>
                                              </div>

                                              {/* Quick Reply / Micro Service Picker */}
                                              <div className="relative shrink-0" ref={quickReplyRef}>
                                                <button
                                                  type="button"
                                                  onClick={() => setShowQuickReplyMenu(prev => !prev)}
                                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap transition-colors ${showQuickReplyMenu
                                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                                                    }`}
                                                  title="Select a pre-defined micro service reply template"
                                                >
                                                  <Zap className="h-3 w-3 shrink-0" />
                                                  <span className="hidden sm:inline">Quick Reply</span>
                                                  <ChevronUp
                                                    className={`h-3 w-3 transition-transform ${showQuickReplyMenu ? '' : 'rotate-180'
                                                      }`}
                                                  />
                                                </button>

                                                {showQuickReplyMenu && (
                                                  <div className="absolute left-0 bottom-full mb-2 w-72 sm:w-80 rounded-xl bg-white border border-slate-200 shadow-xl z-40 overflow-hidden">
                                                    <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                                                      <input
                                                        type="text"
                                                        value={quickReplySearch}
                                                        onChange={e => setQuickReplySearch(e.target.value)}
                                                        placeholder="Search micro services..."
                                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                                        autoFocus
                                                      />
                                                    </div>
                                                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                                                      {filteredMicroServices.length === 0 ? (
                                                        <div className="px-3 py-4 text-center text-xs text-slate-400">
                                                          {activeMicroServices.length === 0
                                                            ? 'No active micro services configured in Settings yet.'
                                                            : 'No matching micro services found.'}
                                                        </div>
                                                      ) : (
                                                        filteredMicroServices.map(service => {
                                                          const snippet = (service.description || '')
                                                            .replace(/<[^>]*>/g, ' ')
                                                            .replace(/&nbsp;/gi, ' ')
                                                            .replace(/\s+/g, ' ')
                                                            .trim();
                                                          return (
                                                            <button
                                                              key={service.id}
                                                              type="button"
                                                              onClick={() => handleSelectMicroService(service)}
                                                              className="w-full text-left px-3 py-2 hover:bg-indigo-50/70 transition-colors"
                                                            >
                                                              <div className="flex items-center justify-between gap-2">
                                                                <span className="text-xs font-semibold text-slate-800 truncate">
                                                                  {service.service_name}
                                                                </span>
                                                                {service.category && (
                                                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-medium shrink-0">
                                                                    {service.category}
                                                                  </span>
                                                                )}
                                                              </div>
                                                              <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                                                                {snippet || '[Formatted Reply Template]'}
                                                              </p>
                                                            </button>
                                                          );
                                                        })
                                                      )}
                                                    </div>
                                                  </div>
                                                )}
                                              </div>
                                            </div>

                                            {/* Audience Preview Pill, Expand & Less Toggle */}
                                            <div className="text-[11px] text-slate-500 flex items-center justify-end gap-1.5 min-w-0 flex-1">
                                              {isInternal ? (
                                                <span
                                                  className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100/80 text-amber-800 border border-amber-200 font-medium truncate max-w-full"
                                                  title="Private to agents & @mentioned users"
                                                >
                                                  <Lock className="h-3 w-3 shrink-0" />
                                                  <span className="truncate">Private to agents &amp; @mentioned users</span>
                                                </span>
                                              ) : (
                                                <span
                                                  className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium truncate max-w-full"
                                                  title={`To: ${requesterEmail || 'Customer'}${ccCount > 0 ? ` (+${ccCount} CC)` : ''}`}
                                                >
                                                  <Mail className="h-3 w-3 shrink-0" />
                                                  <span className="truncate">
                                                    To: {requesterEmail || 'Customer'}
                                                    {ccCount > 0 ? ` (+${ccCount} CC)` : ''}
                                                  </span>
                                                </span>
                                              )}
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setComposerHeight(null);
                                                  setIsComposerLarge(prev => !prev);
                                                }}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-medium whitespace-nowrap transition-colors shrink-0"
                                                title={isComposerLarge ? 'Shrink reply editor' : 'Make reply editor large'}
                                              >
                                                {isComposerLarge ? (
                                                  <>
                                                    <Minimize2 className="h-3 w-3" />
                                                    <span className="hidden md:inline">Compact</span>
                                                  </>
                                                ) : (
                                                  <>
                                                    <Maximize2 className="h-3 w-3" />
                                                    <span className="hidden md:inline">Large</span>
                                                  </>
                                                )}
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setIsComposerMinimized(true)}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-medium whitespace-nowrap transition-colors shrink-0"
                                                title="Minimize reply box to compact bar"
                                              >
                                                <ChevronDown className="h-3 w-3" />
                                                <span className="hidden md:inline">Less</span>
                                              </button>
                                            </div>
                                          </div>

                                          {/* Rich TipTap Editor (Always rendered cleanly) */}
                                          <CustomEditor
                                            value={newMessage}
                                            isInternal={isInternal}
                                            expanded={isComposerLarge}
                                            editorHeight={composerHeight}
                                            searchUsers={searchUsersAsync}
                                            mentionData={mentionData}
                                            placeholder={
                                              isInternal
                                                ? 'Write an internal note for your team (customer will NOT see this)...'
                                                : 'Write a reply to the customer (emailed directly to requester & CCs)...'
                                            }
                                            onSubmitShortcut={handleSendMessage}
                                            onChange={(html, mentions) => {
                                              setNewMessage(html);
                                              setMentionedUsers(mentions);
                                            }}
                                          />

                                          {/* Compact User Email Signature Strip (Expandable Preview) */}
                                          {includeSignature && hasUserSignature && (
                                            <div className="mt-1.5 px-2.5 py-1 rounded-lg border border-dashed border-slate-300 bg-slate-50/70">
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-[11px] font-medium text-slate-500">
                                                  Email signature will be appended with this reply
                                                </span>
                                                <div className="flex items-center gap-2 shrink-0">
                                                  <button
                                                    type="button"
                                                    onClick={() => setShowSignaturePreview(prev => !prev)}
                                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                                                  >
                                                    {showSignaturePreview ? (
                                                      <>
                                                        <EyeOff className="h-3 w-3" />
                                                        <span>Hide</span>
                                                      </>
                                                    ) : (
                                                      <>
                                                        <Eye className="h-3 w-3" />
                                                        <span>Preview</span>
                                                      </>
                                                    )}
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={toggleIncludeSignature}
                                                    className="text-[11px] font-medium text-slate-500 hover:text-red-600"
                                                  >
                                                    Remove
                                                  </button>
                                                </div>
                                              </div>
                                              {showSignaturePreview && (
                                                <div
                                                  className="mt-1.5 pt-1.5 border-t border-slate-200 prose prose-sm max-w-none text-xs text-slate-600 max-h-[85px] overflow-y-auto"
                                                  dangerouslySetInnerHTML={{ __html: userSignature }}
                                                />
                                              )}
                                            </div>
                                          )}

                                          {/* Mentioned Users Bar */}
                                          {mentionedUsers.length > 0 && (
                                            <div className="mt-2.5 flex items-center flex-wrap gap-1.5">
                                              <span className="text-xs font-medium text-slate-500">Notifying:</span>
                                              {Array.from(new Map(mentionedUsers.map(m => [m.id, m])).values()).map((m, i) => {
                                                const name = m.display.startsWith('@') ? m.display.slice(1) : m.display;
                                                return (
                                                  <span
                                                    key={m.id || i}
                                                    className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium"
                                                  >
                                                    @{name}
                                                  </span>
                                                );
                                              })}
                                            </div>
                                          )}

                                          {/* Staged Attachments Strip */}
                                          {attachments.length > 0 && (
                                            <div className="mt-3 flex flex-wrap gap-2">
                                              {attachments.map((file, index) => {
                                                const isImg = file.type.startsWith('image/');
                                                return (
                                                  <div
                                                    key={`${file.name}-${index}`}
                                                    className="inline-flex items-center gap-2 pl-2 pr-1.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs"
                                                  >
                                                    {isImg ? (
                                                      <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                                    ) : (
                                                      <File className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                                    )}
                                                    <span className="font-medium text-slate-800 max-w-[160px] truncate">{file.name}</span>
                                                    <span className="text-[11px] text-slate-400">
                                                      {file.size > 1024 * 1024
                                                        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                                                        : `${Math.max(1, Math.round(file.size / 1024))} KB`}
                                                    </span>
                                                    <button
                                                      type="button"
                                                      onClick={() => removeAttachment(index)}
                                                      className="p-0.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                      title="Remove file"
                                                    >
                                                      <X className="h-3.5 w-3.5" />
                                                    </button>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          )}

                                          {/* Composer Footer */}
                                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                                                <Paperclip className="h-3.5 w-3.5 text-slate-500" />
                                                <span>Attach Files</span>
                                                <input
                                                  type="file"
                                                  multiple
                                                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
                                                  onChange={handleFileSelect}
                                                  className="hidden"
                                                />
                                              </label>
                                              <span className="text-[11px] text-slate-400 hidden sm:inline">
                                                or drag &amp; drop files here
                                              </span>
                                              {hasUserSignature ? (
                                                <button
                                                  type="button"
                                                  onClick={toggleIncludeSignature}
                                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${includeSignature
                                                    ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                                    }`}
                                                  title="Toggle appending your email signature"
                                                >
                                                  <Check className={`h-3 w-3 ${includeSignature ? 'opacity-100' : 'opacity-30'}`} />
                                                  <span>Signature {includeSignature ? 'On' : 'Off'}</span>
                                                </button>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => navigate('/profile')}
                                                  className="text-[11px] font-medium text-blue-600 hover:underline"
                                                >
                                                  + Add Signature
                                                </button>
                                              )}
                                            </div>

                                            <div className="flex items-center gap-2.5 ml-auto">
                                              <span className="text-[11px] text-slate-400 hidden md:inline">Ctrl + Enter to send</span>
                                              <button
                                                type="button"
                                                onClick={handleSendMessage}
                                                disabled={!hasComposerContent || isCreating}
                                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed ${isInternal
                                                  ? 'bg-amber-600 hover:bg-amber-700'
                                                  : 'bg-blue-600 hover:bg-blue-700'
                                                  }`}
                                              >
                                                {isCreating ? (
                                                  <>
                                                    <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                    <span>Sending...</span>
                                                  </>
                                                ) : (
                                                  <>
                                                    {isInternal ? <Lock className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                                                    <span>{isInternal ? 'Save Internal Note' : 'Send Public Reply'}</span>
                                                  </>
                                                )}
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                      )
                                    ) : (
                                      <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600">
                                          <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                                          <span>
                                            This ticket is <strong>{ticket.status}</strong>. Replies are disabled until reopened.
                                          </span>
                                        </div>
                                        {ticket.status === 'Closed' && (
                                          <button
                                            type="button"
                                            onClick={() => handleReopenTicket(ticket.id, 'Reopened to add follow-up reply')}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 text-xs font-semibold transition-colors"
                                          >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            <span>Reopen Ticket</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  <div ref={bottomRef} />
                              </section>
        </div>

                          {/* RIGHT INSPECTOR SIDEBAR (Desktop column / Phone & Tablet Drawer) */}
                          {mobileDrawerOpen && (
                            <div
                              className={`fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] z-40 ${
                                sidebarCollapsed ? 'lg:hidden' : 'xl:hidden'
                              }`}
                              onClick={() => setMobileDrawerOpen(false)}
                            />
                          )}
                          {(showRightSidebar || mobileDrawerOpen) && (
                              <aside
                                className={`space-y-3.5 min-w-0 ${
                                  mobileDrawerOpen
                                    ? `fixed inset-y-0 right-0 z-50 w-[88vw] max-w-[380px] bg-slate-50 shadow-2xl p-3.5 overflow-y-auto ${
                                        sidebarCollapsed
                                          ? showRightSidebar
                                            ? 'lg:static lg:inset-auto lg:z-auto lg:w-auto lg:max-w-none lg:bg-transparent lg:shadow-none lg:p-0 lg:overflow-visible lg:col-span-4'
                                            : 'lg:hidden'
                                          : showRightSidebar
                                            ? 'xl:static xl:inset-auto xl:z-auto xl:w-auto xl:max-w-none xl:bg-transparent xl:shadow-none xl:p-0 xl:overflow-visible xl:col-span-4'
                                            : 'xl:hidden'
                                      }`
                                    : `hidden ${sidebarCollapsed ? 'lg:block lg:col-span-4' : 'xl:block xl:col-span-4'}`
                                }`}
                              >
                                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm sticky top-0 z-10 lg:static">
                                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Ticket Details</span>
                                  <button
                                    type="button"
                                    onClick={() => setMobileDrawerOpen(false)}
                                    className={`${sidebarCollapsed ? 'lg:hidden' : 'xl:hidden'} inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors`}
                                    title="Close details drawer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    <span>Close</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={toggleRightSidebar}
                                    className={`hidden ${sidebarCollapsed ? 'lg:inline-flex' : 'xl:inline-flex'} items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors`}
                                    title="Hide right side panel"
                                  >
                                    <PanelRightClose className="h-3.5 w-3.5" />
                                    <span>Hide</span>
                                  </button>
                                </div>

                                {/* 1. Quick Actions */}
                                <TicketActions
                                  ticket={ticket}
                                  users={usersData?.data || []}
                                  onAllocateTicket={handleAllocateTicket}
                                  onMergeTickets={handleMergeTickets}
                                  onReopenTicket={handleReopenTicket}
                                  onAddAttachment={handleAddAttachment}
                                  availableTickets={ticketsData?.data || []}
                                  searchUser={searchUser}
                                  canAllocate={canAllocate}
                                  showAllocateModal={showAllocateModal}
                                  setShowAllocateModal={setShowAllocateModal}
                                />

                                {/* 2. SLA & Time Tracking Card */}
                                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3.5">
                                  <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                      SLA &amp; Time Tracking
                                    </h3>
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getSLAColor(ticket?.sla_status || '')}`}>
                                      {ticket?.sla_status || 'N/A'}
                                    </span>
                                  </div>

                                  {/* Policy Row */}
                                  {slaDatas && (
                                    <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
                                      <span className="text-slate-500 font-medium">
                                        Policy ({slaDatas.priority})
                                      </span>
                                      <span className="text-slate-700 font-semibold">
                                        {slaDatas.business_hours_only ? 'Business Hours' : '24/7'} · {slaDatas.resolution_time_hours}h Res
                                      </span>
                                    </div>
                                  )}

                                  {/* Response & Resolution SLA Breakdown */}
                                  <div className="space-y-2">
                                    {responseSLA && (
                                      <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                                        <div>
                                          <p className="font-medium text-slate-700">First Response SLA</p>
                                          <p className="text-[11px] text-slate-400">
                                            Target: {format(new Date(responseSLA.target_time), 'MMM d, hh:mm a')}
                                          </p>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getSLAColor(responseSLA.status)}`}>
                                          {responseSLA.status}
                                        </span>
                                      </div>
                                    )}

                                    {resolutionSLA && (
                                      <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                                        <div>
                                          <p className="font-medium text-slate-700">Resolution SLA</p>
                                          <p className="text-[11px] text-slate-400">
                                            Target: {format(new Date(resolutionSLA.target_time), 'MMM d, hh:mm a')}
                                          </p>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getSLAColor(resolutionSLA.status)}`}>
                                          {resolutionSLA.status}
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Active Time Spent */}
                                  <div className="flex items-center justify-between pt-0.5">
                                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                                      <Clock className={`h-3.5 w-3.5 ${ticket?.status === 'In Progress' ? 'text-orange-500 animate-pulse' : 'text-slate-400'}`} />
                                      <span>Time Spent</span>
                                    </div>
                                    <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
                                      {formatDuration(liveWorkSeconds)}
                                    </span>
                                  </div>
                                </div>

                                {/* 3. People: Requester & Assigned Agent */}
                                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-4">
                                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">People</h3>

                                  {/* Requester */}
                                  <div className="pb-3 border-b border-slate-100">
                                    <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400 block mb-1.5">
                                      Requester
                                    </span>
                                    <div className="flex items-center gap-2.5">
                                      <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold shrink-0">
                                        {getInitials(requesterName)}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-slate-900 truncate">{requesterName}</p>
                                        <p className="text-xs text-slate-500 truncate">{requesterEmail || '—'}</p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Assigned Agent */}
                                  <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                                        Assigned Agent
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setShowAllocateModal(true)}
                                        disabled={!canAllocate}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        title="Allocate or reassign agent"
                                      >
                                        {ticket?.agents_user ? <UserCheck className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                                        <span>{ticket?.agents_user ? 'Reassign' : 'Assign'}</span>
                                      </button>
                                    </div>

                                    {ticket?.agents_user ? (
                                      <div className="flex items-center gap-2.5">
                                        {ticket.agents_user.avatar ? (
                                          <img
                                            src={ticket.agents_user.avatar}
                                            alt={assignedAgentName}
                                            className="h-8 w-8 rounded-full object-cover border border-slate-200 shrink-0"
                                          />
                                        ) : (
                                          <div className="h-8 w-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-bold shrink-0">
                                            {getInitials(assignedAgentName)}
                                          </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                          <p className="text-sm font-semibold text-slate-900 truncate">{assignedAgentName}</p>
                                          {ticket.agents_user.email && (
                                            <p className="text-xs text-slate-500 truncate">{ticket.agents_user.email}</p>
                                          )}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg px-3 py-2">
                                        <User className="h-3.5 w-3.5 text-slate-400" />
                                        <span>Unassigned</span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* 4. Ticket Properties Card */}
                                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3">
                                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Ticket Properties</h3>

                                  <div className="space-y-3 text-sm">
                                    <div className="flex items-center justify-between gap-2">
                                      <label className="text-xs font-medium text-slate-500">Support Type</label>
                                      <InlineSelectBadge
                                        align="right"
                                        value={
                                          ticket?.categories?.category_name ||
                                          ticket?.customers?.customer_support_type?.category_name ||
                                          '—'
                                        }
                                        options={categories.map((c: any) => c.category_name)}
                                        disabled={ticket?.status === 'Closed' || ticket?.status === 'Merged'}
                                        className="text-slate-700 bg-slate-50 border-slate-200"
                                        onChange={(selectedName: string) => {
                                          const selectedCategory = categories.find((c: any) => c.category_name === selectedName);
                                          if (!selectedCategory) return;
                                          updateTicketProgress({
                                            id: ticket.id,
                                            category_id: selectedCategory.id
                                          });
                                        }}
                                      />
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                      <label className="text-xs font-medium text-slate-500">Support Level</label>
                                      <InlineSelectBadge
                                        align="right"
                                        value={
                                          supportLevelOptions.find((l: any) => l.id.toString() === ticket?.support_level_id?.toString())
                                            ?.lavel_name || '—'
                                        }
                                        options={supportLevelOptions.map((l: any) => l.lavel_name)}
                                        disabled={ticket?.status === 'Closed' || ticket?.status === 'Merged'}
                                        className="text-indigo-700 bg-indigo-50 border-indigo-200"
                                        onChange={(selectedName: string) => {
                                          const selectedLevel = supportLevelOptions.find((l: any) => l.lavel_name === selectedName);
                                          if (!selectedLevel) return;
                                          updateTicketProgress({
                                            id: ticket.id,
                                            support_level_id: selectedLevel.id
                                          });
                                        }}
                                      />
                                    </div>

                                    <div className="pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                                      <div className="flex items-center justify-between">
                                        <span className="text-slate-500">Source</span>
                                        <span className="font-semibold capitalize text-slate-800">{ticket?.source || '—'}</span>
                                      </div>

                                      <div className="flex items-center justify-between">
                                        <span className="text-slate-500">Created</span>
                                        <span className="font-medium text-slate-800">
                                          {ticket?.created_at ? format(new Date(ticket.created_at), 'MMM d, yyyy · hh:mm a') : '—'}
                                        </span>
                                      </div>

                                      {ticket?.updated_at && (
                                        <div className="flex items-center justify-between">
                                          <span className="text-slate-500">Last Updated</span>
                                          <span className="font-medium text-slate-800">
                                            {formatDistanceToNow(new Date(ticket.updated_at), { addSuffix: true })}
                                          </span>
                                        </div>
                                      )}

                                      {ticket?.resolved_at && (
                                        <div className="flex items-center justify-between">
                                          <span className="text-slate-500">Resolved</span>
                                          <span className="font-medium text-emerald-700 flex items-center gap-1">
                                            <CheckCircle className="h-3.5 w-3.5" />
                                            {moment(ticket.resolved_at).calendar(null, {
                                              sameDay: '[Today] hh:mm A',
                                              lastDay: '[Yesterday] hh:mm A',
                                              lastWeek: 'DD/MM/YYYY hh:mm A',
                                              sameElse: 'DD/MM/YYYY hh:mm A'
                                            })}
                                          </span>
                                        </div>
                                      )}

                                      {ticket?.closed_at && (
                                        <div className="flex items-center justify-between">
                                          <span className="text-slate-500">Closed</span>
                                          <span className="font-medium text-slate-700">
                                            {format(new Date(ticket.closed_at), 'MMM d, yyyy · hh:mm a')}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* 5. Customer & Organization */}
                                <CustomerInfoManage ticket={ticket} />

                                {/* 6. Merged / Linked Tickets */}
                                {(ticket?.child_tickets?.length > 0 || ticket?.parent_ticket) && (
                                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Merged Tickets</h3>

                                    <div className="space-y-2.5">
                                      {ticket?.parent_ticket && (
                                        <div>
                                          <span className="text-[11px] font-semibold text-indigo-700 block mb-1">Parent Ticket</span>
                                          <div
                                            onClick={() => navigate(`/tickets/${ticket.parent_ticket.id}`)}
                                            className="bg-indigo-50/70 hover:bg-indigo-100/70 cursor-pointer border border-indigo-200 rounded-lg p-3 transition-colors space-y-1"
                                          >
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="text-xs font-bold text-slate-900">
                                                #{ticket.parent_ticket.ticket_number}
                                              </span>
                                              <PriorityBadge
                                                priority={ticket.parent_ticket?.sla_priority?.priority || ticket.parent_ticket?.priority}
                                              />
                                            </div>
                                            <p className="text-xs text-slate-700 line-clamp-2">{ticket.parent_ticket.subject}</p>
                                            <p className="text-[11px] text-slate-500">Status: {ticket.parent_ticket.status}</p>
                                          </div>
                                        </div>
                                      )}

                                      {ticket?.child_tickets?.length > 0 && (
                                        <div className="space-y-2">
                                          <span className="text-[11px] font-semibold text-purple-700 block">
                                            Child Tickets ({ticket.child_tickets.length})
                                          </span>
                                          {ticket.child_tickets.map((item: Ticket) => (
                                            <div
                                              onClick={() => navigate(`/tickets/${item.id}`)}
                                              key={item.id}
                                              className="bg-purple-50/50 hover:bg-purple-100/60 cursor-pointer border border-purple-200/80 rounded-lg p-3 transition-colors space-y-1"
                                            >
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-bold text-slate-900">#{item.ticket_number}</span>
                                                <PriorityBadge priority={item?.sla_priority?.priority} />
                                              </div>
                                              <p className="text-xs text-slate-700 line-clamp-2">{item.subject}</p>
                                              <p className="text-[11px] text-slate-500">Status: {item.status}</p>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* 7. Additional Ticket Attachments */}
                                {ticket?.ticket_attachments && ticket.ticket_attachments.length > 0 && (
                                  <TicketAttachmentsCard
                                    ticketId={ticket}
                                    attachments={ticket.ticket_attachments}
                                    isLoading={isLoading}
                                    canDelete={ticket?.status !== 'Closed' && ticket?.status !== 'Merged'}
                                    onPreviewImage={url => setPreviewImage(url)}
                                  />
                                )}

                                {/* 8. CC Recipients */}
                                <AllocateCCUser ticket={ticket} />

                                {/* 9. Customer Satisfaction */}
                                {csRating && (
                                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Customer Feedback</h3>

                                    <div className="space-y-2.5">
                                      <div>
                                        <span className="text-[11px] font-medium text-slate-400">Rating</span>
                                        <div className="flex items-center mt-1">
                                          {[1, 2, 3, 4, 5].map(star => (
                                            <Star
                                              key={star}
                                              className={`h-4 w-4 ${star <= Number(csRating || 0) ? 'text-amber-400 fill-current' : 'text-slate-300'
                                                }`}
                                            />
                                          ))}
                                          <span className="ml-2 text-xs font-semibold text-slate-700">{csRating}/5</span>
                                        </div>
                                      </div>

                                      {csFeedback && (
                                        <div>
                                          <span className="text-[11px] font-medium text-slate-400">Comment</span>
                                          <p className="text-xs text-slate-800 mt-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200/70">
                                            {csFeedback}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </aside>
        )}
                            </div>

      {/* IMAGE PREVIEW LIGHTBOX MODAL */}
                          {previewImage && (
                            <div
                              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[70] p-4"
                              onClick={() => setPreviewImage(null)}
                            >
                              <div
                                className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden"
                                onClick={e => e.stopPropagation()}
                              >
                                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
                                  <span className="text-sm font-semibold text-slate-800 truncate">
                                    {getFileNameFromUrl(previewImage)}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <a
                                      href={previewImage}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                      title="Open original"
                                    >
                                      <ExternalLink className="h-4 w-4" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => downloadAttachmentFile(previewImage)}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                      title="Download"
                                    >
                                      <Download className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPreviewImage(null)}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                                      title="Close (Esc)"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>

                                <div className="p-4 bg-slate-100 flex items-center justify-center overflow-auto flex-1">
                                  <img
                                    src={previewImage}
                                    alt="Attachment preview"
                                    className="max-w-full max-h-[76vh] object-contain rounded-lg shadow-sm"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          <PrintOptionsModal
                            open={showPrintModal}
                            includeInternal={printInternal}
                            onChange={setPrintInternal}
                            onClose={() => setShowPrintModal(false)}
                            onPrint={handlePrint}
                          />

                          <RemarkModal
                            isOpen={showResolveModal}
                            onClose={() => setShowResolveModal(false)}
                            onSubmit={handleResolveWithRemark}
                            title="Resolve Ticket"
                            actionText="Resolve"
                            isLoading={isUpdatingProgress}
                          />

                          <RemarkModal
                            isOpen={showCloseModal}
                            onClose={() => setShowCloseModal(false)}
                            onSubmit={handleCloseWithRemark}
                            title="Close Ticket"
                            actionText="Close"
                            isLoading={isUpdatingProgress}
                          />

                          {/* PRINT AREA (hidden normally, visible only while printing) */}
                          <div id="print-only">
                            <PrintTicket ticket={ticket} conversations={ticket?.ticket_comments || []} includeInternal={printInternal} />
                          </div>

                          {/* CLEAN FLOATING SCROLL HELPERS (Mobile/compact only when outer page scrolls) */}
                          <div className="fixed bottom-20 right-4 z-30 flex flex-col gap-2 lg:hidden">
                            {showScrollTop && (
                              <button
                                type="button"
                                onClick={scrollToTop}
                                className="p-2.5 rounded-full bg-white text-slate-700 border border-slate-200 shadow-lg hover:bg-slate-50 hover:text-blue-600 transition-all"
                                title="Scroll to top"
                                aria-label="Scroll to top"
                              >
                                <ArrowUp className="w-4 h-4" />
                              </button>
                            )}

                            {showScrollBottom && (
                              <button
                                type="button"
                                onClick={scrollToBottom}
                                className="p-2.5 rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 transition-all"
                                title="Jump to reply"
                                aria-label="Jump to reply"
                              >
                                <ArrowDown className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                        );
}

// import React, {useEffect, useRef, useState} from 'react';
// import {useParams, useNavigate} from 'react-router-dom';
// import {
                          //   ArrowLeft,
                          //   Clock,
                          //   User,
                          //   Calendar,
                          //   MessageSquare,
                          //   Paperclip,
                          //   Send,
                          //   Star,
                          //   CheckCircle,
                          //   AlertTriangle,
                          //   Play,
                          //   Pause,
                          //   Square,
                          //   Download,
                          //   Eye,
                          //   FileText,
                          //   Image,
                          //   File
                          // } from 'lucide-react';
                          // import { useTickets } from '../context/TicketContext';
                          // import { formatDistanceToNow, format } from 'date-fns';
                          // import toast from 'react-hot-toast';
                          // import TicketActions from '../components/TicketActions';
                          // import { createCommentFn, ticketFn } from 'services/Ticket';
                          // import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
                          // import TicketDetailSkeleton from './Ticket/TicketDetailSkeleton';
                          // import { TicketComment } from 'types/Tickets';
                          // import { usersFn } from 'services/users';

                          // export default function TicketDetail() {
                          //   const { id } = useParams();
                          //   const navigate = useNavigate();
                          //   const { state, updateTicket } = useTickets();
                          //   const [newMessage, setNewMessage] = useState('');
                          //   const [isInternal, setIsInternal] = useState(false);
                          //   // const [attachments, setAttachments] = useState<any>();
                          //   const [attachments, setAttachments] = useState<File | null>(null);
                          //   const [searchUser, setSearchUser] = useState('');

                          //   const client = useQueryClient();

                          //   const conversationRef = useRef<HTMLDivElement>(null);

                          //   const { data: TicketDetail, isLoading } = useQuery({
                          //     queryKey: ['tickets', id],
                          //     queryFn: () => ticketFn(Number(id))
                          //   });
                          //   const ticket = TicketDetail?.data;
                          //   // const ticket = state?.tickets?.[0];
                          //   // const ticket = state.tickets.find(t => t.id === id);
                          //   // const assignedAgent = ticket?.assignedTo ? state.agents.find(a => a.id === ticket.assignedTo) : null;

                          //   const { mutate: createComment, isPending: isCreating } = useMutation({
                          //     mutationFn: createCommentFn,
                          //     onSuccess: (res: any) => {
                          //       toast.success(res.data?.message || 'Send comment successfully!');

                          //       client.refetchQueries({ queryKey: ['tickets'] });
                          //     }
                          //   });
                          //   const { data: usersData, isLoading: isLoadingUser } = useQuery({
                          //     queryKey: ['users', searchUser],
                          //     queryFn: () =>
                          //       usersFn({
                          //         search: searchUser || ''
                          //       })
                          //   });

                          //   const userList = usersData?.data || [];
                          //   // Add this useEffect to scroll to bottom when comments change
                          //   useEffect(() => {
                          //     if (conversationRef.current) {
                          //       conversationRef.current.scrollTop = conversationRef.current.scrollHeight;
                          //     }
                          //   }, [ticket?.ticket_comments]);
                          //   if (isLoading) {
                          //     return <TicketDetailSkeleton />;
                          //   }

                          //   if (!ticket && !isLoading) {
                          //     return (
                          //       <div className="text-center py-12">
                          //         <h3 className="text-lg font-medium text-gray-900">Ticket not found</h3>
                          //         <button onClick={() => navigate(-1)} className="mt-4 text-primary-600 hover:text-primary-500">
                          //           Back to tickets
                          //         </button>
                          //       </div>
                          //     );
                          //   }

                          //   const handleAllocateTicket = (ticketId: string, userId: string, reason?: string) => {
                          //     // Implementation for ticket allocation
                          //     //console.log('Allocating ticket:', ticketId, 'to user:', userId, 'reason:', reason);
                          //   };

                          //   const handleMergeTickets = (parentTicketId: string, childTicketId: string, reason: string) => {
                          //     // Implementation for ticket merging
                          //     //console.log('Merging tickets:', parentTicketId, childTicketId, 'reason:', reason);
                          //   };

                          //   const handleReopenTicket = (ticketId: string, reason: string) => {
                          //     // Implementation for ticket reopening
                          //     //console.log('Reopening ticket:', ticketId, 'reason:', reason);
                          //   };

                          //   const handleAddAttachment = (ticketId: string, file: File, isPublic: boolean) => {
                          //     // Implementation for adding attachments
                          //     //console.log('Adding attachment to ticket:', ticketId, 'file:', file.name, 'public:', isPublic);
                          //   };

                          //   const handleStatusChange = (newStatus: string) => {
                          //     const updatedTicket = {
                          //       ...ticket,
                          //       status: newStatus as any,
                          //       updatedAt: new Date().toISOString(),
                          //       ...(newStatus === 'resolved' && { resolvedAt: new Date().toISOString() }),
                          //       ...(newStatus === 'Closed' && { ClosedAt: new Date().toISOString() })
                          //     };
                          //     updateTicket(updatedTicket);
                          //     toast.success(`Ticket ${newStatus}`);
                          //   };

                          //   const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
                          //     // const files = Array.from(e.target.files || []);
                          //     // setAttachments(prev => [...prev, ...files]);
                          //     const file = e.target.files?.[0] || null;
                          //     setAttachments(file);
                          //   };

                          //   const removeAttachment = () => {
                          //     // setAttachments(prev => prev.filter((_, i) => i !== index));
                          //     setAttachments(null);
                          //     // Clear file input
                          //     const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
                          //     if (fileInput) {
                          //       fileInput.value = '';
                          //     }
                          //   };

                          //   const handleSendMessage = async () => {
                          //     //console.log('Send message:', newMessage, 'Internal:', isInternal, 'Attachments:', attachments);
                          //     if (!newMessage.trim()) return;

                          //     // const newResponse = {
                          //     //   id: Date.now().toString(),
                          //     //   ticketId: ticket.id,
                          //     //   message: newMessage,
                          //     //   author: state.currentUser?.name || 'Agent',
                          //     //   authorType: 'agent' as const,
                          //     //   created_at: new Date().toISOString(),
                          //     //   isInternal,
                          //     //   attachments: attachments.map(file => ({
                          //     //     id: Date.now().toString() + Math.random(),
                          //     //     ticketId: ticket.id,
                          //     //     fileName: file.name,
                          //     //     originalFileName: file.name,
                          //     //     filePath: URL.createObjectURL(file),
                          //     //     fileSize: file.size,
                          //     //     contentType: file.type,
                          //     //     fileHash: '',
                          //     //     uploadedBy: state.currentUser?.id || '',
                          //     //     uploadedByType: 'user' as const,
                          //     //     isPublic: !isInternal,
                          //     //     virusScanned: false,
                          //     //     created_at: new Date().toISOString()
                          //     //   }))
                          //     // };

                          //     // const updatedTicket = {
                          //     //   ...ticket,
                          //     //   responses: [...ticket.responses, newResponse],
                          //     //   updatedAt: new Date().toISOString(),
                          //     //   ...(ticket.status === 'Open' && { status: 'In Progress' as const })
                          //     // };

                          //     const formData = new FormData();
                          //     formData.append('ticket_id', ticket?.id || '');
                          //     formData.append('is_internal', isInternal ? 'true' : 'false');
                          //     formData.append('comment_text', newMessage);
                          //     formData.append('attachment', attachments);
                          //     await createComment(formData as any);
                          //     // createComment({
                          //     //   ticket_id: ticket?.id || null,
                          //     //   is_internal: isInternal,
                          //     //   comment_text: newMessage
                          //     // } as TicketComment);
                          //     // updateTicket(updatedTicket);
                          //     setNewMessage('');
                          //     setIsInternal(false);
                          //     setAttachments(null);
                          //     // toast.success('Response sent');
                          //   };

                          //   const getFileIcon = (contentType: string) => {
                          //     if (contentType.startsWith('image/')) return <Image className="h-4 w-4" />;
                          //     if (contentType === 'application/pdf') return <FileText className="h-4 w-4" />;
                          //     return <File className="h-4 w-4" />;
                          //   };

                          //   const formatFileSize = (bytes: number) => {
                          //     if (bytes === 0) return '0 Bytes';
                          //     const k = 1024;
                          //     const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                          //     const i = Math.floor(Math.log(bytes) / Math.log(k));
                          //     return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
                          //   };

                          //   const getPriorityColor = (priority: string) => {
                          //     switch (priority) {
                          //       case 'High':
                          //         return 'text-red-600 bg-red-50 border-red-200';
                          //       case 'Medium':
                          //         return 'text-yellow-600 bg-yellow-50 border-yellow-200';
                          //       case 'Low':
                          //         return 'text-green-600 bg-green-50 border-green-200';
                          //       default:
                          //         return 'text-gray-600 bg-gray-50 border-gray-200';
                          //     }
                          //   };

                          //   const getStatusColor = (status: string) => {
                          //     switch (status) {
                          //       case 'Open':
                          //         return 'text-blue-600 bg-blue-50 border-blue-200';
                          //       case 'In Progress':
                          //         return 'text-orange-600 bg-orange-50 border-orange-200';
                          //       case 'Resolved':
                          //         return 'text-green-600 bg-green-50 border-green-200';
                          //       case 'Closed':
                          //         return 'text-gray-600 bg-gray-50 border-gray-200';
                          //       default:
                          //         return 'text-gray-600 bg-gray-50 border-gray-200';
                          //     }
                          //   };

                          //   const getSLAColor = (slaStatus: string) => {
                          //     switch (slaStatus) {
                          //       case 'Breached':
                          //         return 'text-red-600 bg-red-50';
                          //       case 'Approaching':
                          //         return 'text-yellow-600 bg-yellow-50';
                          //       case 'Within':
                          //         return 'text-green-600 bg-green-50';
                          //       default:
                          //         return 'text-gray-600 bg-gray-50';
                          //     }
                          //   };

                          //   return (
                          //     <div className="space-y-6">
                          //       {/* Header */}
                          //       <div className="flex items-center justify-between">
                          //         <div className="flex items-center space-x-4">
                          //           <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                          //             <ArrowLeft className="h-5 w-5" />
                          //           </button>
                          //           <div>
                          //             <h1 className="text-2xl font-bold text-gray-900">{ticket?.ticket_number}</h1>
                          //             <p className="text-gray-600">{ticket?.subject}</p>
                          //           </div>
                          //         </div>

                          //         <div className="flex items-center space-x-3">
                          //           {ticket?.status !== 'Closed' && (
                          //             <>
                          //               {ticket?.status === 'Open' && (
                          //                 <button
                          //                   onClick={() => handleStatusChange('In Progress')}
                          //                   className="flex items-center px-3 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
                          //                 >
                          //                   <Play className="h-4 w-4 mr-2" />
                          //                   Start Work
                          //                 </button>
                          //               )}

                          //               {ticket?.status === 'In Progress' && (
                          //                 <>
                          //                   <button
                          //                     onClick={() => handleStatusChange('Open')}
                          //                     className="flex items-center px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                          //                   >
                          //                     <Pause className="h-4 w-4 mr-2" />
                          //                     Pause
                          //                   </button>
                          //                   <button
                          //                     onClick={() => handleStatusChange('Resolved')}
                          //                     className="flex items-center px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                          //                   >
                          //                     <CheckCircle className="h-4 w-4 mr-2" />
                          //                     Resolve
                          //                   </button>
                          //                 </>
                          //               )}

                          //               {ticket?.status === 'Resolved' && (
                          //                 <button
                          //                   onClick={() => handleStatusChange('Closed')}
                          //                   className="flex items-center px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                          //                 >
                          //                   <Square className="h-4 w-4 mr-2" />
                          //                   Close
                          //                 </button>
                          //               )}
                          //             </>
                          //           )}
                          //         </div>
                          //       </div>

                          //       <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                          //         {/* Main Content */}
                          //         <div className="lg:col-span-2 space-y-6">
                          //           {/* Ticket Description */}
                          //           <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                          //             <h2 className="text-lg font-semibold text-gray-900 mb-4">Description</h2>
                          //             <p className="text-gray-700 whitespace-pre-wrap">{ticket.description}</p>

                          //             {ticket?.attachments?.length > 0 && (
                          //               <div className="mt-4">
                          //                 <h3 className="text-sm font-medium text-gray-900 mb-2">Attachments</h3>
                          //                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          //                   {ticket?.attachments?.map((attachment: any) => (
                          //                     <div key={attachment.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          //                       <div className="flex items-center space-x-3">
                          //                         {getFileIcon(attachment.contentType)}
                          //                         <div>
                          //                           <p className="text-sm font-medium text-gray-900">{attachment.originalFileName}</p>
                          //                           <p className="text-xs text-gray-500">{formatFileSize(attachment.fileSize)}</p>
                          //                         </div>
                          //                       </div>
                          //                       <div className="flex items-center space-x-2">
                          //                         <button
                          //                           onClick={() => window.open(attachment.filePath, '_blank')}
                          //                           className="p-1 text-gray-400 hover:text-gray-600"
                          //                           title="View"
                          //                         >
                          //                           <Eye className="h-4 w-4" />
                          //                         </button>
                          //                         <button
                          //                           onClick={() => {
                          //                             const link = document.createElement('a');
                          //                             link.href = attachment.filePath;
                          //                             link.download = attachment.originalFileName;
                          //                             link.click();
                          //                           }}
                          //                           className="p-1 text-gray-400 hover:text-gray-600"
                          //                           title="Download"
                          //                         >
                          //                           <Download className="h-4 w-4" />
                          //                         </button>
                          //                       </div>
                          //                     </div>
                          //                   ))}
                          //                 </div>
                          //               </div>
                          //             )}
                          //           </div>

                          //           {/* Responses */}
                          //           <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                          //             <div className="p-6 border-b border-gray-200">
                          //               <h2 className="text-lg font-semibold text-gray-900">Conversation</h2>
                          //             </div>

                          //             <div
                          //               ref={conversationRef}
                          //               className="divide-y divide-gray-200 "
                          //               // className="divide-y divide-gray-200 !max-h-[38rem] !min-h-full overflow-y-auto scroll-smooth"
                          //               // style={{ scrollBehavior: 'smooth' }}
                          //             >
                          //               {ticket?.ticket_comments?.map((response: any) => (
                          //                 <div key={response.id} className={`p-6 ${response.is_internal ? 'bg-yellow-50' : ''}`}>
                          //                   <div className="flex items-start space-x-3">
                          //                     <div className="flex-shrink-0">
                          //                       <div className="h-8 w-8 rounded-full bg-gray-300 flex items-center justify-center">
                          //                         <User className="h-4 w-4 text-gray-600" />
                          //                       </div>
                          //                     </div>
                          //                     <div className="flex-1">
                          //                       <div className="flex items-center space-x-2">
                          //                         <span className="text-sm font-medium text-gray-900">{response.author}</span>
                          //                         <span
                          //                           className={`px-2 py-1 text-xs rounded-full ${
                          //                             response.comment_type === 'agent'
                          //                               ? 'bg-blue-100 text-blue-800'
                          //                               : 'bg-green-100 text-green-800'
                          //                           }`}
                          //                         >
                          //                           {response.comment_type}
                          //                         </span>
                          //                         {response.is_internal && (
                          //                           <span className="px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">Internal</span>
                          //                         )}
                          //                         <span className="text-xs text-gray-500">
                          //                           {response?.created_at &&
                          //                             formatDistanceToNow(new Date(response?.created_at), {
                          //                               addSuffix: true
                          //                             })}
                          //                         </span>
                          //                       </div>
                          //                       <p className="mt-2 text-sm text-gray-700 whitespace-pre-wrap">{response.comment_text}</p>

                          //                       {/* Response Attachments */}
                          //                       {/* {response?.attachments && response.attachments.length > 0 && (
                          //                         <div className="mt-3">
                          //                           <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          //                             {response?.attachments?.map((attachment: any) => (
                          //                               <div
                          //                                 key={attachment.id}
                          //                                 className="flex items-center justify-between p-2 bg-white border border-gray-200 rounded"
                          //                               >
                          //                                 <div className="flex items-center space-x-2">
                          //                                   {getFileIcon(attachment.contentType)}
                          //                                   <div>
                          //                                     <p className="text-xs font-medium text-gray-900">{attachment.originalFileName}</p>
                          //                                     <p className="text-xs text-gray-500">{formatFileSize(attachment.fileSize)}</p>
                          //                                   </div>
                          //                                 </div>
                          //                                 <div className="flex items-center space-x-1">
                          //                                   <button
                          //                                     onClick={() => window.open(attachment.filePath, '_blank')}
                          //                                     className="p-1 text-gray-400 hover:text-gray-600"
                          //                                     title="View"
                          //                                   >
                          //                                     <Eye className="h-3 w-3" />
                          //                                   </button>
                          //                                   <button
                          //                                     onClick={() => {
                          //                                       const link = document.createElement('a');
                          //                                       link.href = attachment.filePath;
                          //                                       link.download = attachment.originalFileName;
                          //                                       link.click();
                          //                                     }}
                          //                                     className="p-1 text-gray-400 hover:text-gray-600"
                          //                                     title="Download"
                          //                                   >
                          //                                     <Download className="h-3 w-3" />
                          //                                   </button>
                          //                                 </div>
                          //                               </div>
                          //                             ))}
                          //                           </div>
                          //                         </div>
                          //                       )} */}
                          //                       {response?.attachment_urls && (
                          //                         <div className="mt-3">
                          //                           <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          //                             <div className="flex items-center justify-between p-2 bg-white border border-gray-200 rounded">
                          //                               <div className="flex items-center space-x-2">
                          //                                 <img
                          //                                   src={response?.attachment_urls}
                          //                                   alt="attachment"
                          //                                   className="h-10 w-10 object-cover rounded"
                          //                                 />
                          //                                 {/* <div>
                          //                                     <p className="text-xs font-medium text-gray-900">{attachment.originalFileName}</p>
                          //                                     <p className="text-xs text-gray-500">{formatFileSize(attachment.fileSize)}</p>
                          //                                   </div> */}
                          //                                 <div
                          //                                   className="h-10 w-10 rounded border flex items-center justify-center bg-gray-100"
                          //                                   style={{ display: 'none' }}
                          //                                 >
                          //                                   <File className="h-4 w-4 text-gray-600" />
                          //                                 </div>

                          //                                 <div className="flex-1 min-w-0">
                          //                                   <p className="text-xs font-medium text-gray-900 truncate">
                          //                                     {response.attachment_urls.split('/').pop() || 'Attachment'}
                          //                                   </p>
                          //                                   <p className="text-xs text-gray-500">File</p>
                          //                                 </div>
                          //                               </div>
                          //                               <div className="flex items-center space-x-1">
                          //                                 <button
                          //                                   onClick={() => window.open(response.attachment_urls, '_blank')}
                          //                                   className="p-1 text-gray-400 hover:text-gray-600"
                          //                                   title="View"
                          //                                 >
                          //                                   <Eye className="h-3 w-3" />
                          //                                 </button>
                          //                                 <button
                          //                                   onClick={() => {
                          //                                     const link = document.createElement('a');
                          //                                     link.href = response.attachment_urls;
                          //                                     link.download = response.attachment_urls.split('/').pop() || 'attachment';
                          //                                     link.click();
                          //                                   }}
                          //                                   className="p-1 text-gray-400 hover:text-gray-600"
                          //                                   title="Download"
                          //                                 >
                          //                                   <Download className="h-3 w-3" />
                          //                                 </button>
                          //                               </div>
                          //                             </div>
                          //                           </div>
                          //                         </div>
                          //                       )}
                          //                     </div>
                          //                   </div>
                          //                 </div>
                          //               ))}
                          //             </div>

                          //             {/* Reply Form */}
                          //             {ticket.status !== 'Closed' && (
                          //               <div className="p-6 border-t border-gray-200">
                          //                 <div className="space-y-4">
                          //                   <textarea
                          //                     rows={4}
                          //                     className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                          //                     placeholder="Type your response..."
                          //                     value={newMessage}
                          //                     onChange={e => setNewMessage(e.target.value)}
                          //                   />

                          //                   {/* File Attachments */}
                          //                   <div>
                          //                     <label className="block text-sm font-medium text-gray-700 mb-2">Attachments</label>
                          //                     <input
                          //                       type="file"
                          //                       // multiple
                          //                       onChange={handleFileSelect}
                          //                       className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                          //                     />
                          //                     {/* ✅ FIXED: Show single selected attachment */}
                          //                     {attachments && (
                          //                       <div className="mt-2">
                          //                         <div className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          //                           <div className="flex items-center space-x-2">
                          //                             {getFileIcon(attachments.type)}
                          //                             <span className="text-sm text-gray-700">{attachments.name}</span>
                          //                             <span className="text-xs text-gray-500">({formatFileSize(attachments.size)})</span>
                          //                           </div>
                          //                           <button onClick={() => removeAttachment()} className="text-red-500 hover:text-red-700">
                          //                             ×
                          //                           </button>
                          //                         </div>
                          //                       </div>
                          //                     )}
                          //                     {/* {attachments?.length > 0 && (
                          //                       <div className="mt-2 space-y-2">
                          //                         {attachments.map((file, index) => (
                          //                           <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          //                             <div className="flex items-center space-x-2">
                          //                               {getFileIcon(file.type)}
                          //                               <span className="text-sm text-gray-700">{file.name}</span>
                          //                               <span className="text-xs text-gray-500">({formatFileSize(file.size)})</span>
                          //                             </div>
                          //                             <button onClick={() => removeAttachment(index)} className="text-red-500 hover:text-red-700">
                          //                               ×
                          //                             </button>
                          //                           </div>
                          //                         ))}
                          //                       </div>
                          //                     )} */}
                          //                   </div>

                          //                   <div className="flex items-center justify-between">
                          //                     <label className="flex items-center">
                          //                       <input
                          //                         type="checkbox"
                          //                         className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          //                         checked={isInternal}
                          //                         onChange={e => setIsInternal(e.target.checked)}
                          //                       />
                          //                       <span className="ml-2 text-sm text-gray-600">Internal note</span>
                          //                     </label>
                          //                     <button
                          //                       onClick={handleSendMessage}
                          //                       disabled={!newMessage.trim() || isCreating}
                          //                       className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          //                     >
                          //                       {isCreating ? (
                          //                         <>
                          //                           {/* Loading Spinner */}
                          //                           <svg
                          //                             className="animate-spin h-4 w-4 mr-2"
                          //                             xmlns="http://www.w3.org/2000/svg"
                          //                             fill="none"
                          //                             viewBox="0 0 24 24"
                          //                           >
                          //                             <circle
                          //                               className="opacity-25"
                          //                               cx="12"
                          //                               cy="12"
                          //                               r="10"
                          //                               stroke="currentColor"
                          //                               strokeWidth="4"
                          //                             />
                          //                             <path
                          //                               className="opacity-75"
                          //                               fill="currentColor"
                          //                               d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          //                             />
                          //                           </svg>
                          //                           Sending...
                          //                         </>
                          //                       ) : (
                          //                         <>
                          //                           <Send className="h-4 w-4 mr-2" />
                          //                           Send
                          //                         </>
                          //                       )}
                          //                     </button>
                          //                   </div>
                          //                 </div>
                          //               </div>
                          //             )}
                          //           </div>
                          //         </div>

                          //         {/* Sidebar */}
                          //         <div className="space-y-6">
                          //           {/* Ticket Actions */}
                          //           <TicketActions
                          //             ticket={ticket}
                          //             users={[]} // You'll need to pass actual users from context
                          //             onAllocateTicket={handleAllocateTicket}
                          //             onMergeTickets={handleMergeTickets}
                          //             onReopenTicket={handleReopenTicket}
                          //             onAddAttachment={handleAddAttachment}
                          //             availableTickets={state.tickets.filter(t => t.id !== ticket.id)}
                          //           />

                          //           {/* Ticket Info */}
                          //           <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                          //             <h3 className="text-lg font-semibold text-gray-900 mb-4">Ticket Information</h3>

                          //             <div className="space-y-4">
                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Status</label>
                          //                 <div className="mt-1">
                          //                   <span
                          //                     className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${getStatusColor(
                          //                       ticket.status
                          //                     )}`}
                          //                   >
                          //                     {ticket?.status}
                          //                     {/* {ticket?.status?.replace('-', ' ')} */}
                          //                   </span>
                          //                 </div>
                          //               </div>

                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Priority</label>
                          //                 <div className="mt-1">
                          //                   <span
                          //                     className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${getPriorityColor(
                          //                       ticket.priority
                          //                     )}`}
                          //                   >
                          //                     {ticket.priority}
                          //                   </span>
                          //                 </div>
                          //               </div>

                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">SLA Status</label>
                          //                 <div className="mt-1">
                          //                   <div className={`flex items-center px-2 py-1 rounded-md ${getSLAColor(ticket.sla_status)}`}>
                          //                     <AlertTriangle className="h-4 w-4 mr-1" />
                          //                     <span className="text-sm font-medium">{ticket.sla_status}</span>
                          //                   </div>
                          //                 </div>
                          //               </div>

                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Assigned To</label>
                          //                 <div className="mt-1">
                          //                   {ticket?.assigned_by ? (
                          //                     <div className="flex items-center">
                          //                       {ticket?.assigned_by?.avatar && (
                          //                         <img
                          //                           src={ticket?.assigned_by?.avatar}
                          //                           alt={ticket?.assigned_by?.name}
                          //                           className="h-6 w-6 rounded-full mr-2"
                          //                         />
                          //                       )}
                          //                       <span className="text-sm text-gray-900">{ticket?.assigned_by?.name}</span>
                          //                     </div>
                          //                   ) : (
                          //                     <span className="text-sm text-gray-500">Unassigned</span>
                          //                   )}
                          //                 </div>
                          //               </div>

                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Source</label>
                          //                 <div className="mt-1 flex items-center">
                          //                   <span className="text-sm text-gray-900">{ticket?.source}</span>
                          //                 </div>
                          //               </div>
                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Time Spent</label>
                          //                 <div className="mt-1 flex items-center">
                          //                   <Clock className="h-4 w-4 mr-1 text-gray-400" />
                          //                   <span className="text-sm text-gray-900">
                          //                     {Math.floor(ticket?.time_spent_minutes / 60)}h {ticket?.time_spent_minutes % 60}m
                          //                   </span>
                          //                 </div>
                          //               </div>

                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Created at</label>
                          //                 <div className="mt-1 flex items-center">
                          //                   <Calendar className="h-4 w-4 mr-1 text-gray-400" />
                          //                   <span className="text-sm text-gray-900">
                          //                     {ticket?.created_at && format(new Date(ticket.created_at), 'MMM d, yyyy HH:mm')}
                          //                   </span>
                          //                 </div>
                          //               </div>

                          //               {ticket?.resolved_at && (
                          //                 <div>
                          //                   <label className="text-sm font-medium text-gray-500">Resolved</label>
                          //                   <div className="mt-1 flex items-center">
                          //                     <CheckCircle className="h-4 w-4 mr-1 text-green-500" />
                          //                     <span className="text-sm text-gray-900">
                          //                       {format(new Date(ticket.resolved_at), 'MMM d, yyyy HH:mm')}
                          //                     </span>
                          //                   </div>
                          //                 </div>
                          //               )}

                          //               {ticket?.reopen_count && ticket?.reopen_count > 0 && (
                          //                 <div>
                          //                   <label className="text-sm font-medium text-gray-500">Reopen Count</label>
                          //                   <div className="mt-1">
                          //                     <span className="text-sm text-orange-600 font-medium">{ticket?.reopen_count}</span>
                          //                   </div>
                          //                 </div>
                          //               )}

                          //               {ticket?.is_merged && (
                          //                 <div>
                          //                   <label className="text-sm font-medium text-gray-500">Merged Status</label>
                          //                   <div className="mt-1">
                          //                     <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                          //                       Merged Ticket
                          //                     </span>
                          //                   </div>
                          //                 </div>
                          //               )}
                          //             </div>
                          //           </div>

                          //           {/* Customer Info */}
                          //           <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                          //             <h3 className="text-lg font-semibold text-gray-900 mb-4">Customer Information</h3>

                          //             <div className="space-y-3">
                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Name</label>
                          //                 <p className="text-sm text-gray-900">
                          //                   {ticket.customers?.first_name + ' ' + ticket.customers?.last_name}
                          //                 </p>
                          //               </div>

                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Email</label>
                          //                 <p className="text-sm text-gray-900">{ticket?.customers?.email}</p>
                          //               </div>

                          //               <div>
                          //                 <label className="text-sm font-medium text-gray-500">Company</label>
                          //                 <p className="text-sm text-gray-900">{ticket?.customers?.companies?.company_name}</p>
                          //               </div>
                          //             </div>
                          //           </div>

                          //           {/* Customer Satisfaction */}
                          //           {ticket.customerSatisfaction && (
                          //             <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                          //               <h3 className="text-lg font-semibold text-gray-900 mb-4">Customer Feedback</h3>

                          //               <div className="space-y-3">
                          //                 <div>
                          //                   <label className="text-sm font-medium text-gray-500">Rating</label>
                          //                   <div className="flex items-center mt-1">
                          //                     {[1, 2, 3, 4, 5].map(star => (
                          //                       <Star
                          //                         key={star}
                          //                         className={`h-4 w-4 ${
                          //                           star <= ticket.customerSatisfaction! ? 'text-yellow-400 fill-current' : 'text-gray-300'
                          //                         }`}
                          //                       />
                          //                     ))}
                          //                     <span className="ml-2 text-sm text-gray-600">{ticket.customerSatisfaction}/5</span>
                          //                   </div>
                          //                 </div>

                          //                 {ticket.feedbackComment && (
                          //                   <div>
                          //                     <label className="text-sm font-medium text-gray-500">Comment</label>
                          //                     <p className="text-sm text-gray-900 mt-1">{ticket.feedbackComment}</p>
                          //                   </div>
                          //                 )}
                          //               </div>
                          //             </div>
                          //           )}
                          //         </div>
                          //       </div>
                          //     </div>
                          //   );
                          // }

                          /****************************    Reply and Conversation Section                *************************/
                          {
                            /* <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                                      {ticket.status !== 'Closed' && ticket.status !== 'Merged' && (
                                        <div ref={mentionRef} className="p-4 border-t">
                                          <label className="flex items-center space-x-1">
                                            <input type="checkbox" checked={isInternal} onChange={e => setIsInternal(e.target.checked)} />
                                            <span>Internal</span>
                                          </label>
                                          <CustomEditor
                                            value={newMessage}
                                            isInternal={isInternal}
                                            searchUsers={searchUsersAsync}
                                            // onPasteImage={file => setAttachments(prev => [...prev, file])}
                                            onChange={(html, mentions) => {
                                              setNewMessage(html);
                                              setMentionedUsers(mentions);
                                            }}
                                          />
                          
                          
                                          {mentionedUsers.length > 0 && (
                                            <div className="mt-2 flex flex-wrap gap-1">
                                              <span className="text-sm text-gray-500">Mentioned:</span>
                                              {mentionedUsers.map((m, i) => {
                                                const name = m.display.startsWith('@') ? m.display.slice(1) : m.display;
                                                return (
                                                  <span key={i} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                                                    {name}
                                                  </span>
                                                );
                                              })}
                                            </div>
                                          )}
                          
                                          <div className="mt-2">
                                            <input type="file" multiple accept="image/*" onChange={handleFileSelect} />
                                            {attachments.length > 0 && (
                                              <div className="mt-2 space-y-2">
                                                {attachments.map((file, index) => (
                                                  <div key={index} className="flex justify-between items-center bg-gray-100 p-2 rounded">
                                                    <div
                                                      className="flex gap-2 cursor-pointer"
                                                      onClick={() => setPreviewImage(URL.createObjectURL(file))}
                                                    >
                                                      <img src={URL.createObjectURL(file)} className="h-8 w-8 rounded object-contain bg-white" />
                                                      <span className="text-sm">{file.name}</span>
                                                    </div>
                          
                                                    <button onClick={() => removeAttachment(index)} className="text-red-500 text-lg">
                                                      ×
                                                    </button>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                          
                                            {attachments && (
                                              <div className="mt-1 flex justify-between items-center bg-gray-100 p-2 rounded">
                                                <div
                                                  className="flex gap-2 cursor-pointer"
                                                  onClick={() => setPreviewImage(URL.createObjectURL(attachments))}
                                                >
                                                  <span className="font-medium text-gray-900 flex items-center border p-1 bg-white rounded gap-2">
                                                    <img src={URL.createObjectURL(attachments)} className="h-8 w-8 rounded object-contain" />
                                                  </span>
                                                  <span>{attachments.name}</span>
                                                </div>
                                                <button
                                                  onClick={e => {
                                                    e.stopPropagation(); // Prevent preview when clicking delete
                                                    removeAttachment();
                                                  }}
                                                  className="text-red-500"
                                                >
                                                  ×
                                                </button>
                                              </div>
                                            )} 
                                          </div>
                          
                                          <div className="mt-4 flex justify-end space-x-2">
                                            <button
                                              onClick={handleSendMessage}
                                              disabled={!newMessage.trim() || isCreating}
                                              className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
                                            >
                                              {isCreating ? 'Sending...' : 'Send'}
                                            </button>
                                          </div>
                                        </div>
                                      )}
                          
                                      <hr />
                                      {ticket?.ticket_comments && ticket?.ticket_comments?.length > 0 && (
                                        <div className="p-4 border-b flex justify-between border-gray-200">
                                          <h2 className="text-lg font-semibold text-gray-900">Conversation</h2>{' '}
                                          <PrintRounded
                                            className="cursor-pointer !text-primary-700 hover:scale-105 transition"
                                            onClick={() => setShowPrintModal(true)}
                                          />
                                        </div>
                                      )}
                          
                                      <div ref={conversationRef} className="divide-y divide-gray-200">
                                        {ticket?.ticket_comments?.map((response: any) => (
                                          <div key={response.id} className={`p-6 ${response.is_internal ? 'bg-yellow-50' : ''}`}>
                                            <div className="flex flex-col items-start flex-wrap overflow-auto space-x-3">
                                              <div className="flex-shrink-0 flex">
                                                <div className="h-8 w-8 rounded-full mr-2 bg-gray-300 flex items-center justify-center">
                                                  {response?.ticket_comment_customers ? (
                                                    !response?.ticket_comment_customers?.image_url && <User className="h-4 w-4 text-gray-600" />
                                                  ) : response?.ticket_comment_users?.avatar ? (
                                                    <img
                                                      src={response?.ticket_comment_users?.avatar}
                                                      alt="avatar"
                                                      className="h-8 w-8 rounded-full object-cover"
                                                    />
                                                  ) : (
                                                    <User className="h-4 w-4 text-gray-600" />
                                                  )}
                                                </div>
                                                <div className="flex items-center space-x-2">
                                                  <span className="text-sm !capitalize font-medium text-gray-900">
                                                    {response?.ticket_comment_customers && response?.ticket_comment_customers?.first_name
                                                      ? response?.ticket_comment_customers?.first_name +
                                                        ' ' +
                                                        (response?.ticket_comment_customers?.last_name
                                                          ? response?.ticket_comment_customers?.last_name
                                                          : '')
                                                      : response?.ticket_comment_users?.first_name
                                                      ? response?.ticket_comment_users?.first_name
                                                      : '' +
                                                        ' ' +
                                                        (response?.ticket_comment_users?.last_name
                                                          ? response?.ticket_comment_users?.last_name
                                                          : '')}
                                                  </span>
                          
                                                  {response.is_internal ? (
                                                    <span
                                                      className={`px-2 py-1 text-xs rounded-full ${
                                                        response.comment_type === 'email_reply'
                                                          ? 'bg-red-100 text-black'
                                                          : response.comment_type === 'System'
                                                          ? 'bg-green-100 text-green-800'
                                                          : 'bg-cyan-400 text-black'
                                                      } `}
                                                    >
                                                      {response.comment_type === 'email_reply'
                                                        ? 'Customer'
                                                        : response.comment_type === 'System'
                                                        ? 'System'
                                                        : 'Internal'}
                                                    </span>
                                                  ) : (
                                                    // :
                                                    //  (
                                                    //   <span className="px-2 py-1 text-xs bg-cyan-400 text-black rounded-full">Internal</span>
                                                    // )
                                                    <span className="px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">Public</span>
                                                  )}
                                                  <span className="text-xs text-gray-500">
                                                    {response?.created_at
                                                      ? moment(response?.created_at).calendar(null, {
                                                          sameDay: '[Today] hh:mm A',
                                                          lastDay: '[Yesterday] hh:mm A',
                                                          lastWeek: 'DD/MM/YYYY hh:mm A',
                                                          sameElse: 'DD/MM/YYYY hh:mm A'
                                                        })
                                                      : '-'}
                          
                                                  </span>
                                                </div>
                                              </div>
                                              <div className="flex-1 mr-3">
                                                <p
                                                  className="mt-2 text-sm mail-description hide-scroller text-gray-700 whitespace-pre-wrap"
                                                  dangerouslySetInnerHTML={{ __html: response.comment_text || '' }}
                                                />
                                                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-x-3">
                                                  {response?.attachment_urls &&
                                                    JSON.parse(response?.attachment_urls)?.length > 0 &&
                                                    JSON.parse(response?.attachment_urls)?.map((val: any, i: number) => (
                                                      <div className="mt-3" key={i}>
                                                        <div className="flex w-full items-center justify-between p-2 bg-white border border-gray-200 rounded">
                                                          <div className="flex items-center w-full space-x-2 max-w-[80%]">
                                                            <img
                                                              src={val}
                                                              alt="attachment"
                                                              className="h-10 w-10 object-cover rounded"
                                                              onError={e => {
                                                                const target = e.target as HTMLImageElement;
                                                                target.style.display = 'none';
                                                              }}
                                                            />
                                                            <div
                                                              className="h-10 w-10 rounded border flex items-center justify-center bg-gray-100"
                                                              style={{ display: 'none' }}
                                                            >
                                                              <File className="h-4 w-4 text-gray-600" />
                                                            </div>
                          
                                                            <div className="min-w-0 w-[60%">
                                                              <p className="text-xs font-medium text-gray-900 truncate">
                                                                {val?.split('/').pop() || 'Attachment'}
                                                              </p>
                                                              <p className="text-xs text-gray-500">File</p>
                                                            </div>
                                                          </div>
                                                          <div className="flex items-center space-x-1">
                                                            <button
                                                              onClick={() => window.open(val, '_blank')}
                                                              className="p-1 text-gray-400 hover:text-gray-600"
                                                              title="View"
                                                            >
                                                              <Eye className="h-3 w-3" />
                                                            </button>
                                                            <button
                                                              onClick={async () => {
                                                                const url = val;
                                                                const fileName = url?.split('/').pop()?.split('?')[0] || 'attachment';
                          
                                                                try {
                                                                  const fetchResponse = await fetch(url);
                                                                  const blob = await fetchResponse.blob();
                          
                                                                  const link = document.createElement('a');
                                                                  link.href = URL.createObjectURL(blob);
                                                                  link.download = fileName;
                                                                  document.body.appendChild(link);
                                                                  link.click();
                                                                  document.body.removeChild(link);
                                                                  URL.revokeObjectURL(link.href);
                                                                } catch (error) {
                                                                  const link = document.createElement('a');
                                                                  link.href = url;
                                                                  link.download = fileName;
                                                                  link.target = '_blank';
                                                                  link.click();
                                                                }
                                                              }}
                                                              className="p-1 text-gray-400 hover:text-gray-600"
                                                              title="Download"
                                                            >
                                                              <Download className="h-3 w-3" />
                                                            </button>
                                                          </div>
                                                        </div>
                                                      </div>
                                                    ))}
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                      <hr />
                                    </div> */
                          }
