/** Join classes conditionally, instead of pulling in another library. */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

/** Rating colour, from grey for newbie to red for expert. */
export function ratingTone(rating) {
  if (!rating) return 'border-line text-muted';
  if (rating < 1200) return 'border-slate-400/40 text-slate-300';
  if (rating < 1400) return 'border-emerald-400/40 text-emerald-300';
  if (rating < 1600) return 'border-sky-400/40 text-sky-300';
  if (rating < 1900) return 'border-violet-400/40 text-violet-300';
  if (rating < 2100) return 'border-amber-400/40 text-amber-300';
  return 'border-rose-400/40 text-rose-300';
}

export function formatNumber(value) {
  if (value === null || value === undefined || value === '') return '—';
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatSeconds(value) {
  if (value === null || value === undefined) return '—';
  return `${value}s`;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/** Safe percentage, no division by zero. */
export function percent(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}
