import {
  AnalysisRecord,
  ChatSession,
  DailyForecast,
  FarmerSettings,
  SeverityLevel,
  SupportedLanguage,
} from '../types';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/$/, '');

export function getClientFarmerId(): string {
  const key = 'agrovision_farmer_id';
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `farmer-${crypto.randomUUID()}`
          : `farmer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'farmer-default-001';
  }
}

const CROP_TO_BACKEND: Record<string, string> = {
  'Rice (Paddy)': 'Rice',
  Rice: 'Rice',
  Tomato: 'Tomato',
  Cotton: 'Cotton',
  Chilli: 'Chili',
  Chili: 'Chili',
  'Corn (Maize)': 'Maize',
  Maize: 'Maize',
  Wheat: 'Wheat',
};

const PART_TO_BACKEND: Record<string, string> = {
  Leaf: 'Leaf',
  Stem: 'Stem',
  Fruit: 'Fruit',
  Root: 'Other',
  Panicle: 'Other',
  Other: 'Other',
};

const LANG_TO_BACKEND: Record<SupportedLanguage, 'en' | 'te' | 'hi'> = {
  English: 'en',
  Telugu: 'te',
  Hindi: 'hi',
  Tamil: 'en',
  Kannada: 'en',
};

const BACKEND_TO_LANG: Record<string, SupportedLanguage> = {
  en: 'English',
  te: 'Telugu',
  hi: 'Hindi',
};

const VOICE_TO_BACKEND: Record<FarmerSettings['voiceSpeed'], string> = {
  Slow: '0.85',
  Normal: '1',
  Fast: '1.15',
};

const BACKEND_TO_VOICE: Record<string, FarmerSettings['voiceSpeed']> = {
  '0.85': 'Slow',
  '1': 'Normal',
  '1.15': 'Fast',
};

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (typeof data?.detail?.message === 'string') return data.detail.message;
    if (typeof data?.message === 'string') return data.message;
    if (typeof data?.error === 'string') return data.error;
  } catch {
    // Ignore JSON parse errors
  }
  return `Request failed with status ${response.status}`;
}

function normalizeSeverity(raw?: string): SeverityLevel {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'none' || val === 'low' && false) return 'None';
  if (val === 'low') return 'Low';
  if (val === 'moderate') return 'Moderate';
  if (val === 'high') return 'High';
  if (val === 'critical') return 'Critical';
  return 'Low';
}

export function mapBackendAnalysisToRecord(item: any): AnalysisRecord {
  const statusRaw = String(item.status || item.disease_status || 'Uncertain');
  const status =
    statusRaw === 'Healthy' || statusRaw === 'Diseased' ? statusRaw : 'Uncertain';
  const symptomsText = String(item.symptoms || item.visible_symptoms || '').trim();
  const causesText = String(item.causes || item.possible_causes || '').trim();
  const preventiveText = String(item.preventive || item.preventive_measures || '').trim();
  const actionsText = String(item.actions || item.recommended_actions || '').trim();
  const rawImage = String(item.image || item.uploaded_image_path || '');
  const resolvedImage = rawImage.startsWith('/uploads/')
    ? `${API_BASE_URL}${rawImage}`
    : rawImage;

  return {
    id: String(item.id || item.analysis_id),
    cropName: String(item.crop || item.crop_type || 'Rice'),
    plantPart: String(item.part || item.plant_part || 'Leaf'),
    diseaseName: String(item.disease || item.detected_disease || 'Unknown Condition'),
    scientificName: String(item.raw_label || item.model_used || 'Sarox AgriDetector'),
    status,
    confidence: Number(item.confidence ?? Math.round((item.confidence_score || 0) * 100)),
    severity: status === 'Healthy' ? 'None' : normalizeSeverity(item.severity),
    date: String(item.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    time: item.created_at
      ? new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    modelUsed: String(item.model_used || 'sarang-sketch/sarox-agriDetect'),
    imageUrl: resolvedImage,
    summary: String(item.prediction_note || causesText || symptomsText),
    immediateAction: actionsText || 'Monitor the plot and consult a local agronomist if symptoms spread.',
    symptoms: symptomsText ? [symptomsText] : [],
    organicTreatments: preventiveText ? [preventiveText] : [],
    chemicalTreatments: actionsText ? [actionsText] : [],
    prevention: preventiveText ? [preventiveText] : [],
  };
}

export async function analyzePlantWithBackend(params: {
  imageDataUrl?: string;
  sampleAssetPath?: string;
  cropType: string;
  plantPart: string;
}): Promise<AnalysisRecord> {
  const sourceUrl = params.sampleAssetPath || params.imageDataUrl;
  if (!sourceUrl) {
    throw new Error('Please upload or select a plant image to analyze.');
  }

  const blobResp = await fetch(sourceUrl);
  if (!blobResp.ok) {
    throw new Error('Could not read the selected image.');
  }
  const blob = await blobResp.blob();
  const ext = blob.type === 'image/png' ? 'png' : 'jpg';
  const file = new File([blob], `plant-sample.${ext}`, {
    type: blob.type === 'image/png' ? 'image/png' : 'image/jpeg',
  });

  const formData = new FormData();
  formData.append('image', file);
  formData.append('crop', CROP_TO_BACKEND[params.cropType] || 'Rice');
  formData.append('plant_part', PART_TO_BACKEND[params.plantPart] || 'Leaf');

  const response = await fetch(`${API_BASE_URL}/api/disease-detection/analyze`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = await response.json();
  return mapBackendAnalysisToRecord(data);
}

export async function fetchAnalysisHistoryFromBackend(): Promise<AnalysisRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/history`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const list = await response.json();
  return Array.isArray(list) ? list.map(mapBackendAnalysisToRecord) : [];
}

