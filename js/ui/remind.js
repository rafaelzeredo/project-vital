import * as store from '../store.js';
import { toast } from './kit.js';
import { dueReminders, reminderTitle } from '../lib/reminders.js';
import { L } from '../lib/i18n.js';
import { elapsedMs } from '../lib/fasting.js';
import { HOUR, dayKey } from '../lib/time.js';

export const notificationsSupported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const notificationState = () => (notificationsSupported() ? Notification.permission : 'unsupported');

export async function askNotifications() {
  if (!notificationsSupported()) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}

// Shows a banner inside the app and, when the user has allowed it, a system
// notification. System notifications only fire while the app is running.
export async function notify(title, body = '') {
  toast(body ? `${title}. ${body}` : title, 5000);
  try {
    if (notificationState() !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: title });
  } catch { /* banner already shown */ }
}

export function runReminders() {
  const s = store.get();
  if (!s.onboarded) return;
  const now = Date.now();
  const due = dueReminders(s.settings.reminders, s.fired, now);
  if (due.length) {
    store.update((st) => { for (const r of due) st.fired[r.id] = dayKey(now); }, { silent: true });
    due.forEach((r) => notify(reminderTitle(r)));
  }
  const a = s.activeFast;
  if (a && !a.goalNotified && elapsedMs(a, now) >= a.targetH * HOUR) {
    store.update((st) => { st.activeFast.goalNotified = true; }, { silent: true });
    notify(L('Fasting goal reached', 'Meta de jejum alcançada'), L(`You have fasted for ${a.targetH} hours`, `Você jejuou por ${a.targetH} horas`));
  }
}
