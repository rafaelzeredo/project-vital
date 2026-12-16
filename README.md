# Vital

A private, local-first wellness app for iPhone: an intermittent fasting timer with
the stages of a fast shown on its ring, and guided breathwork with breath holds and
optional meditation. In English and Portuguese.

**Live: https://rafaelzeredo.github.io/project-vital/**

It is a static Progressive Web App. No account, no server, no analytics, no ads,
no paid tier. Everything you record stays in the browser on your device.

## What it does

**Fasting**
- Timer with start, pause, resume and end; the clock is always computed from stored
  timestamps, so it is correct after a reload, a locked phone or a closed tab.
- Plans 12:12, 14:10, 16:8, 18:6, 20:4 and OMAD; longer fasts of 36, 48 and 72 hours;
  and a custom length from 1 hour to 7 days.
- Eating-window countdown after a fast ends.
- Circular and linear progress. The stages of a fast sit on the ring as icons at the
  hour each one typically begins: filled once passed, glowing for the current one.
  Tap an icon for an animated scene, the approximate time range, the clock time it
  falls at in this fast, and a short explanation. There are ten stages, from the last meal to
  day 7; a longer plan shows more of them on the ring. All can be browsed from there,
  whether or not a fast is running.
- History with a month calendar; add past fasts, correct start and end times, delete.
- Insights by day, week and month: hours, average, total, longest, streaks, consistency.
- Weight log (kg or lb) with a trend chart; water log with a daily goal.
- Reminders: in-app while Vital is open, and a calendar file (.ics) with repeating
  alerts for when it is closed.

**Breathe**
- Rhythmic breathing with an animated circle; adjustable breath count and pace.
- Breath hold with a count-up timer, ended by a tap or at an optional time you set.
- Recovery breath with a configurable hold, then automatic progression to the next round.
- Optional closing meditation with synthesised ambient sound (drone, tide, bowls).
- Guidance by sound, voice, vibration and visuals, each switchable.
- History, round-by-round detail, personal bests, streaks and milestones.

**Everywhere**
- English and Portuguese: the EN | PT button at the top of every page (and in
  Settings) switches all text, dates, numbers and the spoken guidance. It starts in
  the device's language.
- Today dashboard, onboarding with a health notice, export and import of all data,
  works offline once loaded, installable on the Home Screen.

## Run it

No build step and no dependencies.

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173/. Any static file server works. The app uses only
relative paths, so it can be hosted under a sub-path.

## Install on an iPhone

1. Open https://rafaelzeredo.github.io/project-vital/ in **Safari** (not another browser).
2. Tap the **Share** button.
3. Choose **Add to Home Screen**, then **Add**.
4. Open Vital from the new icon. It runs full screen and works offline.

Data in the Home Screen app is kept separately from data in the Safari tab, so
install first and then start using it. Use "Export backup" in Settings from time to time.

## Tests

```bash
node --test tests/
```

29 tests: 24 cover the time, fasting, stage, ring-icon, language, breathing, reminder
and data logic, and 5 guard hosting (the offline cache list matches the files, no
absolute paths, the install tags are present). One of them fails if any screen text
is written in only one language.

`tests/webkit/` holds a small Swift harness that drives the app in the system
WebKit engine (the engine Safari uses) at an iPhone-sized viewport, runs 16
scripted steps and saves a screenshot of each. macOS only; it opens a small window
at the right edge of the screen while it runs.

```bash
swift tests/webkit/harness.swift "http://localhost:4173/" tests/webkit/steps.js /tmp/vital-webkit
```

## How it is built

| Path | Role |
|---|---|
| `index.html`, `css/app.css` | Shell and the whole design system |
| `js/lib/` | Pure logic with no DOM: i18n, time, fasting, stages, breath, reminders, data |
| `js/store.js` | State in `localStorage` (`vital:v1`), import and export |
| `js/audio.js` | Synthesised sound (Web Audio), voice and vibration |
| `js/ui/` | Views: today, fast, stageview (ring icons and stage sheet), breathe, session, settings, onboarding |
| `sw.js`, `manifest.webmanifest` | Offline cache and installability |

Times are stored as UTC epoch milliseconds and shown in the device's current
timezone. A fast belongs to the local day on which it ended. Day arithmetic uses
calendar days, so daylight-saving changes do not shift records.

Text is written in place as `L('English', 'Português')` (see `js/lib/i18n.js`); there
are no separate translation files.

When files change, raise the cache name in `sw.js` and keep its file list complete
(a test fails if the list and the files disagree).

## Deployment

GitHub Pages serves the `main` branch from the repository root, so a push to `main`
is a deploy. `.nojekyll` turns off Jekyll processing.

## Known limitations

- **Notifications when the app is closed.** A web app cannot schedule local
  notifications without a push server. Vital shows reminders while it is open and
  offers a calendar file for alerts at other times.
- **Sound with the screen locked.** iOS suspends web audio when the phone is locked.
  Vital asks to keep the screen awake during a session instead, where the browser allows it.
- **Vibration.** iOS Safari has no vibration API. Vital triggers the small system
  haptic of a switch control instead, which only recent iOS versions provide. This
  has not been verified on a device; where it is unavailable, vibration does nothing.
- **Voice.** Uses the voices installed on the device; quality depends on them.
- **Storage.** Data lives in the browser. Clearing website data, or removing the
  Home Screen app, deletes it. Export backups.
- **Needs iOS 16.2 or later** for the CSS it uses; 16.4 or later is recommended.
- Not tested on a physical iPhone yet; see `docs/RESEARCH.md` for exactly what was tested.

## Health

Vital is not medical advice and is not suitable for everyone. Do not fast without
medical guidance if you are pregnant or breastfeeding, under 18, have or have had an
eating disorder, or take glucose-lowering medication. The app can time fasts of up to 7 days
but does not recommend them: fasts longer than 24 hours carry more risk and call for
medical guidance. Never practise breath holds in or near water,
while driving, or standing.

Showing the stages of a fast around a timer ring, a "body status" tracker and
round-based breathing are ideas common to many apps. All text, artwork, icons, sounds and interface design here
are original.
