import { useEffect, useState } from 'react';
import {
  AnalysisRecord,
  ChatSession,
  FarmerSettings,
  PageId,
  SupportedLanguage,
} from './types';
import {
  INITIAL_ANALYSIS_RECORDS,
  INITIAL_CHAT_SESSIONS,
  INITIAL_SETTINGS,
  LANGUAGE_LABELS,
} from './data/seedData';
import { LanguageProvider } from './i18n/LanguageContext';
import { translate } from './i18n/translations';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Toast, ToastMessage } from './components/Toast';
import { AnalysisDetailDrawer } from './components/AnalysisDetailDrawer';
import { DashboardPage } from './pages/DashboardPage';
import { DiseaseDetectionPage } from './pages/DiseaseDetectionPage';
import { CropMonitoringPage } from './pages/CropMonitoringPage';
import { CropCalendarPage } from './pages/CropCalendarPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { WeatherAdvisoryPage } from './pages/WeatherAdvisoryPage';
import { ReportsPage } from './pages/ReportsPage';
import { AnalysisHistoryPage } from './pages/AnalysisHistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import {
  ApiError,
  BackendWeatherPayload,
  clearAccessToken,
  deleteAnalysisFromBackend,
  fetchAnalysisHistoryFromBackend,
  fetchChatSessionsFromBackend,
  fetchMeFromBackend,
  fetchUserPreferencesFromBackend,
  fetchWeatherAdvisoryFromBackend,
  getAccessToken,
  isTokenExpired,
  logoutInBackend,
  saveUserPreferencesToBackend,
} from './services/api';

const STORAGE_KEYS = {
  records: 'agrovision_records_v1',
  settings: 'agrovision_settings_v1',
  sessions: 'agrovision_sessions_v1',
  theme: 'agrovision_theme_v1',
  language: 'agrovision_language_v1',
  activePage: 'agrovision_active_page_v1',
  viewMode: 'agrovision_view_mode_v1',
};

const VALID_PAGES: PageId[] = [
  'dashboard',
  'detection',
  'monitoring',
  'calendar',
  'assistant',
  'weather',
  'reports',
  'history',
  'settings',
];

function getPageFromHash(): PageId | null {
  try {
    const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase() as PageId;
    return VALID_PAGES.includes(raw) ? raw : null;
  } catch {
    return null;
  }
}

function loadInitialActivePage(): PageId {
  const fromHash = getPageFromHash();
  if (fromHash) return fromHash;
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.activePage) as PageId | null;
    if (saved && VALID_PAGES.includes(saved)) return saved;
  } catch {
    // Ignore
  }
  return 'dashboard';
}

function hasValidStoredToken(): boolean {
  const token = getAccessToken();
  return Boolean(token && !isTokenExpired(token));
}

function loadInitialViewMode(): 'home' | 'login' | 'app' {
  const hashPage = getPageFromHash();
  if (hasValidStoredToken()) {
    try {
      const savedView = localStorage.getItem(STORAGE_KEYS.viewMode);
      if (savedView === 'home' && !hashPage) return 'home';
    } catch {
      // Ignore
    }
    return 'app';
  }
  // Unauthenticated user trying to open a protected page directly -> redirect to Sign In
  if (hashPage) return 'login';
  try {
    if (window.location.hash === '#/login') return 'login';
  } catch {
    // Ignore
  }
  return 'home';
}

function loadStoredLanguage(): SupportedLanguage {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.language) as SupportedLanguage | null;
    if (raw && raw in LANGUAGE_LABELS) return raw;
  } catch {
    // Ignore storage errors
  }
  return 'English';
}

const EMPTY_SETTINGS: FarmerSettings = {
  ...INITIAL_SETTINGS,
  fullName: '',
  phone: '',
  email: '',
  location: '',
  farmSize: '',
  language: loadStoredLanguage(),
};

