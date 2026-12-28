export type PageId =
  | 'dashboard'
  | 'detection'
  | 'monitoring'
  | 'calendar'
  | 'assistant'
  | 'weather'
  | 'reports'
  | 'history'
  | 'settings';

export type DiagnosisStatus = 'Healthy' | 'Diseased' | 'Low Confidence' | 'No Matching Class' | 'Uncertain';
export type SeverityLevel = 'None' | 'Low' | 'Moderate' | 'High' | 'Critical';

export type SupportedLanguage = 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';

export interface TopPredictionItem {
  label: string;
  display_name?: string | null;
  confidence_score: number;
}

export interface AnalysisRecord {
  id: string;
  cropName: string;
  plantPart: string;
  diseaseName: string;
  scientificName: string;
  status: DiagnosisStatus;
  confidence: number;
  severity: SeverityLevel;
  date: string;
  time: string;
  modelUsed: string;
  imageUrl: string;
  summary: string;
  immediateAction: string;
  symptoms: string[];
  organicTreatments: string[];
  chemicalTreatments: string[];
  prevention: string[];
  uncertain?: boolean;
  confidenceWarning?: string;
  topPredictions?: TopPredictionItem[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  messages: ChatMessage[];
}

export interface DailyForecast {
  id: string;
  day: string;
  date: string;
  condition: 'Haze' | 'Clear Sky' | 'Partly Cloudy' | 'Light Rain' | 'Scattered Showers';
  high: number;
  low: number;
  feelsLike: number;
  humidity: number;
  windKmh: number;
  rainProb: number;
  uvIndex: number;
  sprayWindow: string;
  sprayRating: 'Optimal' | 'Caution' | 'Avoid';
  irrigationNote: string;
  hourlyTemps: { hour: string; temp: number; humidity: number }[];
}

export interface FarmerSettings {
  fullName: string;
  phone: string;
  email: string;
  location: string;
  farmSize: string;
  language: SupportedLanguage;
  voiceSpeed: 'Slow' | 'Normal' | 'Fast';
  weatherAlerts: boolean;
  outbreakAlerts: boolean;
  weeklyReports: boolean;
}

export type CropMonitoringStatus =
  | 'Not Monitored'
  | 'Healthy'
  | 'Improving'
  | 'Stable'
  | 'Worsening'
  | 'Needs Attention';

export interface MonitoredCrop {
  crop_id: string;
  farmer_id: string;
  crop_name: string;
  crop_type: string;
  variety: string;
  planting_date: string;
  field_name: string;
  field_location: string;
  area_cultivated: string;
  notes: string;
  thumbnail_url: string;
  latest_disease: string | null;
  latest_status: string | null;
  latest_severity: string | null;
  latest_confidence: number | null;
  last_monitored_at: string | null;
  monitoring_status: CropMonitoringStatus;
  record_count: number;
  created_at: string;
  updated_at: string;
}

export interface MonitoringRecord {
  record_id: string;
  crop_id: string;
  user_id: string;
  image_url: string;
  uploaded_image_path: string;
  captured_at: string;
  analyzed_at: string;
  crop_name: string;
  crop_type: string;
  plant_part: string;
  detected_disease: string;
  disease_status: string;
  confidence: number;
  confidence_score: number;
  severity: string;
  symptoms: string;
  possible_causes: string;
  preventive_measures: string;
  recommendations: string;
  model_used?: string | null;
  raw_label?: string | null;
  uncertain: boolean;
  prediction_note: string;
  change_from_previous: string;
}

export interface CropDashboardStats {
  total_crops: number;
  crops_requiring_attention: number;
  healthy_crops: number;
  total_monitoring_records: number;
  crops_improving: number;
  crops_deteriorating: number;
}

export interface CropDashboardResponse {
  stats: CropDashboardStats;
  crops: MonitoredCrop[];
}

export interface CropTrendPoint {
  record_id: string;
  analyzed_at: string;
  date_label: string;
  detected_disease: string;
  disease_status: string;
  severity: string;
  severity_rank: number | null;
  confidence: number;
  image_url: string;
}

export interface CropTrendsResponse {
  crop_id: string;
  crop_name: string;
  crop_type: string;
  overall_status: string;
  methodology: string;
  previous_diagnosis: string | null;
  current_diagnosis: string | null;
  previous_severity: string | null;
  current_severity: string | null;
  progression_summary: string;
  disease_changed: boolean;
  points: CropTrendPoint[];
}

export interface CompareRecordsResponse {
  crop_id: string;
  crop_name: string;
  previous_record: MonitoringRecord;
  latest_record: MonitoringRecord;
  severity_comparison: string;
  diagnosis_comparison: string;
  explanation: string;
}

export type CalendarEventStatus =
  | 'upcoming'
  | 'due_today'
  | 'overdue'
  | 'completed'
  | 'skipped'
  | 'needs_confirmation';

export interface CalendarEvent {
  event_id: string;
  crop_id: string;
  user_id: string;
  crop_name: string;
  crop_type: string;
  variety: string;
  season: string;
  field_location: string;
  activity_name: string;
  description: string;
  why_important: string;
  growth_stage: string;
  stage_order: number;
  scheduled_start_date: string;
  scheduled_end_date: string;
  status: CalendarEventStatus;
  instructions: string;
  precautions: string;
  source: string;
  is_estimated: boolean;
  is_ai_suggested: boolean;
  completed_at?: string | null;
  farmer_notes: string;
  created_at: string;
  updated_at: string;
}

export interface CropCalendarCard {
  crop_id: string;
  crop_name: string;
  crop_type: string;
  variety: string;
  planting_date: string;
  field_name: string;
  field_location: string;
  thumbnail_url?: string | null;
  season: string;
  current_growth_stage: string;
  progress_pct: number;
  completed_events: number;
  total_events: number;
  due_today_count: number;
  overdue_count: number;
  upcoming_count: number;
  skipped_count?: number;
  needs_confirmation_count?: number;
  has_calendar: boolean;
  calendar_status: string;
  next_activity?: CalendarEvent | null;
}

export interface CalendarReminderItem {
  event_id: string;
  crop_id: string;
  crop_name: string;
  activity_name: string;
  growth_stage: string;
  scheduled_start_date: string;
  scheduled_end_date: string;
  status: CalendarEventStatus;
  urgency: string;
  priority: 'High' | 'Medium' | 'Normal';
}

export interface CalendarDashboardResponse {
  total_active_calendars: number;
  due_today_count: number;
  upcoming_count: number;
  overdue_count: number;
  completed_count: number;
  crops: CropCalendarCard[];
  reminders: CalendarReminderItem[];
}

export interface CalendarWeatherAdvisoryItem {
  severity: 'info' | 'warning' | 'alert';
  title: string;
  message: string;
  forecast_date: string;
  weather_summary: string;
  related_activity?: string | null;
  suggested_dates?: string[];
}

export interface CropCalendarDetailResponse {
  crop: CropCalendarCard;
  events: CalendarEvent[];
  weather_available: boolean;
  weather_note: string;
  weather_location: string;
  weather_advisories: CalendarWeatherAdvisoryItem[];
  weather_snapshot?: Record<string, any> | null;
}

export interface CalendarAskResponse {
  answer: string;
  crop_id: string;
  crop_name: string;
  current_growth_stage: string;
  is_ai_generated: boolean;
  disclaimer: string;
  references: string[];
}
