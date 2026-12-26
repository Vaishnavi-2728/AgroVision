const TONE_STYLES = {
  slate: {
    value: 'text-slate-800',
    subtitle: 'text-emerald-600 font-medium',
    iconBg: 'bg-slate-100 text-slate-700',
  },
  emerald: {
    value: 'text-emerald-600',
    subtitle: 'text-slate-500',
    iconBg: 'bg-emerald-50 text-emerald-600',
  },
  rose: {
    value: 'text-rose-600',
    subtitle: 'text-rose-500',
    iconBg: 'bg-rose-50 text-rose-600',
  },
};

export default function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  subtitleIcon: SubtitleIcon,
  tone = 'slate',
}) {
  const styles = TONE_STYLES[tone] || TONE_STYLES.slate;

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between hover:shadow-md hover:border-slate-300/80 transition">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
          {label}
        </p>
        <p className={`text-3xl font-extrabold mt-1 ${styles.value}`}>{value}</p>
        {subtitle && (
          <p className={`text-xs mt-1 flex items-center gap-1 ${styles.subtitle}`}>
            {SubtitleIcon && <SubtitleIcon className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">{subtitle}</span>
          </p>
        )}
      </div>
      {Icon && (
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${styles.iconBg}`}
        >
          <Icon className="w-6 h-6" />
        </div>
      )}
    </div>
  );
}
