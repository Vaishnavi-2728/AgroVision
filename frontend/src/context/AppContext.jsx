import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ANALYSIS_HISTORY,
  DEFAULT_CHAT_SESSIONS,
  DEFAULT_USER_PREFERENCES,
  MOCK_WEATHER_DATA,
} from '../data/mockData';
import { translations } from '../data/translations';
import {
  deleteAnalysisRecord,
  getAnalysisHistory,
  getUserPreferences,
  getWeatherAdvisory,
  logoutUser,
  saveAnalysisRecord,
  updateUserPreferences,
} from '../services/api';
import { getShortLocation } from '../utils/formatters';

const STORAGE_KEYS = {
  history: 'agrovision_history',
  preferences: 'agrovision_preferences',
  lang: 'agrovision_lang',
  chats: 'agrovision_chat_sessions',
};

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [history, setHistory] = useState(() =>
    safeReadJson(STORAGE_KEYS.history, DEFAULT_ANALYSIS_HISTORY)
  );

  const [preferences, setPreferences] = useState(() => {
    const stored = safeReadJson(STORAGE_KEYS.preferences, DEFAULT_USER_PREFERENCES);
    const storedLang = localStorage.getItem(STORAGE_KEYS.lang);
    return {
      ...DEFAULT_USER_PREFERENCES,
      ...stored,
      language: storedLang || stored?.language || DEFAULT_USER_PREFERENCES.language,
      notifications: {
        ...DEFAULT_USER_PREFERENCES.notifications,
        ...(stored?.notifications || {}),
      },
    };
  });

  const [chatSessions, setChatSessions] = useState(() =>
    safeReadJson(STORAGE_KEYS.chats, DEFAULT_CHAT_SESSIONS)
  );

  const [weather, setWeather] = useState({
    ...MOCK_WEATHER_DATA,
    isMock: true,
  });
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [backendConnected, setBackendConnected] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [toast, setToast] = useState({ open: false, message: '', type: 'success' });
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ open: true, message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, open: false }));
    }, 3200);
  }, []);

  const hideToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast((prev) => ({ ...prev, open: false }));
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // Ignore quota errors (e.g. very large uploaded images in localStorage)
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(preferences));
      localStorage.setItem(STORAGE_KEYS.lang, preferences.language);
    } catch {
      // Ignore storage errors
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.chats, JSON.stringify(chatSessions));
    } catch {
      // Ignore storage errors
    }
  }, [chatSessions]);

  const refreshWeather = useCallback(
    async (locationOverride) => {
      const targetLocation = locationOverride || preferences.location;
      setWeatherLoading(true);
      setWeatherError('');
      try {
        const result = await getWeatherAdvisory(targetLocation);
        setWeather(result.data);
        if (!result.isMock) {
          setBackendConnected(true);
        }
      } catch (err) {
        setWeatherError(err.message || 'Unable to load weather advisory.');
      } finally {
        setWeatherLoading(false);
      }
    },
    [preferences.location]
  );

  // Non-blocking initial sync with FastAPI backend if reachable
  useEffect(() => {
    let mounted = true;
    async function hydrateFromBackend() {
      try {
        const [historyRes, prefsRes] = await Promise.allSettled([
          getAnalysisHistory(),
          getUserPreferences(),
        ]);

        if (!mounted) return;

        if (
          historyRes.status === 'fulfilled' &&
          !historyRes.value.isMock &&
          Array.isArray(historyRes.value.data)
        ) {
          setHistory(historyRes.value.data);
          setBackendConnected(true);
        }

        if (
          prefsRes.status === 'fulfilled' &&
          !prefsRes.value.isMock &&
          prefsRes.value.data
        ) {
          setPreferences((prev) => ({
            ...prev,
            ...prefsRes.value.data,
            notifications: {
              ...prev.notifications,
              ...(prefsRes.value.data.notifications || {}),
            },
          }));
          setBackendConnected(true);
        }
      } catch {
        // Keep local/demo data silently
      }
    }

    hydrateFromBackend();
    refreshWeather();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addAnalysis = useCallback(
    async (record) => {
      const saved = await saveAnalysisRecord(record);
      const finalRecord = saved.data || record;
      setHistory((prev) => {
        const exists = prev.some((item) => item.id === finalRecord.id);
        if (exists) return prev;
        return [finalRecord, ...prev];
      });
      if (!saved.isMock) setBackendConnected(true);
      return saved;
    },
    []
  );

  const removeAnalysis = useCallback(async (id) => {
    await deleteAnalysisRecord(id);
    setHistory((prev) => prev.filter((item) => item.id !== id));
    setSelectedReportId((prev) => (prev === id ? null : prev));
  }, []);

  const updatePreferences = useCallback(async (nextPreferences) => {
    const res = await updateUserPreferences(nextPreferences);
    const merged = {
      ...nextPreferences,
      notifications: {
        ...DEFAULT_USER_PREFERENCES.notifications,
        ...(nextPreferences.notifications || {}),
      },
    };
    setPreferences(merged);
    if (!res.isMock) setBackendConnected(true);
    return res;
  }, []);

  const setLanguage = useCallback(
    (lang) => {
      setPreferences((prev) => ({ ...prev, language: lang }));
      const label = lang === 'en' ? 'English' : lang === 'te' ? 'Telugu' : 'Hindi';
      showToast(`Language switched to ${label}`, 'info');
    },
    [showToast]
  );

  const performLogout = useCallback(async () => {
    await logoutUser();
    localStorage.removeItem('agrovision_auth_token');
    showToast('Logged out successfully.', 'success');
  }, [showToast]);

  const shortLocation = useMemo(
    () => getShortLocation(preferences.location),
    [preferences.location]
  );

  const t = useCallback(
    (key) => {
      const langPack = translations[preferences.language] || translations.en;
      const value = langPack[key] ?? translations.en[key] ?? key;
      if (typeof value === 'string') {
        return value.replace(/\{location\}/g, shortLocation);
      }
      return value;
    },
    [preferences.language, shortLocation]
  );

  const stats = useMemo(() => {
    const total = history.length;
    const healthy = history.filter((item) => item.status === 'Healthy').length;
    const diseased = history.filter((item) => item.status === 'Diseased').length;
    return { total, healthy, diseased };
  }, [history]);

  const value = useMemo(
    () => ({
      history,
      stats,
      preferences,
      shortLocation,
      language: preferences.language,
      chatSessions,
      setChatSessions,
      weather,
      weatherLoading,
      weatherError,
      refreshWeather,
      backendConnected,
      sidebarOpen,
      setSidebarOpen,
      selectedReportId,
      setSelectedReportId,
      addAnalysis,
      removeAnalysis,
      updatePreferences,
      setLanguage,
      performLogout,
      t,
      toast,
      showToast,
      hideToast,
    }),
    [
      history,
      stats,
      preferences,
      shortLocation,
      chatSessions,
      weather,
      weatherLoading,
      weatherError,
      refreshWeather,
      backendConnected,
      sidebarOpen,
      selectedReportId,
      addAnalysis,
      removeAnalysis,
      updatePreferences,
      setLanguage,
      performLogout,
      t,
      toast,
      showToast,
      hideToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
