import axios from 'axios';
import {
  DEFAULT_ANALYSIS_HISTORY,
  MOCK_DISEASE_KNOWLEDGE,
  MOCK_WEATHER_DATA,
  buildMockAssistantReply,
} from '../data/mockData';
import { getShortLocation, getTodayIsoDate } from '../utils/formatters';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

/**
 * Centralized Axios client configured for the separately developed
 * FastAPI + MongoDB + FAISS + Hugging Face + Groq Cloud backend.
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    Accept: 'application/json',
  },
});

function getClientFarmerId() {
  const key = 'agrovision_farmer_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? `farmer-${crypto.randomUUID()}`
      : `farmer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('agrovision_auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    config.headers['X-Farmer-Id'] = getClientFarmerId();
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = {
      status: error.response?.status || null,
      message:
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.message ||
        'Network error while connecting to backend.',
      isUnavailable:
        !error.response ||
        error.code === 'ERR_NETWORK' ||
        error.code === 'ECONNABORTED' ||
        error.response.status === 404 ||
        error.response.status === 501,
    };
    return Promise.reject(normalized);
  }
);

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================
// 1. PLANT DISEASE ANALYSIS API
// Expected FastAPI endpoint: POST /api/disease-detection/analyze
// Accepts multipart/form-data: image, crop, plant_part
// ============================================================
export async function analyzePlantDisease({ imageFile, imageDataUrl, crop, part }) {
  try {
    const formData = new FormData();
    if (imageFile) {
      formData.append('image', imageFile);
    }
    formData.append('crop', crop);
    formData.append('plant_part', part);

    const response = await apiClient.post('/api/disease-detection/analyze', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 20000,
    });

    return {
      data: {
        ...response.data,
        image: response.data.image || imageDataUrl,
        isMock: false,
      },
      isMock: false,
    };
  } catch (err) {
    if (!err.isUnavailable) {
      throw err;
    }

    // Clearly labeled demo fallback while FastAPI backend is not connected
    await delay(1000);
    const info = MOCK_DISEASE_KNOWLEDGE[crop] || MOCK_DISEASE_KNOWLEDGE.Rice;
    return {
      data: {
        id: `AV-${Math.floor(200 + Math.random() * 799)}`,
        crop,
        part,
        disease: info.disease,
        status: info.status,
        severity: info.severity,
        confidence: info.confidence,
        date: getTodayIsoDate(),
        image: imageDataUrl,
        symptoms: info.symptoms,
        causes: info.causes,
        preventive: info.preventive,
        actions: info.actions,
        isMock: true,
      },
      isMock: true,
      notice:
        'Backend API not connected. Displaying clearly marked sample analysis for testing.',
    };
  }
}

// ============================================================
// 2. AI AGRICULTURAL ASSISTANT API
// Expected FastAPI endpoints:
//   POST   /api/assistant/chat
//   GET    /api/assistant/sessions
//   DELETE /api/assistant/sessions/:sessionId
// ============================================================
export async function sendAssistantMessage({
  message,
  language = 'en',
  sessionId,
  location = '',
  history = [],
}) {
  try {
    const response = await apiClient.post('/api/assistant/chat', {
      message,
      language,
      session_id: sessionId,
      location,
      history: history.map((m) => ({ role: m.role, content: m.text })),
    });

    return {
      data: {
        reply: response.data.reply || response.data.message,
        references: response.data.references || [],
        isMock: false,
      },
      isMock: false,
    };
  } catch (err) {
    if (!err.isUnavailable) {
      throw err;
    }

    await delay(550);
    return {
      data: {
        reply: buildMockAssistantReply(message, language, location),
        references: [],
        isMock: true,
      },
      isMock: true,
      notice: 'AI backend not connected. Response generated from local demo guide.',
    };
  }
}

export async function getChatSessions() {
  try {
    const response = await apiClient.get('/api/assistant/sessions');
    return { data: response.data, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { data: null, isMock: true };
  }
}

export async function deleteChatSession(sessionId) {
  try {
    await apiClient.delete(`/api/assistant/sessions/${sessionId}`);
    return { success: true, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { success: true, isMock: true };
  }
}

// ============================================================
// 3. WEATHER ADVISORY API
// Expected FastAPI endpoint: GET /api/weather/advisory?location=...
// ============================================================
export async function getWeatherAdvisory(location = 'Kanuru, Andhra Pradesh') {
  try {
    const response = await apiClient.get('/api/weather/advisory', {
      params: { location },
    });
    return {
      data: {
        ...response.data,
        isMock: false,
      },
      isMock: false,
    };
  } catch (err) {
    if (!err.isUnavailable) {
      throw err;
    }

    return {
      data: {
        ...MOCK_WEATHER_DATA,
        location: location || MOCK_WEATHER_DATA.location,
        shortLocation: getShortLocation(location || MOCK_WEATHER_DATA.shortLocation),
        isMock: true,
      },
      isMock: true,
      notice:
        'Weather API not connected. Displaying sample forecast data for frontend preview.',
    };
  }
}

// ============================================================
// 4. REPORTS API
// Expected FastAPI endpoints:
//   POST /api/reports/generate
//   GET  /api/reports
// ============================================================
export async function generateReport({ crop, reportType, dateRange, records = [], farmer }) {
  try {
    const response = await apiClient.post('/api/reports/generate', {
      crop,
      report_type: reportType,
      date_range: dateRange,
    });
    return { data: { ...response.data, isMock: false }, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) {
      throw err;
    }

    const total = records.length;
    const healthy = records.filter((r) => r.status === 'Healthy').length;
    const diseased = records.filter((r) => r.status === 'Diseased').length;
    const primary = records[0] || null;

    return {
      data: {
        reportId: `AV-${new Date().getFullYear()}-${String(100 + total).padStart(3, '0')}`,
        reportType,
        crop,
        dateRange,
        generatedAt: getTodayIsoDate(),
        farmerName: farmer?.name || 'Farmer',
        location: farmer?.location || 'Kanuru, Andhra Pradesh',
        farmSize: farmer?.farmSize || '',
        summary: { total, healthy, diseased },
        primaryRecord: primary,
        records,
        references: [
          'ICAR – National Rice Research Institute Disease Management Guidelines',
          'Acharya N.G. Ranga Agricultural University (ANGRAU) Crop Advisory Portal',
        ],
        isMock: true,
      },
      isMock: true,
    };
  }
}

export async function getReports() {
  try {
    const response = await apiClient.get('/api/reports');
    return { data: response.data, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { data: [], isMock: true };
  }
}

// ============================================================
// 5. ANALYSIS HISTORY API
// Expected FastAPI endpoints:
//   GET    /api/history
//   POST   /api/history
//   DELETE /api/history/:id
// ============================================================
export async function getAnalysisHistory(filters = {}) {
  try {
    const response = await apiClient.get('/api/history', { params: filters });
    return { data: response.data, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { data: null, fallback: DEFAULT_ANALYSIS_HISTORY, isMock: true };
  }
}

export async function saveAnalysisRecord(record) {
  try {
    const response = await apiClient.post('/api/history', record);
    return { data: { ...response.data, isMock: false }, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { data: record, isMock: true };
  }
}

export async function deleteAnalysisRecord(id) {
  try {
    await apiClient.delete(`/api/history/${id}`);
    return { success: true, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { success: true, isMock: true };
  }
}

// ============================================================
// 6. USER PREFERENCES & AUTH API
// Expected FastAPI endpoints:
//   GET  /api/user/preferences
//   PUT  /api/user/preferences
//   POST /api/user/change-password
//   POST /api/auth/logout
// ============================================================
export async function getUserPreferences() {
  try {
    const response = await apiClient.get('/api/user/preferences');
    return { data: response.data, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { data: null, isMock: true };
  }
}

export async function updateUserPreferences(preferences) {
  try {
    const response = await apiClient.put('/api/user/preferences', preferences);
    return { data: response.data, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { data: preferences, isMock: true };
  }
}

export async function changePassword({ currentPassword, newPassword }) {
  try {
    const response = await apiClient.post('/api/user/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
    return { data: response.data, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return {
      data: { message: 'Password change queued locally (backend not connected).' },
      isMock: true,
    };
  }
}

export async function logoutUser() {
  try {
    await apiClient.post('/api/auth/logout');
    return { success: true, isMock: false };
  } catch (err) {
    if (!err.isUnavailable) throw err;
    return { success: true, isMock: true };
  }
}

export async function analyzePlantDiseaseHybrid({ imageFile, imageDataUrl }) {
  const formData = new FormData();
  formData.append('image', imageFile);

  const response = await apiClient.post(
    '/api/disease-hybrid/analyze',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    }
  );

  return {
    data: {
      id: response.data.analysis_id,
      crop: response.data.crop,
      part: response.data.part,
      disease: response.data.disease,
      status: response.data.status,
      severity: response.data.severity,
      confidence: response.data.confidence,
      image: imageDataUrl || response.data.image,
      symptoms: 'Not identified by the Hybrid classification model.',
      causes: 'Not identified by the Hybrid classification model.',
      preventive: 'Please verify the prediction before taking action.',
      actions: 'Consult an agricultural expert if symptoms persist.',
      model_used: response.data.model_used,
      uncertain: response.data.uncertain,
      prediction_note: response.data.prediction_note,
      top_predictions: response.data.top_predictions,
      isMock: false,
    },
    isMock: false,
  };
}