function clearLegacySharedStorage() {
  try {
    localStorage.removeItem(STORAGE_KEYS.records);
    localStorage.removeItem(STORAGE_KEYS.settings);
    localStorage.removeItem(STORAGE_KEYS.sessions);
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const [viewMode, setViewMode] = useState<'home' | 'login' | 'app'>(loadInitialViewMode);
  const [loginMode, setLoginMode] = useState<'signin' | 'signup'>('signin');
  const [activePage, setActivePage] = useState<PageId>(loadInitialActivePage);
  const [authChecking, setAuthChecking] = useState<boolean>(() => hasValidStoredToken());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
    } catch {
      return false;
    }
  });

  const [records, setRecords] = useState<AnalysisRecord[]>([]);
  const [settings, setSettings] = useState<FarmerSettings>(EMPTY_SETTINGS);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('chat-new');

  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [inspectedRecord, setInspectedRecord] = useState<AnalysisRecord | null>(null);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [liveWeather, setLiveWeather] = useState<BackendWeatherPayload | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const resetUserWorkspaceState = () => {
    clearLegacySharedStorage();
    setRecords([]);
    setSessions([]);
    setActiveSessionId('chat-new');
    setSelectedReportId(null);
    setInspectedRecord(null);
    setQueuedPrompt(null);
    setLiveWeather(null);
    setSettings({ ...EMPTY_SETTINGS, language: loadStoredLanguage() });
  };

  const hydrateAuthenticatedUser = async (fallbackLocation = ''): Promise<boolean> => {
    const token = getAccessToken();
    if (!token || isTokenExpired(token)) {
      return false;
    }

    try {
      await fetchMeFromBackend();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearAccessToken();
        resetUserWorkspaceState();
        setLoginMode('signin');
        setViewMode('login');
        try {
          window.location.hash = '#/login';
        } catch {
          // Ignore
        }
        notify('Your session has expired. Please sign in again.', 'error');
        return false;
      }
      // Transient network / server-waking error: keep token & continue loading what is available
    }

    const [historyRes, prefsRes, sessionsRes] = await Promise.allSettled([
      fetchAnalysisHistoryFromBackend(),
      fetchUserPreferencesFromBackend(),
      fetchChatSessionsFromBackend(),
    ]);

    if (historyRes.status === 'fulfilled') {
      setRecords(historyRes.value);
    }
    let resolvedLocation = fallbackLocation;
    if (prefsRes.status === 'fulfilled') {
      setSettings((prev) => ({ ...prev, ...prefsRes.value }));
      resolvedLocation = prefsRes.value.location || fallbackLocation;
    }
    if (sessionsRes.status === 'fulfilled') {
      setSessions(sessionsRes.value);
      setActiveSessionId((curr) =>
        sessionsRes.value.some((s) => s.id === curr) ? curr : (sessionsRes.value[0]?.id ?? 'chat-new')
      );
    }
    if (resolvedLocation.trim()) {
      const weatherRes = await fetchWeatherAdvisoryFromBackend(resolvedLocation).catch(() => null);
      if (weatherRes) {
        setLiveWeather(weatherRes);
      }
    }
    return true;
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.viewMode, viewMode);
      localStorage.setItem(STORAGE_KEYS.activePage, activePage);
      if (viewMode === 'app') {
        const targetHash = `#/${activePage}`;
        if (window.location.hash !== targetHash) {
          window.history.replaceState(null, '', targetHash);
        }
      } else if (viewMode === 'login') {
        if (window.location.hash !== '#/login') {
          window.history.replaceState(null, '', '#/login');
        }
      } else if (window.location.hash && window.location.hash !== '#/') {
        window.history.replaceState(null, '', '#/');
      }
    } catch {
      // Ignore
    }
  }, [viewMode, activePage]);

  useEffect(() => {
    const onHashChange = () => {
      const hashPage = getPageFromHash();
      if (hashPage) {
        if (hasValidStoredToken()) {
          setActivePage(hashPage);
          setViewMode('app');
        } else {
          setLoginMode('signin');
          setViewMode('login');
          notify('Please sign in to access that page.', 'error');
        }
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.language, settings.language);
    } catch {
      // Ignore
    }
  }, [settings.language]);

  // Hydrate records, preferences, chat sessions & live weather on mount when a valid token exists
  useEffect(() => {
    clearLegacySharedStorage();
    if (!hasValidStoredToken()) {
      if (getAccessToken()) {
        clearAccessToken();
      }
      setAuthChecking(false);
      return;
    }
    void hydrateAuthenticatedUser().finally(() => {
      setAuthChecking(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const notify = (message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4200);
  };

  const handleLanguageChange = (language: SupportedLanguage) => {
    try {
      localStorage.setItem(STORAGE_KEYS.language, language);
    } catch {
      // Ignore
    }
    setSettings((prev) => {
      const next = { ...prev, language };
      if (getAccessToken()) {
        void saveUserPreferencesToBackend(next).catch(() => {});
      }
      return next;
    });
    notify(translate(language, 'settings.languageUpdated', { language: LANGUAGE_LABELS[language] }), 'success');
  };

  const refreshHistoryAndWeather = async (locationOverride?: string) => {
    if (!hasValidStoredToken()) return;
    const hist = await fetchAnalysisHistoryFromBackend().catch(() => null);
    if (hist) {
      setRecords(hist);
    }
    const loc = (locationOverride ?? settings.location).trim();
    if (loc) {
      const weatherRes = await fetchWeatherAdvisoryFromBackend(loc).catch(() => null);
      if (weatherRes) {
        setLiveWeather(weatherRes);
      }
    }
  };

  const navigateToPage = (page: PageId) => {
    setActivePage(page);
    if (page === 'dashboard' || page === 'history' || page === 'reports' || page === 'weather') {
      void refreshHistoryAndWeather();
    }
  };

  const handleSaveRecord = (record: AnalysisRecord) => {
    setRecords((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
    setSelectedReportId(record.id);
    void refreshHistoryAndWeather();
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setSelectedReportId((curr) => (curr === id ? null : curr));
    void deleteAnalysisFromBackend(id)
      .then(() => {
        notify(`Removed analysis record ${id}`, 'success');
        void refreshHistoryAndWeather();
      })
      .catch((err) => {
        notify(err instanceof Error ? err.message : 'Could not delete record.', 'error');
        void refreshHistoryAndWeather();
      });
  };

  const handleSaveSettings = (next: FarmerSettings) => {
    setSettings(next);
    if (next.location.trim()) {
      void fetchWeatherAdvisoryFromBackend(next.location.trim())
        .then((w) => setLiveWeather(w))
        .catch(() => {});
    }
  };

  const handleOpenReport = (record: AnalysisRecord) => {
    setSelectedReportId(record.id);
    navigateToPage('reports');
  };

  const handleAskAssistant = (prompt: string) => {
    setQueuedPrompt(prompt);
    navigateToPage('assistant');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            records={records}
            settings={settings}
            onNavigate={navigateToPage}
            onInspectRecord={setInspectedRecord}
          />
        );
      case 'detection':
        return (
          <DiseaseDetectionPage
            settings={settings}
            onSaveRecord={handleSaveRecord}
            onOpenReport={handleOpenReport}
            onAskAboutDiagnosis={handleAskAssistant}
            onNotify={notify}
          />
        );
      case 'monitoring':
        return <CropMonitoringPage settings={settings} onNotify={notify} />;
      case 'calendar':
        return (
          <CropCalendarPage
            settings={settings}
            onOpenMonitoring={() => navigateToPage('monitoring')}
            onOpenDetection={() => navigateToPage('detection')}
            onNotify={notify}
          />
        );
      case 'assistant':
        return (
          <AIAssistantPage
            sessions={sessions}
            activeSessionId={activeSessionId}
            onSelectSession={setActiveSessionId}
            onUpdateSessions={setSessions}
            settings={settings}
            records={records}
            queuedPrompt={queuedPrompt}
            onConsumeQueuedPrompt={() => setQueuedPrompt(null)}
            onNotify={notify}
          />
        );
      case 'weather':
        return <WeatherAdvisoryPage settings={settings} liveWeather={liveWeather} />;
      case 'reports':
        return (
          <ReportsPage
            records={records}
            settings={settings}
            selectedRecordId={selectedReportId}
            onSelectRecordId={setSelectedReportId}
            onNotify={notify}
          />
        );
      case 'history':
        return (
          <AnalysisHistoryPage
            records={records}
            onInspectRecord={setInspectedRecord}
            onDeleteRecord={handleDeleteRecord}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onLogout={() => {
              void logoutInBackend();
              clearAccessToken();
              resetUserWorkspaceState();
              try {
                localStorage.removeItem(STORAGE_KEYS.activePage);
                localStorage.removeItem(STORAGE_KEYS.viewMode);
              } catch {
                // Ignore
              }
              setLoginMode('signin');
              setViewMode('login');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              notify('You have signed out.', 'success');
            }}
            onNotify={notify}
          />
        );
      default:
        return null;
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F4F7F5] dark:bg-[#070B0E] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
          <div className="w-9 h-9 rounded-full border-3 border-emerald-500 border-t-transparent animate-spin" />
          <p className="text-sm font-medium">Restoring your AgroVision session…</p>
        </div>
      </div>
    );
  }

  if (viewMode === 'home') {
    return (
      <>
        <HomePage
          onGoLogin={(mode = 'signin') => {
            setLoginMode(mode);
            setViewMode('login');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onEnterApp={(page = 'dashboard') => {
            if (!hasValidStoredToken()) {
              clearAccessToken();
              setLoginMode('signin');
              setViewMode('login');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              notify('Please sign in or create an account to open your workspace.', 'error');
              return;
            }
            navigateToPage(page);
            setViewMode('app');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (viewMode === 'login') {
    return (
      <>
        <LoginPage
          initialMode={loginMode}
          settings={settings}
          onBackHome={() => {
            setViewMode('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAuthenticated={(updates, name, isDemo = false) => {
            resetUserWorkspaceState();
            if (isDemo) {
              clearAccessToken();
              setRecords(INITIAL_ANALYSIS_RECORDS);
              setSessions(INITIAL_CHAT_SESSIONS);
              setActiveSessionId(INITIAL_CHAT_SESSIONS[0]?.id ?? 'chat-new');
              setSettings(INITIAL_SETTINGS);
            } else {
              setSettings({ ...EMPTY_SETTINGS, ...updates });
              void hydrateAuthenticatedUser(updates.location || '');
            }
            setActivePage('dashboard');
            setViewMode('app');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            notify(`Welcome back, ${name}!`, 'success');
          }}
          onNotify={notify}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <LanguageProvider language={settings.language}>
    <div className="min-h-screen bg-[#F4F7F5] dark:bg-[#070B0E] text-slate-900 dark:text-slate-100 transition-colors">
      <Sidebar
        activePage={activePage}
        onNavigate={(page) => {
          navigateToPage(page);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onGoHome={() => {
          setViewMode('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        <TopBar
          activePage={activePage}
          settings={settings}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onLanguageChange={handleLanguageChange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div key={activePage}>{renderPage()}</div>
        </main>
      </div>

      <AnalysisDetailDrawer
        record={inspectedRecord}
        onClose={() => setInspectedRecord(null)}
        onOpenReport={handleOpenReport}
        onAskAboutRecord={handleAskAssistant}
        onDelete={handleDeleteRecord}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
    </LanguageProvider>
  );
}
