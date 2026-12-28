import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Send,
  Mic,
  Volume2,
  VolumeX,
  Trash2,
  User,
  MessageSquare,
  Bug,
  Droplets,
  Sprout,
  FlaskConical,
  History,
  X,
  ArrowUpRight,
  Copy,
  Check,
  Search,
  Leaf,
  Zap,
  Scale,
  AlertTriangle,
  Sun,
  ShieldCheck,
} from 'lucide-react';
import { AnalysisRecord, ChatMessage, ChatSession, FarmerSettings } from '../types';
import { ASSETS } from '../data/seedData';
import { CropImage } from '../components/CropImage';
import { AgroBotCharacter, BotMood } from '../components/AgroBotCharacter';
import {
  deleteChatSessionFromBackend,
  sendAssistantMessageToBackend,
} from '../services/api';
import { useTranslation } from '../i18n/LanguageContext';

interface AIAssistantPageProps {
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onUpdateSessions: React.Dispatch<React.SetStateAction<ChatSession[]>>;
  settings: FarmerSettings;
  records: AnalysisRecord[];
  queuedPrompt?: string | null;
  onConsumeQueuedPrompt?: () => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

type AdvisorMode = 'balanced' | 'organic' | 'quick';
type TopicCategory = 'all' | 'diseases' | 'soil' | 'weather';

const ADVISOR_MODES: {
  id: AdvisorMode;
  label: string;
  hint: string;
  icon: typeof Scale;
  instruction: string;
}[] = [
  {
    id: 'balanced',
    label: 'Balanced',
    hint: 'Preventive care + targeted treatment',
    icon: Scale,
    instruction: 'Provide balanced, practical agronomy advice combining preventive care and targeted treatment.',
  },
  {
    id: 'organic',
    label: 'Organic',
    hint: 'Neem, bio-inputs & natural care',
    icon: Leaf,
    instruction: 'Prioritize organic, biological, neem-based, and low-chemical remedies first.',
  },
  {
    id: 'quick',
    label: 'Quick Fix',
    hint: 'Short numbered action checklist',
    icon: Zap,
    instruction: 'Respond as a short, numbered 3-to-5 step field action checklist a farmer can execute today.',
  },
];

const DAILY_BRIEFING_STEPS = [
  {
    icon: Sun,
    title: 'Morning Spray Window',
    detail: 'Complete preventive foliar sprays between 6:30 AM – 9:30 AM while winds stay calm and leaves dry fast.',
    prompt: 'What is the safest morning spray dilution and order for Rice and Tomato today?',
  },
  {
    icon: ShieldCheck,
    title: 'Canopy Inspection',
    detail: 'Scout lower shaded leaves on Rice and Tomato plots for grey-centered lesions or concentric ring spots.',
    prompt: 'How do I tell early Rice Leaf Blast apart from harmless nutrient spots on lower leaves?',
  },
  {
    icon: Droplets,
    title: 'Smart Drip Timing',
    detail: 'Run morning-only drip irrigation to cut overnight leaf wetness during 84% forecasted humidity.',
    prompt: 'Create a morning drip irrigation schedule for Rice and Tomato when night humidity reaches 84%.',
  },
];

const VISUAL_LAUNCH_CARDS = [
  {
    id: 'rice-blast',
    crop: 'Rice Paddy',
    title: 'Stop Rice Leaf Blast',
    subtitle: 'Spot & recover fast',
    image: ASSETS.riceLeaf,
    prompt: 'My Rice (Paddy) leaves show diamond-shaped grey lesions. Give me a step-by-step recovery plan.',
  },
  {
    id: 'tomato-blight',
    crop: 'Tomato',
    title: 'Treat Early Blight',
    subtitle: 'Protect fruiting canopy',
    image: ASSETS.tomatoLeaf,
    prompt: 'How do I stop concentric brown ring spots (Early Blight) on lower tomato leaves?',
  },
  {
    id: 'wheat-spot',
    crop: 'Wheat',
    title: 'Wheat Tan Spot Care',
    subtitle: 'Fungal defense plan',
    image: ASSETS.wheatLeaf,
    prompt: 'What causes tan spot on wheat leaves and how should I manage spray timing safely?',
  },
  {
    id: 'maize-boost',
    crop: 'Maize',
    title: 'Boost Healthy Yield',
    subtitle: 'NPK & root strength',
    image: ASSETS.maizeLeaf,
    prompt: 'Give me a balanced NPK and micronutrient schedule to keep my maize crop vigorous and high-yielding.',
  },
];

const TOPIC_PROMPTS: {
  category: Exclude<TopicCategory, 'all'>;
  icon: typeof Bug;
  title: string;
  prompt: string;
}[] = [
  {
    category: 'diseases',
    icon: Bug,
    title: 'Leaf spot risk tonight at 84% humidity',
    prompt: 'With humidity reaching 84% tonight in my area, which leaf diseases should I inspect first tomorrow morning?',
  },
  {
    category: 'diseases',
    icon: Bug,
    title: 'Rotate fungicides safely to prevent resistance',
    prompt: 'How should I rotate preventive fungicides safely so fungal diseases do not build resistance?',
  },
  {
    category: 'soil',
    icon: FlaskConical,
    title: 'Balanced NPK timing for flowering stage',
    prompt: 'What is the ideal NPK and micronutrient ratio during the flowering and grain-filling stage?',
  },
  {
    category: 'soil',
    icon: Sprout,
    title: 'Organic amendments for stronger leaf cuticles',
    prompt: 'Which organic soil amendments help thicken leaf cuticles and improve disease resistance?',
  },
  {
    category: 'weather',
    icon: Droplets,
    title: 'Adjust drip irrigation for humid nights',
    prompt: 'How should I adjust drip irrigation duration and timing when night humidity stays above 80%?',
  },
  {
    category: 'weather',
    icon: Droplets,
    title: 'Safest wind window before light showers',
    prompt: 'When is the safest wind and rain window to spray neem oil or protective fungicides?',
  },
];

const FOLLOW_UP_SETS = {
  disease: [
    'Give me an organic-only alternative',
    'How often should I re-inspect leaves?',
    'Preventive steps for healthy nearby rows',
  ],
  fertilizer: [
    'Early signs of nitrogen deficiency',
    'Combine micronutrients with drip irrigation?',
    'Best morning time for foliar feeding',
  ],
  default: [
    'Summarize as a quick 4-step checklist',
    'What should I avoid during humid nights?',
    'How does this apply to Rice & Tomato plots?',
  ],
};

function getFollowUps(lastContent: string): string[] {
  const lower = lastContent.toLowerCase();
  if (lower.includes('blight') || lower.includes('blast') || lower.includes('fung') || lower.includes('spot')) {
    return FOLLOW_UP_SETS.disease;
  }
  if (lower.includes('npk') || lower.includes('fertil') || lower.includes('soil') || lower.includes('nitrogen')) {
    return FOLLOW_UP_SETS.fertilizer;
  }
  return FOLLOW_UP_SETS.default;
}

function renderFormattedText(content: string) {
  const lines = content.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;

    const parts = line
      .replace(/^[-*]\s+/, '')
      .replace(/^\d+\.\s+/, '')
      .split(/(\*\*[^*]+\*\*)/g)
      .map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      });

    if (/^###\s+/.test(trimmed)) {
      return (
        <h4 key={i} className="font-display text-sm font-bold text-emerald-800 dark:text-emerald-300 pt-1.5">
          {trimmed.replace(/^###\s+/, '')}
        </h4>
      );
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const num = trimmed.match(/^(\d+)\./)?.[1] ?? '•';
      return (
        <div key={i} className="flex items-start gap-2.5 my-1.5">
          <span className="mt-0.5 w-5 h-5 rounded-md bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold font-mono-num flex items-center justify-center shrink-0">
            {num}
          </span>
          <span className="leading-relaxed">{parts}</span>
        </div>
      );
    }

    if (/^[-*]\s+/.test(trimmed)) {
      return (
        <div key={i} className="flex items-start gap-2.5 pl-1 my-1">
          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="leading-relaxed">{parts}</span>
        </div>
      );
    }

    return (
      <p key={i} className="leading-relaxed">
        {parts}
      </p>
    );
  });
}