export async function deleteAnalysisFromBackend(id: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(await parseErrorMessage(response));
  }
}

export async function sendAssistantMessageToBackend(params: {
  message: string;
  language: SupportedLanguage;
  sessionId: string;
  location: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  imageFile?: File | null;
}): Promise<{
  conversation_id: string;
  reply: string;
  grounded: boolean;
  references: string[];
}> {
  if (params.imageFile) {
    const formData = new FormData();
    formData.append('message', params.message);
    formData.append('language', LANG_TO_BACKEND[params.language] || 'en');
    formData.append('conversation_id', params.sessionId);
    formData.append('location', params.location);
    formData.append('image', params.imageFile);

    const response = await fetch(`${API_BASE_URL}/api/assistant/chat/multimodal`, {
      method: 'POST',
      headers: { 'X-Farmer-Id': getClientFarmerId() },
      body: formData,
    });
    if (!response.ok) {
      throw new Error(await parseErrorMessage(response));
    }
    return response.json();
  }

  const response = await fetch(`${API_BASE_URL}/api/assistant/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Farmer-Id': getClientFarmerId(),
    },
    body: JSON.stringify({
      message: params.message,
      language: LANG_TO_BACKEND[params.language] || 'en',
      session_id: params.sessionId,
      location: params.location || '',
      history: params.history.map((h) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: h.content,
      })),
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function fetchChatSessionsFromBackend(): Promise<ChatSession[]> {
  const response = await fetch(`${API_BASE_URL}/api/assistant/sessions`, {
    headers: { 'X-Farmer-Id': getClientFarmerId() },
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const sessions = await response.json();
  if (!Array.isArray(sessions)) return [];
  return sessions.map((s: any) => ({
    id: String(s.id || s.conversation_id),
    title: String(s.title || 'Agronomy Chat'),
    createdAt: String(s.updatedAt || ''),
    messages: Array.isArray(s.messages)
      ? s.messages.map((m: any) => ({
          id: String(m.id),
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.text || m.content || ''),
          timestamp: String(m.timestamp || ''),
        }))
      : [],
  }));
}

export async function deleteChatSessionFromBackend(id: string): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/api/assistant/sessions/${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: { 'X-Farmer-Id': getClientFarmerId() } }
  );
  if (!response.ok && response.status !== 404) {
    throw new Error(await parseErrorMessage(response));
  }
}

export interface BackendWeatherPayload {
  location: string;
  shortLocation: string;
  current: {
    temp: number;
    feelsLike: number;
    condition: string;
    humidity: number;
    windSpeed: number;
    rainProb: number;
    minTemp: number;
    maxTemp: number;
  };
  alert: { title: string; description: string };
  advisories: Record<string, { title: string; description: string }>;
  forecast: DailyForecast[];
  source: string;
  note?: string;
}

function mapWeatherCondition(cond: string): DailyForecast['condition'] {
  const c = cond.toLowerCase();
  if (c.includes('shower') || c.includes('heavy')) return 'Scattered Showers';
  if (c.includes('rain') || c.includes('drizzle')) return 'Light Rain';
  if (c.includes('clear')) return 'Clear Sky';
  if (c.includes('haze') || c.includes('mist') || c.includes('fog')) return 'Haze';
  return 'Partly Cloudy';
}

export async function fetchWeatherAdvisoryFromBackend(
  location: string
): Promise<BackendWeatherPayload> {
  const response = await fetch(
    `${API_BASE_URL}/api/weather/advisory?location=${encodeURIComponent(location)}`
  );
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const data = await response.json();

  const cur = data.current || {};
  const sprayAdv = data.advisories?.spray?.description || '';
  const irrigAdv = data.advisories?.irrigation?.description || '';

  const forecast: DailyForecast[] = (data.forecast || []).map((d: any, idx: number) => {
    const rainProb = Number(d.rain ?? 0);
    const wind = Number(cur.windSpeed ?? 10);
    const sprayRating: DailyForecast['sprayRating'] =
      rainProb >= 50 || wind > 15 ? 'Avoid' : rainProb >= 30 ? 'Caution' : 'Optimal';

    return {
      id: `live-day-${idx}`,
      day: String(d.day || ''),
      date: String(d.date || ''),
      condition: mapWeatherCondition(String(d.condition || '')),
      high: Number(d.max ?? cur.maxTemp ?? 30),
      low: Number(d.min ?? cur.minTemp ?? 21),
      feelsLike: Number(cur.feelsLike ?? d.max ?? 29),
      humidity: Number(d.hum ?? cur.humidity ?? 70),
      windKmh: wind,
      rainProb,
      uvIndex: 6,
      sprayWindow:
        sprayRating === 'Optimal'
          ? '06:00 AM – 09:00 AM'
          : sprayRating === 'Caution'
            ? '06:30 AM – 08:30 AM'
            : 'Hold Spraying',
      sprayRating,
      irrigationNote: irrigAdv || 'Follow soil moisture schedule.',
      hourlyTemps: [
        { hour: '06:00', temp: Number(d.min ?? 21), humidity: Math.min(95, Number(d.hum ?? 75) + 8) },
        { hour: '10:00', temp: Math.round((Number(d.min ?? 21) + Number(d.max ?? 30)) / 2), humidity: Number(d.hum ?? 75) },
        { hour: '14:00', temp: Number(d.max ?? 30), humidity: Math.max(35, Number(d.hum ?? 75) - 12) },
        { hour: '18:00', temp: Math.round((Number(d.min ?? 21) + Number(d.max ?? 30)) / 2) + 1, humidity: Number(d.hum ?? 75) },
        { hour: '22:00', temp: Number(d.min ?? 21) + 2, humidity: Math.min(95, Number(d.hum ?? 75) + 6) },
      ],
    };
  });

  if (sprayAdv && forecast[0]) {
    forecast[0].irrigationNote = irrigAdv;
  }

  return {
    location: data.location || location,
    shortLocation: data.shortLocation || location,
    current: cur,
    alert: data.alert || { title: 'Weather Advisory', description: '' },
    advisories: data.advisories || {},
    forecast,
    source: data.source || 'OpenWeatherMap Live API',
    note: data.note || '',
  };
}

export async function generateBackendReportPdf(params: {
  crop: string;
  reportType: string;
  dateRange: string;
}): Promise<{ reportId: string; downloadUrl: string }> {
  const mappedCrop =
    params.crop === 'All Crops' ? 'All' : CROP_TO_BACKEND[params.crop] || params.crop;
  const mappedType = params.reportType.includes('Protocol')
    ? 'Crop Analysis Report'
    : params.reportType.includes('Audit')
      ? 'Complete Agricultural Report'
      : 'Plant Disease Detection Report';

  const response = await fetch(`${API_BASE_URL}/api/reports/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      crop: mappedCrop,
      report_type: mappedType,
      date_range: params.dateRange,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const data = await response.json();
  const reportId = String(data.reportId || data.report_id);
  return {
    reportId,
    downloadUrl: `${API_BASE_URL}/api/reports/${encodeURIComponent(reportId)}/download`,
  };
}

export async function fetchUserPreferencesFromBackend(): Promise<FarmerSettings> {
  const response = await fetch(`${API_BASE_URL}/api/user/preferences`, {
    headers: { 'X-Farmer-Id': getClientFarmerId() },
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const data = await response.json();
  return {
    fullName: data.name || 'Farmer',
    phone: data.phone || '',
    email: data.email || '',
    location: data.location || '',
    farmSize: data.farmSize || '4.5 Acres',
    language: BACKEND_TO_LANG[data.language] || 'English',
    voiceSpeed: BACKEND_TO_VOICE[data.voiceRate] || 'Normal',
    weatherAlerts: data.notifications?.weatherAlerts ?? true,
    outbreakAlerts: data.notifications?.diseaseAlerts ?? true,
    weeklyReports: data.notifications?.weeklyReports ?? false,
  };
}

export async function saveUserPreferencesToBackend(
  settings: FarmerSettings
): Promise<FarmerSettings> {
  const response = await fetch(`${API_BASE_URL}/api/user/preferences`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Farmer-Id': getClientFarmerId(),
    },
    body: JSON.stringify({
      name: settings.fullName,
      phone: settings.phone,
      email: settings.email || 'farmer@agrovision.in',
      location: settings.location,
      farmSize: settings.farmSize,
      language: LANG_TO_BACKEND[settings.language] || 'en',
      voiceRate: VOICE_TO_BACKEND[settings.voiceSpeed] || '1',
      notifications: {
        weatherAlerts: settings.weatherAlerts,
        diseaseAlerts: settings.outbreakAlerts,
        weeklyReports: settings.weeklyReports,
      },
    }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return settings;
}

export async function changePasswordInBackend(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/user/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
}

export async function logoutInBackend(): Promise<void> {
  await fetch(`${API_BASE_URL}/api/auth/logout`, { method: 'POST' }).catch(() => {});
}
