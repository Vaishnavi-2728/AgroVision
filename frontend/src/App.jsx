import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Toast from './components/Toast';
import Dashboard from './pages/Dashboard';
import DiseaseDetection from './pages/DiseaseDetection';
import AIAssistant from './pages/AIAssistant';
import WeatherAdvisory from './pages/WeatherAdvisory';
import Reports from './pages/Reports';
import AnalysisHistory from './pages/AnalysisHistory';
import Settings from './pages/Settings';

function AppLayout() {
  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/disease-detection" element={<DiseaseDetection />} />
            <Route path="/ai-assistant" element={<AIAssistant />} />
            <Route path="/weather-advisory" element={<WeatherAdvisory />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/analysis-history" element={<AnalysisHistory />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppLayout />
      </AppProvider>
    </BrowserRouter>
  );
}