function VoiceEqualizer({ active, tone = 'emerald' }: { active: boolean; tone?: 'emerald' | 'rose' }) {
  const barColor = tone === 'rose' ? 'bg-rose-400' : 'bg-emerald-400';
  return (
    <span className="inline-flex items-end gap-[3px] h-4" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className={`w-[3px] rounded-full transition-all ${barColor} ${
            active ? 'h-full voice-bar' : 'h-1.5 opacity-60'
          }`}
        />
      ))}
    </span>
  );
}

export function AIAssistantPage({
  sessions,
  activeSessionId,
  onSelectSession,
  onUpdateSessions,
  settings,
  records,
  queuedPrompt,
  onConsumeQueuedPrompt,
  onNotify,
}: AIAssistantPageProps) {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [advisorMode, setAdvisorMode] = useState<AdvisorMode>('balanced');
  const [topicFilter, setTopicFilter] = useState<TopicCategory>('all');
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0];
  const isFreshChat = (activeSession?.messages.length ?? 0) <= 1;

  const recentDiseased = useMemo(
    () => records.filter((r) => r.status === 'Diseased').slice(0, 3),
    [records]
  );

  const filteredTopics = useMemo(
    () =>
      topicFilter === 'all'
        ? TOPIC_PROMPTS
        : TOPIC_PROMPTS.filter((item) => item.category === topicFilter),
    [topicFilter]
  );

  const filteredSessions = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [sessions, historyQuery]);

  const currentModeObj = ADVISOR_MODES.find((m) => m.id === advisorMode) ?? ADVISOR_MODES[0];

  const botMood: BotMood = listening
    ? 'listening'
    : isStreaming
      ? 'thinking'
      : speakingId
        ? 'speaking'
        : 'idle';

  const botBubbleText = listening
    ? `I'm listening in ${settings.language}! Speak naturally.`
    : isStreaming
      ? 'Scanning agronomy guidance for your fields…'
      : speakingId
        ? 'Reading my answer aloud for you.'
        : `Namaste ${settings.fullName || 'Farmer'}! Tap any card or ask me by voice.`;

  useEffect(() => {
    if (!isFreshChat) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeSession?.messages.length, isStreaming, isFreshChat]);

  useEffect(() => {
    if (queuedPrompt && queuedPrompt.trim()) {
      void sendMessage(queuedPrompt);
      onConsumeQueuedPrompt?.();
    }
  }, [queuedPrompt]);

  const handleNewChat = () => {
    const newSession: ChatSession = {
      id: `chat-${Date.now()}`,
      title: 'New Agronomy Chat',
      createdAt: 'Just now',
      messages: [
        {
          id: `m-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          content: `Namaste ${settings.fullName || 'Farmer'}! I'm **AgroBot**, your smart field companion${settings.location ? ` for **${settings.location}**` : ''}.`,
        },
      ],
    };
    onUpdateSessions((prev) => [newSession, ...prev]);
    onSelectSession(newSession.id);
    setShowHistoryDrawer(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSession = (id: string) => {
    void deleteChatSessionFromBackend(id).catch(() => {});
    if (sessions.length === 1) {
      handleNewChat();
      return;
    }
    const next = sessions.filter((s) => s.id !== id);
    onUpdateSessions(next);
    if (activeSessionId === id && next[0]) {
      onSelectSession(next[0].id);
    }
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isStreaming) return;

    const targetSession: ChatSession = activeSession ?? {
      id: `chat-${Date.now()}`,
      title: text.slice(0, 38) + (text.length > 38 ? '…' : ''),
      createdAt: new Date().toISOString().slice(0, 10),
      messages: [],
    };
    if (!activeSession) {
      onSelectSession(targetSession.id);
    }

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: nowTime,
    };
    const assistantMsgId = `a-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: nowTime,
    };

    const updatedTitle =
      targetSession.messages.length <= 1 ? text.slice(0, 38) + (text.length > 38 ? '…' : '') : targetSession.title;

    const nextMessages = [...targetSession.messages, userMsg];
    const applyUpdate = (msgs: ChatMessage[]) => {
      onUpdateSessions((prev) => {
        const exists = prev.some((s) => s.id === targetSession.id);
        if (!exists) {
          return [{ ...targetSession, title: updatedTitle, messages: msgs }, ...prev];
        }
        return prev.map((s) =>
          s.id === targetSession.id ? { ...s, title: updatedTitle, messages: msgs } : s
        );
      });
    };

    applyUpdate([...nextMessages, assistantPlaceholder]);
    setInput('');
    setIsStreaming(true);

    try {
      const apiMessages = nextMessages.map((m, idx) =>
        idx === nextMessages.length - 1 && m.role === 'user'
          ? { role: m.role, content: `${m.content}\n\n[Style preference: ${currentModeObj.instruction}]` }
          : { role: m.role, content: m.content }
      );

      const data = await sendAssistantMessageToBackend({
        message: `${text}\n\n[Style preference: ${currentModeObj.instruction}]`,
        language: settings.language,
        sessionId: targetSession.id,
        location: settings.location,
        history: apiMessages.slice(0, -1),
      });

      const replyText = data.reply?.trim();
      if (!replyText) {
        throw new Error('No response text received. Please try asking again.');
      }

      const refsBlock =
        data.references && data.references.length > 0
          ? `\n\n**Sources:** ${data.references.join(' · ')}`
          : '';

      applyUpdate([
        ...nextMessages,
        {
          ...assistantPlaceholder,
          content: `${replyText}${refsBlock}`,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Assistant.';
      applyUpdate([
        ...nextMessages,
        {
          ...assistantPlaceholder,
          content: `Sorry, I couldn't complete that request: ${msg}`,
        },
      ]);
      onNotify(msg, 'error');
    } finally {
      setIsStreaming(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .webkitSpeechRecognition;
    if (!SpeechRec) {
      onNotify('Voice input is not supported in this browser.', 'error');
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang =
      settings.language === 'Telugu'
        ? 'te-IN'
        : settings.language === 'Hindi'
          ? 'hi-IN'
          : settings.language === 'Tamil'
            ? 'ta-IN'
            : settings.language === 'Kannada'
              ? 'kn-IN'
              : 'en-IN';
    setListening(true);
    recognition.onresult = (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.start();
  };

  const toggleSpeak = (msg: ChatMessage) => {
    if (!('speechSynthesis' in window)) {
      onNotify('Text-to-speech is unavailable in this browser.', 'error');
      return;
    }
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = msg.content.replace(/\*\*/g, '').replace(/###/g, '');
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.rate = settings.voiceSpeed === 'Slow' ? 0.85 : settings.voiceSpeed === 'Fast' ? 1.2 : 1.0;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content.replace(/\*\*/g, ''));
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 2000);
    } catch {
      onNotify('Could not copy response.', 'error');
    }
  };

  const lastAssistantMessage = useMemo(() => {
    const msgs = activeSession?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'assistant' && msgs[i].content) return msgs[i];
    }
    return null;
  }, [activeSession?.messages]);

  return (
    <div className="space-y-6 pb-8 animate-page-enter">
      {/* PANORAMIC ANIMATED AGROBOT HERO STAGE */}
      <section className="relative rounded-3xl overflow-hidden shadow-xl shadow-emerald-950/15 border border-emerald-900/15">
        {/* Sunlit aerial farmland backdrop */}
        <CropImage
          src={ASSETS.landingSunrise}
          alt="Sunlit terraced farmland"
          className="absolute inset-0 w-full h-full object-cover animate-hero-drift"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#022C22]/94 via-[#065F46]/84 to-[#0B3B2E]/68" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_50%,rgba(52,211,153,0.22),transparent_58%)]" />

        <div className="relative z-10 px-6 sm:px-9 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Controls & Copy */}
          <div className="lg:col-span-7 space-y-5 text-white">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-xs font-semibold text-emerald-100">
                <VoiceEqualizer active={botMood !== 'idle'} tone={listening ? 'rose' : 'emerald'} />
                <span className="capitalize">{botMood === 'idle' ? 'AgroBot Ready' : `AgroBot ${botMood}`}</span>
                <span aria-hidden="true">·</span>
                <span>{settings.language}</span>
              </div>
              <span className="text-xs text-emerald-100/85 font-medium">
                {settings.location}
              </span>
            </div>

            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.08]">
                {isFreshChat ? t('assistant.title') : activeSession?.title}
              </h1>
              <p className="mt-2.5 text-sm sm:text-[15px] text-emerald-50/90 max-w-xl leading-relaxed">
                {t('assistant.subtitle', { language: settings.language })}
              </p>
            </div>

            {/* Interactive Advisor Mode + Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center p-1 rounded-2xl bg-black/25 backdrop-blur-md border border-white/15 gap-0.5">
                {ADVISOR_MODES.map(({ id, label, icon: Icon }) => {
                  const active = advisorMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAdvisorMode(id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 ${
                        active
                          ? 'bg-white text-emerald-950 shadow-md'
                          : 'text-emerald-100/85 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowHistoryDrawer(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/22 backdrop-blur-md border border-white/20 text-white text-xs font-semibold transition-colors"
              >
                <History className="w-3.5 h-3.5" />
                {t('assistant.historyTitle')} ({sessions.length})
              </button>

              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#022C22] text-xs font-bold transition-colors shadow-lg shadow-emerald-950/20"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                {t('assistant.newChat')}
              </button>
            </div>
          </div>

          {/* Right Animated Floating Interactive Robot Companion */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-row items-center justify-center lg:justify-end gap-3">
            {/* Live Speech Bubble */}
            <div className="hidden sm:block max-w-[195px] p-3.5 rounded-2xl rounded-br-sm bg-white/95 dark:bg-[#0D1A15]/95 text-slate-800 dark:text-emerald-50 shadow-xl border border-white/70 text-xs font-medium leading-snug animate-card-rise">
              {botBubbleText}
            </div>
            <div className={`${isFreshChat ? 'w-44 h-44 sm:w-52 sm:h-52' : 'w-32 h-32 sm:w-36 sm:h-36'} transition-all duration-500 shrink-0`}>
              <AgroBotCharacter mood={botMood} size="lg" className="w-full h-full" />
            </div>
          </div>
        </div>
      </section>

      {/* MAIN INTERACTIVE CONTENT AREA (OPEN, FULL-WIDTH, NO CRAMPED INNER SCROLLBOX) */}
      {isFreshChat ? (
        <div className="space-y-6">
          {/* Today's Priority Field Briefing */}
          <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Today&apos;s Priority Field Briefing
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tailored for {settings.location} · Tonight humidity 84% · Tap any step to ask AgroBot for details
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {currentModeObj.label} Mode
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {DAILY_BRIEFING_STEPS.map(({ icon: Icon, title, detail, prompt }, idx) => (
                <button
                  key={title}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void sendMessage(prompt)}
                  className="group p-4 rounded-2xl bg-slate-50 hover:bg-emerald-50/80 dark:bg-white/[0.03] dark:hover:bg-emerald-500/10 border border-slate-200/75 hover:border-emerald-300 dark:border-white/[0.07] text-left transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-50"
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="font-mono-num text-xs font-bold text-slate-400 group-hover:text-emerald-600 transition-colors">
                      0{idx + 1}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-800 dark:group-hover:text-emerald-200 transition-colors">
                    {title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {detail}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* 4-Column Photo-Backed Crop Scenario Deck */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Explore Crop Scenarios
              </h2>
              <span className="text-xs text-slate-500">Click any crop to start chatting</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {VISUAL_LAUNCH_CARDS.map((card, i) => (
                <button
                  key={card.id}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void sendMessage(card.prompt)}
                  className={`group relative h-44 rounded-2xl overflow-hidden text-left shadow-md hover:shadow-xl hover:shadow-emerald-950/15 transition-all duration-300 hover:-translate-y-1 disabled:opacity-50 animate-card-rise stagger-${i + 1}`}
                >
                  <CropImage
                    src={card.image}
                    alt={card.crop}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#041B12]/92 via-[#041B12]/40 to-transparent" />
                  <div className="relative z-10 h-full p-4 flex flex-col justify-between text-white">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-200 tracking-wide">
                        {card.crop}
                      </span>
                      <span className="w-8 h-8 rounded-full bg-white/15 group-hover:bg-emerald-500 backdrop-blur-sm flex items-center justify-center transition-colors">
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>
                    <div>
                      <div className="font-display text-base font-bold leading-tight">
                        {card.title}
                      </div>
                      <div className="text-xs text-white/80 mt-0.5">{card.subtitle}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Active Farm Alerts + Filterable Quick Questions */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {recentDiseased.length > 0 && (
              <section className="xl:col-span-5 surface-card rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Ask About Your Recent Scans
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {recentDiseased.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      disabled={isStreaming}
                      onClick={() =>
                        void sendMessage(
                          `Explain ${rec.diseaseName} detected on my ${rec.cropName} (${rec.severity} severity) and give me a step-by-step recovery plan.`
                        )
                      }
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-white/[0.03] dark:hover:bg-emerald-500/10 border border-slate-200/70 hover:border-emerald-300 dark:border-white/[0.07] text-left transition-all group disabled:opacity-50"
                    >
                      <CropImage
                        src={rec.imageUrl}
                        alt={rec.cropName}
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {rec.cropName}
                        </div>
                        <div className="text-xs text-rose-600 dark:text-rose-400 font-medium truncate">
                          {rec.diseaseName} · {rec.severity}
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 shrink-0 mr-1" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section
              className={`${recentDiseased.length > 0 ? 'xl:col-span-7' : 'xl:col-span-12'} surface-card rounded-2xl p-5 space-y-4`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Popular Questions
                </h3>
                <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/[0.05] gap-0.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'diseases', label: 'Diseases' },
                      { id: 'soil', label: 'Soil & NPK' },
                      { id: 'weather', label: 'Weather' },
                    ] as { id: TopicCategory; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTopicFilter(tab.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        topicFilter === tab.id
                          ? 'bg-white dark:bg-[#162028] text-emerald-700 dark:text-emerald-300 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredTopics.map(({ icon: Icon, title, prompt }) => (
                  <button
                    key={title}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => void sendMessage(prompt)}
                    className="group flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-white/[0.03] dark:hover:bg-emerald-500/10 border border-slate-200/70 hover:border-emerald-300 dark:border-white/[0.07] text-left transition-all disabled:opacity-50"
                  >
                    <span className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-snug pt-0.5 flex-1">
                      {title}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* ACTIVE CONVERSATION STREAM */
        <section className="max-w-4xl mx-auto w-full space-y-5 px-1">
          {activeSession?.messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLatestAssistant = !isUser && msg.id === lastAssistantMessage?.id && !isStreaming;
            const isActivelyStreaming = !isUser && isStreaming && idx === activeSession.messages.length - 1;
            return (
              <div key={msg.id} className="space-y-2.5 animate-card-rise">
                <div className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <div
                      className={`w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border flex items-center justify-center shrink-0 mt-0.5 shadow-sm transition-all ${
                        isActivelyStreaming
                          ? 'border-sky-400 ring-4 ring-sky-400/20'
                          : 'border-emerald-200 dark:border-emerald-500/25'
                      }`}
                    >
                      <AgroBotCharacter
                        mood={isActivelyStreaming ? 'thinking' : speakingId === msg.id ? 'speaking' : 'idle'}
                        size="sm"
                        className="w-9 h-9"
                      />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-5 py-4 text-sm ${
                      isUser
                        ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-medium rounded-tr-sm shadow-lg shadow-emerald-950/12'
                        : 'surface-card rounded-tl-sm text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isUser ? (
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : msg.content ? (
                      <div className="space-y-1">{renderFormattedText(msg.content)}</div>
                    ) : (
                      <div className="flex items-center gap-3 py-1">
                        <VoiceEqualizer active tone="emerald" />
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          AgroBot is crafting your {currentModeObj.label.toLowerCase()} response…
                        </span>
                      </div>
                    )}

                    {msg.content && (
                      <div
                        className={`mt-3 pt-2.5 flex items-center gap-4 text-[11px] border-t ${
                          isUser
                            ? 'border-white/15 text-emerald-100 justify-end'
                            : 'border-slate-100 dark:border-white/[0.06] text-slate-400'
                        }`}
                      >
                        <span className="font-mono-num">{msg.timestamp}</span>
                        {!isUser && (
                          <div className="flex items-center gap-3.5">
                            <button
                              type="button"
                              onClick={() => toggleSpeak(msg)}
                              className="inline-flex items-center gap-1.5 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 font-semibold transition-colors"
                              aria-label={speakingId === msg.id ? 'Stop reading' : 'Read aloud'}
                            >
                              {speakingId === msg.id ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-600 dark:text-emerald-400">Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  Listen
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg)}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 font-semibold transition-colors"
                              aria-label="Copy response"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-600">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-10 h-10 rounded-2xl bg-slate-200 dark:bg-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>

                {isLatestAssistant && (
                  <div className="pl-[58px] flex flex-wrap gap-2">
                    {getFollowUps(msg.content).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendMessage(q)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 border border-emerald-200/80 dark:border-emerald-500/25 text-xs font-semibold text-emerald-800 dark:text-emerald-300 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </section>
      )}

      {/* STICKY FLOATING COMMAND BAR */}
      <div className="sticky bottom-4 z-20 max-w-4xl mx-auto w-full pt-2">
        {listening && (
          <div className="mb-2.5 px-4 py-2.5 rounded-2xl bg-rose-500 text-white shadow-lg shadow-rose-900/20 flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2.5">
              <VoiceEqualizer active tone="rose" />
              {t('assistant.listening', { language: settings.language })}
            </div>
            <span className="text-[11px] opacity-90">{t('assistant.stopReading')}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 p-2 rounded-2xl bg-white/95 dark:bg-[#0D1318]/95 backdrop-blur-xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl shadow-emerald-950/12 focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/15 transition-all"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`p-3.5 rounded-xl transition-all shrink-0 ${
              listening
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30'
                : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/12 dark:hover:bg-emerald-500/22 text-emerald-700 dark:text-emerald-300'
            }`}
            aria-label={t('assistant.voiceInput')}
            title={t('assistant.voiceInput')}
          >
            <Mic className="w-[18px] h-[18px]" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('assistant.inputPlaceholder', { language: settings.language })}
            className="flex-1 bg-transparent px-2 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-white/[0.08] disabled:text-slate-500 text-white font-semibold text-sm transition-all shrink-0 shadow-sm shadow-emerald-700/25"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{isStreaming ? t('assistant.sending') : t('assistant.sendBtn')}</span>
          </button>
        </form>
      </div>

      {/* SLIDE-OVER SEARCHABLE HISTORY DRAWER */}
      {showHistoryDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t('assistant.historyTitle')}>
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm"
            onClick={() => setShowHistoryDrawer(false)}
          />
          <div className="relative z-10 w-80 sm:w-96 max-w-[88vw] h-full bg-white dark:bg-[#0A1014] border-l border-slate-200 dark:border-white/[0.08] flex flex-col shadow-2xl animate-drawer-in">
            <div className="p-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {t('assistant.historyTitle')}
                </h3>
                <p className="text-[11px] text-slate-500">{sessions.length}</p>
              </div>
              <button
                onClick={() => setShowHistoryDrawer(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                aria-label={t('common.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-100 dark:border-white/[0.06]">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder={t('common.search')}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {filteredSessions.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {t('assistant.noSessions')}
                </div>
              ) : (
                filteredSessions.map((session) => {
                  const active = session.id === activeSession?.id;
                  return (
                    <div
                      key={session.id}
                      onClick={() => {
                        onSelectSession(session.id);
                        setShowHistoryDrawer(false);
                      }}
                      className={`group flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/30'
                          : 'hover:bg-slate-50 dark:hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <MessageSquare className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate text-slate-800 dark:text-slate-200">
                          {session.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {session.createdAt} · {session.messages.length} msgs
                        </div>
                      </div>
                      {sessions.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSession(session.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          aria-label="Delete chat session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
