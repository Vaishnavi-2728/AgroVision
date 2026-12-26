export function getInitials(name = 'Farmer') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AV';
  return parts
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function getShortLocation(location = 'Kanuru, Andhra Pradesh') {
  const segments = String(location)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length <= 1) return location;
  const city = segments[0];
  const region = segments[1];
  if (region.toLowerCase() === 'andhra pradesh') return `${city}, AP`;
  if (region.length > 12) {
    const abbr = region
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
    return `${city}, ${abbr}`;
  }
  return `${city}, ${region}`;
}

export function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getCurrentTimeLabel() {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getTodayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

export function filterHistoryByDateRange(records, rangeKey, customStart, customEnd) {
  if (!records.length) return [];
  if (rangeKey === 'Custom Range') {
    return records.filter((item) => {
      if (customStart && item.date < customStart) return false;
      if (customEnd && item.date > customEnd) return false;
      return true;
    });
  }

  const now = new Date();
  let daysBack = 30;
  if (rangeKey === 'Last 7 Days') daysBack = 7;
  if (rangeKey === 'Last 30 Days') daysBack = 30;
  if (rangeKey === 'This Season') daysBack = 180;

  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - daysBack);
  const cutoffIso = cutoff.toISOString().split('T')[0];

  return records.filter((item) => item.date >= cutoffIso);
}

export function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
