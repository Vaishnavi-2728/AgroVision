import {
  CompareRecordsResponse,
  CropDashboardResponse,
  CropTrendsResponse,
  MonitoredCrop,
  MonitoringRecord,
} from '../types';
import { API_BASE_URL } from './api';

export interface CropCreatePayload {
  crop_name: string;
  crop_type: string;
  variety?: string;
  planting_date: string;
  field_name: string;
  field_location: string;
  area_cultivated?: string;
  notes?: string;
}

const CROP_TYPE_MAP: Record<string, string> = {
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

const PART_MAP: Record<string, string> = {
  Leaf: 'Leaf',
  Stem: 'Stem',
  Fruit: 'Fruit',
  Root: 'Other',
  Panicle: 'Other',
  Other: 'Other',
};

async function parseError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (typeof data?.detail?.message === 'string') return data.detail.message;
    if (typeof data?.message === 'string') return data.message;
    if (typeof data?.error === 'string') return data.error;
  } catch {
    // Ignore parse error
  }
  return `Request failed with status ${response.status}`;
}

export async function fetchCropMonitoringDashboard(): Promise<CropDashboardResponse> {
  const response = await fetch(`${API_BASE_URL}/api/crops/dashboard`);
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function registerCrop(payload: CropCreatePayload): Promise<MonitoredCrop> {
  const response = await fetch(`${API_BASE_URL}/api/crops`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      crop_type: CROP_TYPE_MAP[payload.crop_type] || payload.crop_type,
    }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function updateRegisteredCrop(
  cropId: string,
  payload: Partial<CropCreatePayload>
): Promise<MonitoredCrop> {
  const response = await fetch(`${API_BASE_URL}/api/crops/${encodeURIComponent(cropId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      ...(payload.crop_type
        ? { crop_type: CROP_TYPE_MAP[payload.crop_type] || payload.crop_type }
        : {}),
    }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function deleteRegisteredCrop(cropId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/crops/${encodeURIComponent(cropId)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}

export async function fetchCropDetail(cropId: string): Promise<{
  crop: MonitoredCrop;
  latest_record: MonitoringRecord | null;
}> {
  const response = await fetch(`${API_BASE_URL}/api/crops/${encodeURIComponent(cropId)}`);
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function addCropMonitoringRecord(params: {
  cropId: string;
  imageFile: File;
  plantPart: string;
  capturedAt?: string;
}): Promise<MonitoringRecord> {
  const formData = new FormData();
  formData.append('image', params.imageFile);
  formData.append('plant_part', PART_MAP[params.plantPart] || 'Leaf');
  if (params.capturedAt) {
    formData.append('captured_at', params.capturedAt);
  }

  const response = await fetch(
    `${API_BASE_URL}/api/crops/${encodeURIComponent(params.cropId)}/monitor`,
    {
      method: 'POST',
      body: formData,
    }
  );
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function fetchCropHistory(cropId: string): Promise<MonitoringRecord[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/crops/${encodeURIComponent(cropId)}/history`
  );
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function fetchCropTrends(cropId: string): Promise<CropTrendsResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/crops/${encodeURIComponent(cropId)}/trends`
  );
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function compareCropMonitoringRecords(
  cropId: string,
  recordA?: string,
  recordB?: string
): Promise<CompareRecordsResponse> {
  const qs = new URLSearchParams();
  if (recordA) qs.set('record_a', recordA);
  if (recordB) qs.set('record_b', recordB);
  const queryStr = qs.toString() ? `?${qs.toString()}` : '';
  const response = await fetch(
    `${API_BASE_URL}/api/crops/${encodeURIComponent(cropId)}/compare${queryStr}`
  );
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export function getCropReportDownloadUrl(cropId: string): string {
  return `${API_BASE_URL}/api/crops/${encodeURIComponent(cropId)}/report`;
}
