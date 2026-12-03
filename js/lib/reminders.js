import { dayKey, pad, MIN } from './time.js';
import { L } from './i18n.js';

export const DEFAULT_REMINDERS = [
  { id: 'fast-start', title: 'Start your fast', time: '20:00', days: [0, 1, 2, 3, 4, 5, 6], on: false },
  { id: 'eat-open', title: 'Eating window opens', time: '12:00', days: [0, 1, 2, 3, 4, 5, 6], on: false },
  { id: 'water', title: 'Drink some water', time: '15:00', days: [0, 1, 2, 3, 4, 5, 6], on: false },
  { id: 'breathe', title: 'Take a breathing session', time: '07:30', days: [0, 1, 2, 3, 4, 5, 6], on: false },
];

// The built-in reminders follow the app language until the user renames them.
const DEFAULT_TITLES = {
  'fast-start': ['Start your fast', 'Comece seu jejum'],
  'eat-open': ['Eating window opens', 'Janela de alimentação abre'],
  water: ['Drink some water', 'Beba água'],
  breathe: ['Take a breathing session', 'Faça uma sessão de respiração'],
};
export function reminderTitle(r) {
  const d = DEFAULT_TITLES[r.id];
  return d && d.includes(r.title) ? L(d[0], d[1]) : r.title;
}

const LATE_LIMIT = 90 * MIN; // a reminder missed by more than this is skipped

export function validTime(t) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');
}

export function scheduledToday(reminder, now) {
  const [h, m] = reminder.time.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

// Reminders that should fire now: enabled, scheduled for this weekday, due,
// not too stale, and not already delivered today.
export function dueReminders(reminders, fired, now) {
  const today = dayKey(now);
  const weekday = new Date(now).getDay();
  return reminders.filter((r) => {
    if (!r.on || !validTime(r.time) || !r.days.includes(weekday)) return false;
    if (fired[r.id] === today) return false;
    const at = scheduledToday(r, now);
    return now >= at && now - at <= LATE_LIMIT;
  });
}

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');

// Calendar file with one repeating event (and alert) per enabled reminder.
// Times are "floating": they follow whatever timezone the phone is in.
export function buildICS(reminders, now) {
  const d = new Date(now);
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  const date = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vital//Reminders//EN', 'CALSCALE:GREGORIAN'];
  for (const r of reminders.filter((x) => x.on && validTime(x.time) && x.days.length)) {
    const rule = r.days.length === 7 ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${[...r.days].sort().map((n) => BYDAY[n]).join(',')}`;
    lines.push('BEGIN:VEVENT', `UID:vital-${r.id}@vital.local`, `DTSTAMP:${stamp}`,
      `DTSTART:${date}T${r.time.replace(':', '')}00`, 'DURATION:PT5M', `RRULE:${rule}`,
      `SUMMARY:${esc(reminderTitle(r))}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(reminderTitle(r))}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
