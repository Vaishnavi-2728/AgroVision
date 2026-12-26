export type PageId =
  | 'dashboard'
  | 'detection'
  | 'monitoring'
  | 'assistant'
  | 'weather'
  | 'reports'
  | 'history'
  | 'settings';

export type DiagnosisStatus = 'Healthy' | 'Diseased' | 'Uncertain';
export type SeverityLevel = 'None' | 'Low' | 'Moderate' | 'High' | 'Critical';

export type SupportedLanguage = 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';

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
