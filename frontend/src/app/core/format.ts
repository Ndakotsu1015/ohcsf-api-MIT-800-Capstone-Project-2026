/** Shared formatting helpers (Nigerian locale). */
const ngn = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('en-NG');

export const naira = (v: number | null | undefined) => (v == null ? '—' : ngn.format(v));
export const number = (v: number | null | undefined) => (v == null ? '—' : num.format(v));

export function date(v: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  if (!v) return '—';
  const d = new Date(v.length === 10 ? v + 'T00:00:00' : v);
  return isNaN(+d) ? '—' : d.toLocaleDateString('en-NG', opts);
}

export function timeAgo(v: string | null | undefined): string {
  if (!v) return '';
  const s = Math.round((Date.now() - new Date(v).getTime()) / 1000);
  if (s < 60) return 'just now';
  const units: [number, string][] = [[60, 'minute'], [3600, 'hour'], [86400, 'day'], [2592000, 'month'], [31536000, 'year']];
  for (let i = units.length - 1; i >= 0; i--) {
    const [sec, name] = units[i];
    if (s >= sec) {
      const n = Math.floor(s / sec);
      return `${n} ${name}${n > 1 ? 's' : ''} ago`;
    }
  }
  return '';
}

/** Today's date as YYYY-MM-DD in local time. */
export function isoDate(d = new Date()): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function daysUntil(v: string): number {
  return Math.ceil((new Date(v + 'T00:00:00').getTime() - Date.now()) / 86400000);
}

/** Colour token for a workflow / employment status. */
export function statusColor(s: string | null | undefined): string {
  switch (s) {
    case 'Reported': case 'Verified': return 'var(--teal)';
    case 'Approved': case 'Active': case 'Completed': case 'Countersigned': case 'Outstanding': case 'Excellent': return 'var(--green-600)';
    case 'Pending': case 'Nominated': case 'Planned': case 'Submitted': case 'Important': return 'var(--gold-500)';
    case 'Rejected': case 'Suspended': case 'Absent': case 'Cancelled': case 'Urgent': case 'Poor': return 'var(--red)';
    case 'Deferred': case 'Fair': return 'var(--orange)';
    case 'On Leave': case 'Enrolled': case 'Letter issued': case 'Ongoing': case 'Attending': case 'Very Good': return 'var(--blue)';
    case 'Seconded': case 'Good': return 'var(--purple)';
    default: return 'var(--muted)';
  }
}
