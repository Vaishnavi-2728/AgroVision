import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  FileDown,
  ListTodo,
  MapPin,
  Microscope,
  Pencil,
  RefreshCw,
  Sparkles,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarDashboardResponse,
  CalendarEvent,
  CalendarEventStatus,
  CropCalendarDetailResponse,
  FarmerSettings,
} from '../types';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { CropImage } from '../components/CropImage';
import {
  completeCalendarEvent,
  confirmCalendarEventStatus,
  deleteCalendarEvent,
  fetchCalendarDashboard,
  fetchCropCalendarDetail,
  generateCropCalendar,
  getCropCalendarPdfUrl,
  rescheduleCalendarEvent,
  updateCalendarEvent,
} from '../services/cropCalendarApi';

interface CropCalendarPageProps {
  settings: FarmerSettings;
  onOpenMonitoring: () => void;
  onOpenDetection: () => void;
  onNotify: (msg: string, tone: 'success' | 'error') => void;
}

const STATUS_BADGE: Record<CalendarEventStatus, { label: string; cls: string; dot: string }> = {
  completed: {
    label: 'Completed',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/25',
    dot: 'bg-emerald-500',
  },
  due_today: {
    label: 'Due Today',
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/25',
    dot: 'bg-amber-500',
  },
  overdue: {
    label: 'Overdue',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/12 dark:text-rose-300 dark:border-rose-500/25',
    dot: 'bg-rose-500',
  },
  upcoming: {
    label: 'Upcoming',
    cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/12 dark:text-sky-300 dark:border-sky-500/25',
    dot: 'bg-sky-500',
  },
  needs_confirmation: {
    label: 'Confirm Past Stage',
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/25',
    dot: 'bg-amber-400',
  },
  skipped: {
    label: 'Skipped',
    cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/[0.08] dark:text-slate-300 dark:border-white/[0.12]',
    dot: 'bg-slate-400',
  },
};

function todayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function CropCalendarPage({
  onOpenMonitoring,
  onOpenDetection,
  onNotify,
}: CropCalendarPageProps) {
  const [loadingDash, setLoadingDash] = useState(true);
  const [dashError, setDashError] = useState('');
  const [dashboard, setDashboard] = useState<CalendarDashboardResponse | null>(null);

  const [selectedCropId, setSelectedCropId] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detail, setDetail] = useState<CropCalendarDetailResponse | null>(null);

  const [calendarView, setCalendarView] = useState<'monthly' | 'timeline' | 'tasks'>('monthly');
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Task list filters
  const [taskFilter, setTaskFilter] = useState<'all' | CalendarEventStatus>('all');
  const [taskSort, setTaskSort] = useState<'date' | 'stage'>('date');

  // Activity modal state
  const [activeEvent, setActiveEvent] = useState<CalendarEvent | null>(null);
  const [completeNotes, setCompleteNotes] = useState('');
  const [rescheduleStart, setRescheduleStart] = useState('');
  const [rescheduleEnd, setRescheduleEnd] = useState('');
  const [editingMode, setEditingMode] = useState(false);
  const [editForm, setEditForm] = useState({
    activity_name: '',
    description: '',
    instructions: '',
    precautions: '',
    farmer_notes: '',
  });
  const [busyAction, setBusyAction] = useState(false);

  // Generate / Regenerate modal
  const [genModalCropId, setGenModalCropId] = useState<string | null>(null);
  const [genSeason, setGenSeason] = useState('');
  const [genDuration, setGenDuration] = useState('');
  const [genRegenerate, setGenRegenerate] = useState(false);
  const [generating, setGenerating] = useState(false);

  const loadDashboard = async () => {
    setLoadingDash(true);
    setDashError('');
    try {
      const data = await fetchCalendarDashboard();
      setDashboard(data);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to load Crop Calendar dashboard.');
    } finally {
      setLoadingDash(false);
    }
  };

  const loadCropCalendar = async (cropId: string, openEventId?: string) => {
    setSelectedCropId(cropId);
    setLoadingDetail(true);
    try {
      const data = await fetchCropCalendarDetail(cropId);
      setDetail(data);
      if (data.events.length > 0) {
        const due = data.events.find((e) => e.status === 'due_today' || e.status === 'upcoming');
        const refDate = new Date((due?.scheduled_start_date || data.events[0].scheduled_start_date) + 'T00:00:00');
        if (!Number.isNaN(refDate.getTime())) {
          setMonthCursor(new Date(refDate.getFullYear(), refDate.getMonth(), 1));
        }
        if (openEventId) {
          const target = data.events.find((e) => e.event_id === openEventId);
          if (target) {
            openEventModal(target);
          }
        }
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load crop calendar.', 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const openEventModal = (ev: CalendarEvent) => {
    setActiveEvent(ev);
    setCompleteNotes(ev.farmer_notes || '');
    setRescheduleStart(ev.scheduled_start_date);
    setRescheduleEnd(ev.scheduled_end_date);
    setEditingMode(false);
    setEditForm({
      activity_name: ev.activity_name,
      description: ev.description,
      instructions: ev.instructions,
      precautions: ev.precautions,
      farmer_notes: ev.farmer_notes || '',
    });
  };

  const refreshActiveViews = async () => {
    await loadDashboard();
    if (selectedCropId) {
      const updated = await fetchCropCalendarDetail(selectedCropId);
      setDetail(updated);
    }
  };

  const handleGenerateCalendar = async (
    cropId: string,
    regenerate: boolean,
    season?: string,
    durationStr?: string
  ) => {
    setGenerating(true);
    try {
      const durationNum = durationStr && Number(durationStr) >= 30 ? Number(durationStr) : undefined;
      const res = await generateCropCalendar(cropId, {
        regenerate,
        ...(season?.trim() ? { season: season.trim() } : {}),
        ...(durationNum ? { expected_duration_days: durationNum } : {}),
      });
      setDetail(res);
      setSelectedCropId(cropId);
      setGenModalCropId(null);
      await loadDashboard();
      onNotify(
        regenerate ? 'Crop calendar regenerated.' : 'Crop calendar generated.',
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to generate calendar.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkCompleted = async (ev: CalendarEvent, notes?: string) => {
    setBusyAction(true);
    try {
      const updated = await completeCalendarEvent(ev.event_id, notes);
      if (activeEvent?.event_id === ev.event_id) {
        setActiveEvent(updated);
      }
      await refreshActiveViews();
      onNotify(`Marked "${ev.activity_name}" as completed.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not complete activity.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmPastStatus = async (
    ev: CalendarEvent,
    action: 'completed' | 'skipped' | 'pending',
    notes?: string
  ) => {
    setBusyAction(true);
    try {
      const updated = await confirmCalendarEventStatus(ev.event_id, action, notes);
      setActiveEvent((curr) => (curr?.event_id === ev.event_id ? updated : curr));
      const label =
        action === 'completed'
          ? 'completed'
          : action === 'skipped'
            ? 'skipped'
            : 'still pending';
      onNotify(`Marked "${ev.activity_name}" as ${label}.`, 'success');
      await refreshActiveViews();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update activity status.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEvent) return;
    setBusyAction(true);
    try {
      const updated = await rescheduleCalendarEvent(activeEvent.event_id, {
        scheduled_start_date: rescheduleStart,
        scheduled_end_date: rescheduleEnd || rescheduleStart,
        farmer_notes: completeNotes,
      });
      setActiveEvent(updated);
      await refreshActiveViews();
      onNotify(`Rescheduled "${updated.activity_name}".`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not reschedule activity.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEvent) return;
    setBusyAction(true);
    try {
      const updated = await updateCalendarEvent(activeEvent.event_id, editForm);
      setActiveEvent(updated);
      setEditingMode(false);
      await refreshActiveViews();
      onNotify('Activity details updated.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update activity.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteEvent = async (ev: CalendarEvent) => {
    if (!window.confirm(`Delete "${ev.activity_name}" from this crop calendar?`)) return;
    setBusyAction(true);
    try {
      await deleteCalendarEvent(ev.event_id);
      setActiveEvent(null);
      await refreshActiveViews();
      onNotify('Activity removed.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete activity.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!selectedCropId) return;
    const link = document.createElement('a');
    link.href = getCropCalendarPdfUrl(selectedCropId);
    link.target = '_blank';
    link.download = `crop-calendar-${selectedCropId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify('Generating Crop Calendar PDF report...', 'success');
  };

  // Monthly grid computation
  const monthGridDays = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateStr: `pad-start-${i}`, dayNum: 0, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, dayNum: d, inMonth: true });
    }
    return cells;
  }, [monthCursor]);

  const filteredTasks = useMemo(() => {
    const events = detail?.events || [];
    const list = taskFilter === 'all' ? [...events] : events.filter((e) => e.status === taskFilter);
    if (taskSort === 'stage') {
      list.sort((a, b) => a.stage_order - b.stage_order || a.scheduled_start_date.localeCompare(b.scheduled_start_date));
    } else {
      list.sort((a, b) => a.scheduled_start_date.localeCompare(b.scheduled_start_date));
    }
    return list;
  }, [detail?.events, taskFilter, taskSort]);

  const todayIso = todayIsoLocal();
  const inputClass =
    'w-full bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30';

  // ---------------- CROP CALENDAR DETAIL VIEW ----------------
  if (selectedCropId) {
    const cropsList = dashboard?.crops || [];
    return (
      <div className="space-y-6 animate-page-enter">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedCropId(null);
                setDetail(null);
              }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              All Crop Calendars
            </button>

            {cropsList.length > 0 && (
              <select
                value={selectedCropId}
                onChange={(e) => void loadCropCalendar(e.target.value)}
                aria-label="Select crop calendar"
                className="bg-white dark:bg-[#0D1318] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                {cropsList.map((c) => (
                  <option key={c.crop_id} value={c.crop_id}>
                    {c.crop_name} ({c.crop_type})
                  </option>
                ))}
              </select>
            )}
          </div>

          {detail && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenMonitoring}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-600" />
                Crop Monitoring
              </button>
              <button
                type="button"
                onClick={() => {
                  setGenModalCropId(detail.crop.crop_id);
                  setGenSeason(detail.crop.season || '');
                  setGenDuration('');
                  setGenRegenerate(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/25 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate Schedule
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white/[0.1] text-white text-xs font-semibold"
              >
                <FileDown className="w-3.5 h-3.5" />
                Download PDF
              </button>
            </div>
          )}
        </div>

        {loadingDetail || !detail ? (
          <div className="surface-card rounded-2xl p-12 text-center text-sm text-slate-500">
            Loading crop calendar...
          </div>
        ) : (
          <>
            {/* Crop Overview Header + Weather Advisory Banner */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/[0.08] shrink-0">
                    <CropImage
                      src={detail.crop.thumbnail_url || ''}
                      alt={detail.crop.crop_name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white truncate">
                      {detail.crop.crop_name}
                    </h2>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {detail.crop.crop_type}
                      {detail.crop.variety ? ` · ${detail.crop.variety}` : ''} · {detail.crop.season}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-emerald-600" />
                      {detail.crop.field_location} · Planted {detail.crop.planting_date}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                  <div>
                    <div className="text-slate-500">Current Growth Stage</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {detail.crop.current_growth_stage}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Calendar Progress</div>
                    <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {detail.crop.completed_events}/{detail.crop.total_events} ({detail.crop.progress_pct}%)
                    </div>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${detail.crop.progress_pct}%` }}
                  />
                </div>
              </div>

              {/* Weather-Based Advisories */}
              <div className="lg:col-span-7 surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CloudRain className="w-4 h-4 text-sky-600" />
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Weather-Based Field Advisories ({detail.weather_location || 'Farm'})
                    </h3>
                  </div>
                  {detail.weather_snapshot && (
                    <span className="text-xs font-mono-num text-slate-500">
                      {detail.weather_snapshot.temperature_c}°C · {detail.weather_snapshot.condition} · RH{' '}
                      {detail.weather_snapshot.humidity}%
                    </span>
                  )}
                </div>

                {!detail.weather_available ? (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] text-xs text-slate-600 dark:text-slate-400">
                    {detail.weather_note || 'Live weather advisories unavailable.'}
                  </div>
                ) : detail.weather_advisories.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-300">
                    Forecast conditions are favorable for scheduled field activities. Continue routine checks.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {detail.weather_advisories.map((adv, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border text-xs ${
                          adv.severity === 'alert'
                            ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-500/10 dark:border-rose-500/25 dark:text-rose-200'
                            : adv.severity === 'warning'
                              ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-200'
                              : 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-500/10 dark:border-sky-500/25 dark:text-sky-200'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span>{adv.title}</span>
                          <span className="font-mono-num text-[11px] opacity-80">{adv.forecast_date}</span>
                        </div>
                        <p className="mt-1 opacity-90">{adv.message}</p>
                        <div className="mt-1 text-[11px] opacity-75">Weather: {adv.weather_summary}</div>
                        {adv.suggested_dates && adv.suggested_dates.length > 0 && (
                          <div className="mt-1 text-[11px] font-semibold">
                            Suggested favorable dates: {adv.suggested_dates.join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Visual Stage-by-Stage Crop Growth Timeline */}
            {detail.events.length > 0 && (
              <section className="surface-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Crop Growth Stage Timeline
                    </h3>
                    <p className="text-xs text-slate-500">
                      Current Stage: <strong className="text-emerald-700 dark:text-emerald-400">{detail.crop.current_growth_stage}</strong> · {detail.crop.progress_pct}% completed
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {detail.crop.completed_events}/{detail.crop.total_events} Stages
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {detail.events.map((ev) => {
                    const isCompleted = ev.status === 'completed';
                    const isCurrent = ev.growth_stage === detail.crop.current_growth_stage && !isCompleted;
                    return (
                      <button
                        key={ev.event_id}
                        type="button"
                        onClick={() => openEventModal(ev)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          isCompleted
                            ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/25'
                            : isCurrent
                              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/30 dark:bg-amber-500/10 dark:border-amber-500/30'
                              : 'bg-slate-50/70 border-slate-200/80 dark:bg-white/[0.02] dark:border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                          <span className="font-mono-num text-slate-400">#{ev.stage_order}</span>
                          <span className={`px-1.5 py-0.5 rounded-full border ${STATUS_BADGE[ev.status].cls}`}>
                            {isCurrent ? 'Current' : STATUS_BADGE[ev.status].label}
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                          {ev.growth_stage}
                        </div>
                        <div className="mt-1 font-mono-num text-[10px] text-slate-500">
                          {ev.scheduled_start_date} → {ev.scheduled_end_date}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Empty schedule prompt if crop has no events yet */}
            {detail.events.length === 0 ? (
              <div className="surface-card rounded-2xl p-10 text-center space-y-3">
                <CalendarIcon className="w-10 h-10 text-emerald-600 mx-auto" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  No calendar generated for this crop yet
                </h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Generate a personalized lifecycle schedule based on {detail.crop.crop_type}, planting date{' '}
                  {detail.crop.planting_date}, and {detail.crop.field_location}.
                </p>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => void handleGenerateCalendar(detail.crop.crop_id, false)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
                >
                  <Sparkles className="w-4 h-4" />
                  {generating ? 'Generating...' : 'Generate Crop Calendar'}
                </button>
              </div>
            ) : (
              <>
                {/* 3 Calendar Views Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { id: 'monthly', label: 'Monthly Calendar', icon: CalendarIcon },
                      { id: 'timeline', label: 'Timeline View', icon: Clock },
                      { id: 'tasks', label: `Task List (${detail.events.length})`, icon: ListTodo },
                    ].map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCalendarView(id as typeof calendarView)}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                          calendarView === id
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white dark:bg-[#0D1318] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/[0.08]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
                    {Object.entries(STATUS_BADGE).map(([k, v]) => (
                      <span key={k} className="inline-flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${v.dot}`} />
                        {v.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* VIEW A: MONTHLY CALENDAR */}
                {calendarView === 'monthly' && (
                  <section className="surface-card rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {monthCursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))
                          }
                          className="p-2 rounded-xl border border-slate-200 dark:border-white/[0.1] hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          aria-label="Previous month"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date();
                            setMonthCursor(new Date(d.getFullYear(), d.getMonth(), 1));
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-semibold"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))
                          }
                          className="p-2 rounded-xl border border-slate-200 dark:border-white/[0.1] hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          aria-label="Next month"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-500">
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                        <div key={d} className="py-1">
                          {d}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-2">
                      {monthGridDays.map((cell) => {
                        if (!cell.inMonth) {
                          return <div key={cell.dateStr} className="min-h-[88px] rounded-xl bg-slate-50/40 dark:bg-white/[0.01]" />;
                        }
                        const dayEvents = detail.events.filter(
                          (ev) =>
                            cell.dateStr >= ev.scheduled_start_date &&
                            cell.dateStr <= ev.scheduled_end_date
                        );
                        const isToday = cell.dateStr === todayIso;
                        return (
                          <div
                            key={cell.dateStr}
                            className={`min-h-[96px] rounded-xl p-1.5 border flex flex-col gap-1 transition-colors ${
                              isToday
                                ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-500/10'
                                : 'border-slate-200/75 dark:border-white/[0.07] bg-white dark:bg-[#0B1115]'
                            }`}
                          >
                            <div className="flex items-center justify-between px-1">
                              <span
                                className={`text-xs font-mono-num font-bold ${
                                  isToday ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {cell.dayNum}
                              </span>
                            </div>
                            <div className="space-y-1 overflow-y-auto max-h-[64px]">
                              {dayEvents.slice(0, 3).map((ev) => {
                                const badge = STATUS_BADGE[ev.status];
                                return (
                                  <button
                                    key={ev.event_id}
                                    type="button"
                                    onClick={() => openEventModal(ev)}
                                    className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold border truncate ${badge.cls}`}
                                    title={`${ev.activity_name} (${badge.label})`}
                                  >
                                    {ev.activity_name}
                                  </button>
                                );
                              })}
                              {dayEvents.length > 3 && (
                                <div className="text-[10px] text-slate-400 px-1">+{dayEvents.length - 3} more</div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* VIEW B: TIMELINE VIEW */}
                {calendarView === 'timeline' && (
                  <section className="space-y-3">
                    {detail.events.map((ev) => {
                      const badge = STATUS_BADGE[ev.status];
                      return (
                        <div
                          key={ev.event_id}
                          onClick={() => openEventModal(ev)}
                          className="surface-card surface-card-interactive rounded-2xl p-5 cursor-pointer flex flex-col md:flex-row md:items-start justify-between gap-4"
                        >
                          <div className="space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                {ev.growth_stage}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}>
                                {badge.label}
                              </span>
                              <span className="font-mono-num text-xs text-slate-500">
                                {ev.scheduled_start_date} → {ev.scheduled_end_date}
                              </span>
                            </div>
                            <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                              {ev.activity_name}
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{ev.description}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              <strong>Instructions:</strong> {ev.instructions}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {ev.status !== 'completed' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleMarkCompleted(ev);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                              >
                                Complete
                              </button>
                            )}
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              Details →
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </section>
                )}

                {/* VIEW C: TASK LIST */}
                {calendarView === 'tasks' && (
                  <section className="surface-card rounded-2xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['all', 'due_today', 'overdue', 'needs_confirmation', 'upcoming', 'completed', 'skipped'] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setTaskFilter(f)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                              taskFilter === f
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {f === 'all' ? 'All Activities' : STATUS_BADGE[f].label}
                          </button>
                        ))}
                      </div>

                      <select
                        value={taskSort}
                        onChange={(e) => setTaskSort(e.target.value as 'date' | 'stage')}
                        aria-label="Sort activities"
                        className="bg-slate-50 dark:bg-[#090F13] border border-slate-200 dark:border-white/[0.1] rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="date">Sort by Date</option>
                        <option value="stage">Sort by Growth Stage</option>
                      </select>
                    </div>

                    {filteredTasks.length === 0 ? (
                      <div className="py-10 text-center text-sm text-slate-500">
                        No activities match this filter.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                        {filteredTasks.map((ev) => {
                          const badge = STATUS_BADGE[ev.status];
                          return (
                            <div
                              key={ev.event_id}
                              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}>
                                    {badge.label}
                                  </span>
                                  <span className="text-xs font-semibold text-slate-500">{ev.growth_stage}</span>
                                  <span className="font-mono-num text-xs text-slate-400">
                                    {ev.scheduled_start_date} – {ev.scheduled_end_date}
                                  </span>
                                </div>
                                <div className="font-semibold text-sm text-slate-900 dark:text-white">
                                  {ev.activity_name}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEventModal(ev)}
                                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-semibold"
                                >
                                  Open
                                </button>
                                {ev.status === 'needs_confirmation' ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleConfirmPastStatus(ev, 'completed')}
                                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                                    >
                                      Completed
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleConfirmPastStatus(ev, 'skipped')}
                                      className="px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/[0.1] text-slate-700 dark:text-slate-200 text-xs font-semibold"
                                    >
                                      Skip
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleConfirmPastStatus(ev, 'pending')}
                                      className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                                    >
                                      Still Pending
                                    </button>
                                  </>
                                ) : ev.status !== 'completed' && ev.status !== 'skipped' ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleMarkCompleted(ev)}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                                  >
                                    Mark Done
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </>
        )}

        {/* ACTIVITY DETAILS MODAL */}
        {activeEvent && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setActiveEvent(null)}
          >
            <div
              className="bg-white dark:bg-[#0D1318] rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/[0.08] max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${STATUS_BADGE[activeEvent.status].cls}`}>
                      {STATUS_BADGE[activeEvent.status].label}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">{activeEvent.growth_stage}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                    {activeEvent.activity_name}
                  </h3>
                  <div className="text-xs font-mono-num text-slate-500 mt-0.5">
                    Recommended: {activeEvent.scheduled_start_date} to {activeEvent.scheduled_end_date}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveEvent(null)}
                  className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {editingMode ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Activity Name</label>
                    <input
                      type="text"
                      required
                      value={editForm.activity_name}
                      onChange={(e) => setEditForm({ ...editForm, activity_name: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Instructions</label>
                    <textarea
                      rows={2}
                      value={editForm.instructions}
                      onChange={(e) => setEditForm({ ...editForm, instructions: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Precautions</label>
                    <textarea
                      rows={2}
                      value={editForm.precautions}
                      onChange={(e) => setEditForm({ ...editForm, precautions: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Farmer Notes</label>
                    <textarea
                      rows={2}
                      value={editForm.farmer_notes}
                      onChange={(e) => setEditForm({ ...editForm, farmer_notes: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingMode(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="space-y-3 text-sm">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                      <div className="text-xs font-bold text-slate-500 mb-1">Why This Activity Is Important</div>
                      <p className="text-slate-700 dark:text-slate-200">{activeEvent.why_important}</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10">
                      <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1">Detailed Instructions</div>
                      <p className="text-slate-800 dark:text-slate-200">{activeEvent.instructions}</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10">
                      <div className="text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">Precautions</div>
                      <p className="text-slate-800 dark:text-slate-200">{activeEvent.precautions}</p>
                    </div>
                    <div className="text-xs text-slate-500">
                      <strong>Source:</strong> {activeEvent.source}
                      {activeEvent.is_estimated ? ' (Estimated schedule)' : ''}
                    </div>
                  </div>

                  {/* Quick inspection & AI shortcuts */}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveEvent(null);
                        onOpenDetection();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] text-xs font-semibold"
                    >
                      <Microscope className="w-3.5 h-3.5 text-emerald-600" />
                      Scan Plant in Disease Detection
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMode(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] text-xs font-semibold"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEvent(activeEvent)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>

                  {/* Complete with Notes + Reschedule */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
                        Farmer Notes &amp; Completion
                      </label>
                      <textarea
                        rows={2}
                        value={completeNotes}
                        onChange={(e) => setCompleteNotes(e.target.value)}
                        placeholder="Add optional notes (e.g., completed morning irrigation)..."
                        className={inputClass}
                      />
                      {activeEvent.status === 'needs_confirmation' ? (
                        <div className="space-y-2">
                          <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                            This stage&apos;s scheduled window has passed. Confirm whether it was completed, skipped, or is still pending:
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void handleConfirmPastStatus(activeEvent, 'completed', completeNotes)}
                              className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                            >
                              Completed
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void handleConfirmPastStatus(activeEvent, 'skipped', completeNotes)}
                              className="py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/[0.1] text-slate-800 dark:text-slate-200 text-xs font-semibold"
                            >
                              Skip
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void handleConfirmPastStatus(activeEvent, 'pending', completeNotes)}
                              className="py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                            >
                              Still Pending
                            </button>
                          </div>
                        </div>
                      ) : activeEvent.status !== 'completed' && activeEvent.status !== 'skipped' ? (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleMarkCompleted(activeEvent, completeNotes)}
                          className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          Mark as Completed
                        </button>
                      ) : null}
                    </div>

                    <form onSubmit={handleReschedule} className="space-y-2">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
                        Reschedule Activity
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          required
                          value={rescheduleStart}
                          onChange={(e) => setRescheduleStart(e.target.value)}
                          className={inputClass}
                        />
                        <input
                          type="date"
                          value={rescheduleEnd}
                          onChange={(e) => setRescheduleEnd(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busyAction}
                        className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white/[0.12] text-white text-xs font-semibold"
                      >
                        Save New Dates
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* GENERATE / REGENERATE MODAL */}
        {genModalCropId && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setGenModalCropId(null)}
          >
            <div
              className="bg-white dark:bg-[#0D1318] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/[0.08]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {genRegenerate ? 'Regenerate Crop Calendar' : 'Generate Crop Calendar'}
                </h3>
                <button type="button" onClick={() => setGenModalCropId(null)}>
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Season (Optional)</label>
                  <input
                    type="text"
                    value={genSeason}
                    onChange={(e) => setGenSeason(e.target.value)}
                    placeholder="e.g. Kharif (Monsoon) or Rabi"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">
                    Expected Crop Duration (Days, Optional)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={365}
                    value={genDuration}
                    onChange={(e) => setGenDuration(e.target.value)}
                    placeholder="e.g. 125"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGenModalCropId(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() =>
                    void handleGenerateCalendar(genModalCropId, genRegenerate, genSeason, genDuration)
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  {generating ? 'Generating...' : 'Generate Schedule'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------- CROP CALENDAR DASHBOARD VIEW ----------------
  const crops = dashboard?.crops || [];
  const reminders = dashboard?.reminders || [];

  return (
    <div className="space-y-6 animate-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Crop Calendar
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Personalized stage-by-stage crop schedules, weather-aware field advisories, and task reminders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] text-xs font-semibold self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loadingDash ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {dashError && (
        <div className="rounded-2xl p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          <span>{dashError}</span>
        </div>
      )}

      {/* 5 Dashboard KPIs */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Active Calendars', value: dashboard?.total_active_calendars ?? 0, tone: 'text-slate-900 dark:text-white' },
          { label: 'Due Today', value: dashboard?.due_today_count ?? 0, tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'Upcoming', value: dashboard?.upcoming_count ?? 0, tone: 'text-sky-600 dark:text-sky-400' },
          { label: 'Overdue', value: dashboard?.overdue_count ?? 0, tone: 'text-rose-600 dark:text-rose-400' },
          { label: 'Completed', value: dashboard?.completed_count ?? 0, tone: 'text-emerald-600 dark:text-emerald-400' },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-card rounded-2xl p-4 space-y-1.5">
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className={`font-display text-2xl font-bold ${kpi.tone}`}>
              <AnimatedNumber value={kpi.value} />
            </div>
          </div>
        ))}
      </section>

      {/* In-App Reminders */}
      {reminders.length > 0 && (
        <section className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-600" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              In-App Activity Reminders ({reminders.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {reminders.slice(0, 6).map((rem) => {
              const badge = STATUS_BADGE[rem.status];
              return (
                <button
                  key={rem.event_id}
                  type="button"
                  onClick={() => void loadCropCalendar(rem.crop_id, rem.event_id)}
                  className="p-3 rounded-xl border border-slate-200/80 dark:border-white/[0.08] hover:border-emerald-400 text-left flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {rem.crop_name}: {rem.activity_name}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {rem.growth_stage} · Due {rem.scheduled_start_date}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>
                      {rem.urgency}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {rem.priority} Priority
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Registered Crops Cards */}
      {loadingDash ? (
        <div className="surface-card rounded-2xl p-12 text-center text-sm text-slate-500">
          Loading crop calendars...
        </div>
      ) : crops.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <Sprout className="w-10 h-10 text-emerald-600 mx-auto" />
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No crop calendar available. Register a crop to get started.
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Crop Calendar automatically uses your registered crops from Crop Monitoring.
          </p>
          <button
            type="button"
            onClick={onOpenMonitoring}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
          >
            Go to Crop Monitoring
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {crops.map((crop) => (
            <div
              key={crop.crop_id}
              className="surface-card rounded-2xl p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-white/[0.08] shrink-0">
                    <CropImage
                      src={crop.thumbnail_url || ''}
                      alt={crop.crop_name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                      {crop.crop_name}
                    </h3>
                    <div className="text-xs text-slate-500">
                      {crop.crop_type}
                      {crop.variety ? ` · ${crop.variety}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Planted {crop.planting_date} · {crop.field_location}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                    {crop.calendar_status}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Stage</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {crop.current_growth_stage}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Progress</span>
                    <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                      {crop.completed_events}/{crop.total_events} ({crop.progress_pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${crop.progress_pct}%` }}
                    />
                  </div>
                </div>

                {crop.next_activity && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] text-xs">
                    <div className="text-[11px] text-slate-400">Next Activity</div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {crop.next_activity.activity_name}
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-500">
                      {crop.next_activity.scheduled_start_date}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex gap-2">
                {crop.has_calendar ? (
                  <button
                    type="button"
                    onClick={() => void loadCropCalendar(crop.crop_id)}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Open Calendar
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleGenerateCalendar(crop.crop_id, false)}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Calendar
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
