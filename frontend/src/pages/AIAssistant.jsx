import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  History,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANGUAGE_LABELS } from '../data/translations';
import { deleteChatSession, sendAssistantMessage } from '../services/api';
import { getCurrentTimeLabel, getTodayIsoDate } from '../utils/formatters';

function getGreetingForLanguage(language) {
  if (language === 'te') {
    return 'నమస్కారం! నేను మీ ఆగ్రోవిజన్ AI వ్యవసాయ సహాయకుడిని. పంటల వ్యాధులు, తెగుళ్లు, ఎరువులు లేదా నీటిపారుదల గురించి అడగండి.';
  }
  if (language === 'hi') {
    return 'नमस्ते! मैं आपका एग्रोविजन AI कृषि सहायक हूँ। फसल रोग, कीट, उर्वरक, सिंचाई या मौसम सलाह के बारे में पूछें।';
  }
  return 'Namaste! I am your AgroVision AI Agricultural Assistant. Ask me about plant diseases, pests, fertilizers, irrigation, or weather advisories.';
}

function getSpeechLocale(language) {
  if (language === 'te') return 'te-IN';
  if (language === 'hi') return 'hi-IN';
  return 'en-IN';
}

export default function AIAssistant() {
  const {
    chatSessions,
    setChatSessions,
    preferences,
    language,
    backendConnected,
    showToast,
    t,
  } = useApp();

  const [activeSessionId, setActiveSessionId] = useState(
    () => chatSessions[0]?.id || 'chat-new'
  );
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const activeSession =
    chatSessions.find((s) => s.id === activeSessionId) || chatSessions[0] || null;
  const messages = activeSession?.messages || [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleNewChat = () => {
    const newId = `chat-${Date.now()}`;
    const newSession = {
      id: newId,
      title: t('new_chat'),
      updatedAt: getTodayIsoDate(),
      messages: [
        {
          id: `msg-${Date.now()}`,
          role: 'ai',
          text: getGreetingForLanguage(language),
          timestamp: getCurrentTimeLabel(),
          isMock: !backendConnected,
        },
      ],
    };
    setChatSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newId);
    setMobileHistoryOpen(false);
  };

  const handleDeleteSession = async (e, id) => {
    e.stopPropagation();
    await deleteChatSession(id);
    setChatSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeSessionId === id) {
        setActiveSessionId(next[0]?.id || '');
      }
      return next;
    });
    showToast('Chat session removed.', 'info');
  };

  const sendMessageText = async (rawText) => {
    const text = rawText.trim();
    if (!text || sending) return;

    let sessionId = activeSession?.id;
    const userMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: getCurrentTimeLabel(),
    };

    if (!sessionId) {
      sessionId = `chat-${Date.now()}`;
      const created = {
        id: sessionId,
        title: text.slice(0, 32),
        updatedAt: getTodayIsoDate(),
        messages: [userMessage],
      };
      setChatSessions((prev) => [created, ...prev]);
      setActiveSessionId(sessionId);
    } else {
      setChatSessions((prev) =>
        prev.map((session) => {
          if (session.id !== sessionId) return session;
          const isUntitled =
            session.title === 'New Chat' ||
            session.title === t('new_chat') ||
            session.messages.length <= 1;
          return {
            ...session,
            title: isUntitled ? text.slice(0, 32) : session.title,
            updatedAt: getTodayIsoDate(),
            messages: [...session.messages, userMessage],
          };
        })
      );
    }

    setInput('');
    setSending(true);

    try {
      const res = await sendAssistantMessage({
        message: text,
        language,
        sessionId,
        location: preferences.location,
        history: [...messages, userMessage],
      });

      const aiMessage = {
        id: `a-${Date.now()}`,
        role: 'ai',
        text: res.data.reply,
        timestamp: getCurrentTimeLabel(),
        isMock: res.isMock,
      };

      setChatSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? { ...session, messages: [...session.messages, aiMessage] }
            : session
        )
      );
    } catch (err) {
      showToast(err.message || 'Unable to get AI response.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessageText(input);
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast(
        'Voice input is not supported in this browser. Please type your question.',
        'error'
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = getSpeechLocale(language);
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setListening(true);
        showToast('Listening... speak your question', 'info');
      };

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          showToast('Voice captured!', 'success');
        }
      };

      recognition.onerror = () => {
        setListening(false);
        showToast('Could not capture voice. Check microphone permissions.', 'error');
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      showToast('Microphone could not be started.', 'error');
    }
  };

  const speakText = (text) => {
    if (!window.speechSynthesis) {
      showToast('Voice output is not supported in this browser.', 'error');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getSpeechLocale(language);
    utterance.rate = parseFloat(preferences.voiceRate || '1') || 1;
    window.speechSynthesis.speak(utterance);
  };

  const suggestedQuestions = Array.isArray(t('suggested_questions'))
    ? t('suggested_questions')
    : [];

  return (
    <section className="fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-140px)] min-h-[540px]">
        {/* Chat History Sidebar (Desktop) */}
        <div className="hidden lg:flex lg:col-span-3 flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">{t('chat_history')}</h3>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-sm">
            {chatSessions.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8 px-2">
                No conversations yet. Start a new chat!
              </p>
            ) : (
              chatSessions.map((session) => {
                const isSelected = session.id === activeSession?.id;
                return (
                  <div
                    key={session.id}
                    onClick={() => setActiveSessionId(session.id)}
                    className={`group px-3 py-2 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold'
                        : 'bg-slate-50 hover:bg-emerald-50/70 text-slate-700 font-medium border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate text-xs">{session.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, session.id)}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-0.5 rounded transition shrink-0 cursor-pointer"
                      aria-label={`Delete ${session.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="lg:col-span-9 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden relative">
          {/* Chat Header */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-emerald-50/40">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-slate-800 text-sm sm:text-base truncate">
                  {t('assistant_title')}
                </h3>
                <p className="text-[11px] font-medium flex items-center gap-1.5 text-emerald-700">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      backendConnected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span className="truncate">
                    {backendConnected ? 'Online • Agronomy Expert' : 'Demo Mode • Local Guide'} &bull;{' '}
                    {LANGUAGE_LABELS[language]}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileHistoryOpen((open) => !open)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-emerald-100/70 transition cursor-pointer"
                aria-label="Toggle chat history"
              >
                {mobileHistoryOpen ? (
                  <X className="w-4 h-4" />
                ) : (
                  <History className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNewChat}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 px-3 py-1.5 rounded-lg transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t('new_chat')}
              </button>
            </div>
          </div>

          {/* Mobile Chat History Drawer */}
          {mobileHistoryOpen && (
            <div className="lg:hidden border-b border-slate-200 bg-slate-50 p-3 max-h-48 overflow-y-auto space-y-1.5">
              {chatSessions.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-2">No saved chats yet.</p>
              ) : (
                chatSessions.map((session) => (
                  <div
                    key={session.id}
                    onClick={() => {
                      setActiveSessionId(session.id);
                      setMobileHistoryOpen(false);
                    }}
                    className={`px-3 py-2 rounded-xl flex items-center justify-between text-xs cursor-pointer ${
                      session.id === activeSession?.id
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="truncate">{session.title}</span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, session.id)}
                      className="ml-2 opacity-80 hover:opacity-100"
                      aria-label="Delete chat"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/50">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-12">
                <Bot className="w-10 h-10 mb-2 text-emerald-500/70" />
                <p className="text-sm font-semibold text-slate-600">
                  Start a conversation with AgroVision AI
                </p>
                <p className="text-xs mt-1 max-w-sm">
                  Choose a suggested question below or type your farming query in English, Telugu,
                  or Hindi.
                </p>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                      isUser
                        ? 'bg-emerald-600 text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-700 rounded-bl-sm'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>
                    <div
                      className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] ${
                        isUser ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      <span>
                        {msg.timestamp}
                        {!isUser && msg.isMock ? ' • Demo guide' : ''}
                      </span>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => speakText(msg.text)}
                          className="inline-flex items-center gap-1 hover:text-emerald-600 transition cursor-pointer"
                          title="Read aloud"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Listen</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.3s]" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Questions */}
          <div className="px-4 py-2.5 border-t border-slate-100 bg-white flex flex-wrap gap-2">
            {suggestedQuestions.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => sendMessageText(question)}
                disabled={sending}
                className="text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-full transition cursor-pointer disabled:opacity-50"
              >
                {question}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <button
              type="button"
              onClick={handleVoiceInput}
              title={listening ? 'Stop voice input' : 'Voice input'}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                listening
                  ? 'bg-rose-500 text-white pulse-ring'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('assistant_placeholder')}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="px-4 sm:px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-semibold text-sm flex items-center gap-2 shrink-0 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <span className="hidden sm:inline">{t('send_btn')}</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
