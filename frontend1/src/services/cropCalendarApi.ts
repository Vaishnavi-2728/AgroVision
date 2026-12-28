import {
  CalendarAskResponse,
  CalendarDashboardResponse,
  CalendarEvent,
  CropCalendarDetailResponse,
} from '../types';
import { API_BASE_URL, authHeaders, withAuthUrl } from './api';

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

export async function fetchCalendarDashboard(): Promise<CalendarDashboardResponse> {
  const response = await fetch(`${API_BASE_URL}/api/calendar/dashboard`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new Error(await parseError(response));
  const data: CalendarDashboardResponse = await response.json();
  return {
    ...data,
    crops: Array.isArray(data.crops)
      ? data.crops.map((c) => ({
          ...c,
          thumbnail_url: c.thumbnail_url ? withAuthUrl(c.thumbnail_url) : c.thumbnail_url,
        }))
      : [],
  };
}

export async function fetchCropCalendarDetail(cropId: string): Promise<CropCalendarDetailResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/crops/${encodeURIComponent(cropId)}`,
    { headers: authHeaders() }
  );
  if (!response.ok) throw new Error(await parseError(response));
  const data: CropCalendarDetailResponse = await response.json();
  return {
    ...data,
    crop: {
      ...data.crop,
      thumbnail_url: data.crop.thumbnail_url
        ? withAuthUrl(data.crop.thumbnail_url)
        : data.crop.thumbnail_url,
    },
  };
}

export async function generateCropCalendar(
  cropId: string,
  payload?: {
    season?: string;
    expected_duration_days?: number;
    planting_date?: string;
    variety?: string;
    field_location?: string;
    regenerate?: boolean;
  }
): Promise<CropCalendarDetailResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/crops/${encodeURIComponent(cropId)}/generate`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload || {}),
    }
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function completeCalendarEvent(
  eventId: string,
  farmerNotes?: string
): Promise<CalendarEvent> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events/${encodeURIComponent(eventId)}/complete`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ farmer_notes: farmerNotes || '' }),
    }
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function confirmCalendarEventStatus(
  eventId: string,
  action: 'completed' | 'skipped' | 'pending',
  farmerNotes?: string
): Promise<CalendarEvent> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events/${encodeURIComponent(eventId)}/confirm`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ action, farmer_notes: farmerNotes || '' }),
    }
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function rescheduleCalendarEvent(
  eventId: string,
  payload: {
    scheduled_start_date: string;
    scheduled_end_date?: string;
    farmer_notes?: string;
  }
): Promise<CalendarEvent> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events/${encodeURIComponent(eventId)}/reschedule`,
    {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function updateCalendarEvent(
  eventId: string,
  payload: Partial<{
    activity_name: string;
    description: string;
    why_important: string;
    growth_stage: string;
    instructions: string;
    precautions: string;
    farmer_notes: string;
  }>
): Promise<CalendarEvent> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    }
  );
  if (!response.ok) throw new Error(await parseError(response));
}

export async function askCropCalendarAssistant(
  cropId: string,
  payload: { question: string; event_id?: string; language: string }
): Promise<CalendarAskResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/calendar/crops/${encodeURIComponent(cropId)}/ask`,
    {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export function getCropCalendarPdfUrl(cropId: string): string {
  return withAuthUrl(
    `${API_BASE_URL}/api/calendar/crops/${encodeURIComponent(cropId)}/report`
  );
}
