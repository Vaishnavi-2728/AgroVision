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
  BackendWeatherPayload,
  clearAccessToken,
  deleteAnalysisFromBackend,
  fetchAnalysisHistoryFromBackend,
  fetchChatSessionsFromBackend,
  fetchUserPreferencesFromBackend,
  fetchWeatherAdvisoryFromBackend,
  getAccessToken,
  logoutInBackend,
  saveUserPreferencesToBackend,
} from './services/api';

const STORAGE_KEYS = {
  records: 'agrovision_records_v1',
  settings: 'agrovision_settings_v1',
  sessions: 'agrovision_sessions_v1',
  theme: 'agrovision_theme_v1',
  language: 'agrovision_language_v1',
};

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
  const [viewMode, setViewMode] = useState<'home' | 'login' | 'app'>('home');
  const [loginMode, setLoginMode] = useState<'signin' | 'signup'>('signin');
  const [activePage, setActivePage] = useState<PageId>('dashboard');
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

  const hydrateAuthenticatedUser = async (fallbackLocation = '') => {
    if (!getAccessToken()) return;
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
      setActiveSessionId(sessionsRes.value[0]?.id ?? 'chat-new');
    }
    if (resolvedLocation.trim()) {
      const weatherRes = await fetchWeatherAdvisoryFromBackend(resolvedLocation).catch(() => null);
      if (weatherRes) {
        setLiveWeather(weatherRes);
      }
    }
  };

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

  // Hydrate records, preferences, chat sessions & live weather only when authenticated
  useEffect(() => {
    clearLegacySharedStorage();
    if (!getAccessToken()) return;
    void hydrateAuthenticatedUser();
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

  const handleSaveRecord = (record: AnalysisRecord) => {
    setRecords((prev) => [record, ...prev]);
    setSelectedReportId(record.id);
  };

  const handleDeleteRecord = (id: string) => {
    void deleteAnalysisFromBackend(id).catch(() => {});
    setRecords((prev) => prev.filter((r) => r.id !== id));
    notify(`Removed analysis record ${id}`, 'success');
  };

  const handleOpenReport = (record: AnalysisRecord) => {
    setSelectedReportId(record.id);
    setActivePage('reports');
  };

  const handleAskAssistant = (prompt: string) => {
    setQueuedPrompt(prompt);
    setActivePage('assistant');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            records={records}
            settings={settings}
            onNavigate={setActivePage}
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
            onOpenMonitoring={() => setActivePage('monitoring')}
            onOpenDetection={() => setActivePage('detection')}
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
            onSaveSettings={setSettings}
            onLogout={() => {
              void logoutInBackend();
              resetUserWorkspaceState();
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
            if (!getAccessToken()) {
              setLoginMode('signin');
              setViewMode('login');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              notify('Please sign in or create an account to open your workspace.', 'error');
              return;
            }
            setActivePage(page);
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
          setActivePage(page);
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
