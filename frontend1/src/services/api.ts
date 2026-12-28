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

const ACCESS_TOKEN_KEY = 'agrovision_access_token';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payloadB64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = payloadB64 + '='.repeat((4 - (payloadB64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000 <= Date.now();
    }
    return false;
  } catch {
    return true;
  }
}

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string): void {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

export function clearAccessToken(): void {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getAccessToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra || {}),
  };
}

export function withAuthUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('data:')) return rawUrl;

  let normalized = rawUrl;
  const uploadsIdx = rawUrl.indexOf('/uploads/');
  if (uploadsIdx !== -1) {
    normalized = `${API_BASE_URL}${rawUrl.slice(uploadsIdx)}`;
  }

  const abs =
    normalized.startsWith('http://') || normalized.startsWith('https://')
      ? normalized
      : `${API_BASE_URL}${normalized.startsWith('/') ? '' : '/'}${normalized}`;
  const token = getAccessToken();
  if (!token || abs.includes('token=')) {
    return abs;
  }
  const sep = abs.includes('?') ? '&' : '?';
  return `${abs}${sep}token=${encodeURIComponent(token)}`;
}

export interface AuthUserPayload {
  farmer_id: string;
  full_name: string;
  phone_number: string;
  email: string;
  farm_location: string;
  farm_size: string;
  created_at?: string;
}

export interface AuthResponsePayload {
  access_token: string;
  token_type: string;
  user: AuthUserPayload;
}

export async function registerWithBackend(params: {
  full_name: string;
  email: string;
  password: string;
  phone_number?: string;
  farm_location?: string;
  farm_size?: string;
}): Promise<AuthResponsePayload> {
  const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const data: AuthResponsePayload = await response.json();
  if (data.access_token) {
    setAccessToken(data.access_token);
  }
  return data;
}

export async function loginWithBackend(params: {
  email: string;
  password: string;
}): Promise<AuthResponsePayload> {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const data: AuthResponsePayload = await response.json();
  if (data.access_token) {
    setAccessToken(data.access_token);
  }
  return data;
}

export async function fetchMeFromBackend(): Promise<AuthUserPayload> {
  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json();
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
  const status: AnalysisRecord['status'] =
    statusRaw === 'Healthy' ||
    statusRaw === 'Diseased' ||
    statusRaw === 'Low Confidence' ||
    statusRaw === 'No Matching Class'
      ? statusRaw
      : item.uncertain
        ? 'Low Confidence'
        : 'Uncertain';
  const symptomsText = String(item.symptoms || item.visible_symptoms || '').trim();
  const causesText = String(item.causes || item.possible_causes || '').trim();
  const preventiveText = String(item.preventive || item.preventive_measures || '').trim();
  const actionsText = String(item.actions || item.recommended_actions || '').trim();
  const rawRelPath = String(item.uploaded_image_path || '');
  const rawImage = rawRelPath.startsWith('/uploads/')
    ? rawRelPath
    : String(item.image || rawRelPath || '');
  const resolvedImage =
    rawImage.startsWith('/uploads/') || rawImage.includes('/uploads/')
      ? withAuthUrl(rawImage)
      : rawImage;

  const rawTop = Array.isArray(item.top_predictions) ? item.top_predictions.slice(0, 3) : [];
  const topPredictions = rawTop.map((tp: any) => ({
    label: String(tp.label || ''),
    display_name: tp.display_name || tp.label || '',
    confidence_score: Number(tp.confidence_score ?? 0),
  }));

  const confidenceWarning = String(
    item.confidence_warning ||
      (status === 'Low Confidence' || item.uncertain
        ? 'Low confidence – Please upload a clearer image for better results. Visual verification is recommended.'
        : '')
  );

  return {
    id: String(item.id || item.analysis_id),
    cropName: String(item.crop || item.crop_type || 'Rice'),
    plantPart: String(item.part || item.plant_part || 'Leaf'),
    diseaseName: String(item.disease || item.detected_disease || 'Unknown Condition'),
    scientificName: String(item.raw_label || item.model_used || 'Sarox AgriDetector'),
    status,
    confidence: Number(item.confidence ?? Math.round((item.confidence_score || 0) * 1000) / 10),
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
    uncertain: Boolean(item.uncertain),
    confidenceWarning,
    topPredictions,
  };
}

export async function analyzePlantWithBackend(params: {
  imageDataUrl?: string;
  sampleAssetPath?: string;
  cropType: string;
  plantPart: string;
  modelId?: string;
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

  const useHybrid = (params.modelId || '').toLowerCase().includes('hybrid');
  const formData = new FormData();
  formData.append('image', file);
  formData.append('crop', CROP_TO_BACKEND[params.cropType] || 'Rice');
  formData.append('plant_part', PART_TO_BACKEND[params.plantPart] || 'Leaf');

  const endpoint = useHybrid
    ? `${API_BASE_URL}/api/disease-hybrid/analyze`
    : `${API_BASE_URL}/api/disease-detection/analyze`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = await response.json();
  return mapBackendAnalysisToRecord(data);
}

export async function fetchAnalysisHistoryFromBackend(): Promise<AnalysisRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/history`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const list = await response.json();
  return Array.isArray(list) ? list.map(mapBackendAnalysisToRecord) : [];
}

export async function deleteAnalysisFromBackend(id: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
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
      headers: authHeaders(),
      body: formData,
    });
    if (!response.ok) {
      throw new Error(await parseErrorMessage(response));
    }
    return response.json();
  }

  const response = await fetch(`${API_BASE_URL}/api/assistant/chat`, {
    method: 'POST',
    headers: authHeaders({
      'Content-Type': 'application/json',
    }),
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
    headers: authHeaders(),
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
    { method: 'DELETE', headers: authHeaders() }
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
  analysisId?: string;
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
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      crop: mappedCrop,
      report_type: mappedType,
      date_range: params.dateRange,
      ...(params.analysisId ? { analysis_id: params.analysisId } : {}),
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  const data = await response.json();
  const reportId = String(data.reportId || data.report_id);
  return {
    reportId,
    downloadUrl: withAuthUrl(`${API_BASE_URL}/api/reports/${encodeURIComponent(reportId)}/download`),
  };
}

export async function fetchUserPreferencesFromBackend(): Promise<FarmerSettings> {
  const response = await fetch(`${API_BASE_URL}/api/user/preferences`, {
    headers: authHeaders(),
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
    headers: authHeaders({
      'Content-Type': 'application/json',
    }),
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
    headers: authHeaders({ 'Content-Type': 'application/json' }),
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
  await fetch(`${API_BASE_URL}/api/auth/logout`, {
    method: 'POST',
    headers: authHeaders(),
  }).catch(() => {});
  clearAccessToken();
}
