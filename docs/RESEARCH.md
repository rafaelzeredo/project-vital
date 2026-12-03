# Research, scope and test record

Written 2 December 2026 for version 1.0.0.

## 1. What was researched, and how

Only public material was used: the two App Store listings (read in a browser) and
two web searches. Neither app was installed, opened, decompiled or intercepted, and
no paywall or purchase flow was touched. No artwork, text, branding or interface
asset from either app was copied.

### Fasting+ (App Store id 1455022660, Byte Puls d.o.o.)

Listed as "Free, In-App Purchases". The listing names these features: fasting tracker,
"over 15 free intermittent fasting plans", OMAD, a customisable plan, an analytics
section, water tracker, a "current body metabolism state tracker", reminders, plus
workouts, coaches, a community, meal plans, cloud storage and an "MRI Scanner simulator".

**The free and paid split inside the app could not be verified from outside.** The
listing does not say which features need a purchase. So Vital does not claim to match
Fasting+'s free tier. It implements the ordinary functions of a fasting tracker that
the listing presents as core (timer, plans, custom plan, statistics, water, a body
state view, reminders) and leaves out everything that looks like a paid or service
feature.

### Luma (App Store id 6737122722, Mateusz Byrtus)

Listed as free, with the developer's statement that there is no subscription, paywall
or ads. The listing describes the session flow that Vital follows in its own way:
rhythmic breathing with a pulsing circle, customisable breath count and pace (slow,
medium, fast), a count-up breath hold with personal records, a recovery breath with a
configurable hold, multiple rounds, optional closing meditation with ambient sound,
voice guidance, sound and vibration guidance, streaks, milestones and statistics.

Luma's native-only features are out of reach for a web app and were not attempted:
Apple Watch sync, Apple Health, live heart rate, Home Screen widgets, custom music.

### Physiology in the body timeline

The stage descriptions were written from general, textbook-level physiology of the
fed-to-fasted transition. **No new literature review was carried out and no papers
are cited.** For that reason the timeline is deliberately conservative:

- every range is labelled approximate ("roughly 12 to 16 hours") and each stage says
  what makes it vary (meal size and composition, activity, sleep, body composition);
- each stage carries an evidence label: well established, varies widely, or early
  research. Autophagy in particular is marked as early research, with the note that
  human timing is not established;
- the curves for insulin, liver glycogen, fat use and ketones are described on screen
  as illustrations of direction, not readings;
- three disclaimers state that Vital measures nothing in the body and that this is
  education, not medical advice.

A reader with clinical training should review this copy before the app is shared widely.

## 2. Design decisions

- **One device, no server.** Data is a single JSON document in `localStorage`, with
  export and import. No sync, no account.
- **No build step.** Plain ES modules, no dependencies, so the repository is the app.
- **Timers are arithmetic, not counters.** Every displayed time is `now - start - paused`.
  A 250 ms interval only repaints.
- **Sound is synthesised** in the browser (noise for the breath, sine partials for bowls
  and drones), so there are no audio files to license.
- **Look.** A night palette with warm ember for fasting and cool tide for breath, six
  stage colours running from gold to teal, and a serif display face against system sans.
  No stock fitness imagery, no rings-and-badges dashboard.
- **Safety.** Plans are capped at 24 hours. Breath holds end on the user's tap by default,
  "End session" is always on screen, and the safety sheet is shown before the first session.

## 3. Not implemented, and why

| Feature | Reason |
|---|---|
| Coaching, meal plans, workouts, community | Paid or service features of Fasting+; outside "basic free functionality" |
| Cloud storage and sign-in | Local-first by design; would need a server |
| "MRI scanner simulator", longevity score | Not a measurement; would be misleading |
| More than six preset plans | The six requested are included; any other length is a custom plan |
| Notifications while the app is closed | Needs a push server; replaced by in-app reminders and a calendar file |
| Apple Watch, Apple Health, heart rate, widgets | Native-only |
| Custom music upload, recorded voice guides | Kept to synthesised sound and the device's own voices; no audio to license |
| Other languages | English only in 1.0 |

## 4. Test record

### Automated, `node --test tests/`

24 tests, 24 pass. Five guard hosting (offline cache list, relative paths, install
tags). The other nineteen cover time formatting, local date-time round trips, elapsed
time with pause and resume, record validation, calendar-day arithmetic across a
daylight-saving change, the month grid, streaks, daily/weekly/monthly series, the
eating window, plans and weight conversion, stage coverage of the timeline, breathing
position, breath statistics and milestones, reminders and the calendar file, and data
normalisation and import.

### Real browser, Chromium at 375 x 812 (interactive)

Each of these was exercised by hand through the page and checked against stored data:

- Onboarding: cannot continue without ticking the health notice; chosen plan is saved.
- All four tabs and every sub-tab open; Settings, Health, Install help and plan sheets open and close.
- Fasting timer: start; the clock equals real elapsed time after a reload; pause freezes it;
  resume excludes the paused span; end and save; eating window shown afterwards.
- Start-time correction on a running fast, with rejection of future and overlapping times.
- Goal reached: the dial, the Today card and the in-app announcement all switch at the goal.
- Custom plan (15.5 h) saved and applied.
- History: calendar marks, day filter, month navigation; add, edit and delete records;
  overlap and end-before-start errors.
- Insights: totals, average, streak and consistency checked against hand calculation.
- Weight (comma decimals, same-day replacement, kg and lb) and water (add a glass, goal and glass size).
- Body timeline: all six stages reached by dragging; follows a running fast; "Now" returns
  to the live hour after dragging away; stage list jumps.
- Breathing: settings persist; a full two-round session with pause and resume, hold timer,
  5-second recovery, automatic move to round two, meditation, summary and saved record;
  a timed hold ended itself at 30.03 s; ending early with no finished round saves nothing.
- History, progress and milestones for breathing.
- Reminders: toggle, edit, add, validation; fired once per day in-app; calendar file content checked.
- Export, import (invalid file, foreign file, valid file), erase with confirmation.
- Offline: with the server stopped, the app reloaded from the service-worker cache and all
  four tabs rendered with stored data intact.
- Desktop width: content stays in a centred 520 px column with no horizontal scroll.
- No console errors throughout.

### WebKit (the Safari engine), 390 x 844 with an iPhone user agent

`tests/webkit/harness.swift` ran 14 scripted steps in macOS system WebKit. All passed with
no script errors. It confirmed: `color-mix`, `dvh` and backdrop blur are supported; the
serif display face resolves; ring progress matches the expected fraction (0.844 = 0.844);
displayed and real elapsed seconds agree (48642 = 48642); five fasts and their statistics;
all six timeline stages; a session through breathing, hold, recovery and summary with
the breathing circle animating and audio running; screenshots of every step were reviewed.

A first run with the window placed off-screen produced blank screenshots and a lagging
hold display. That was the test window, not the app: WebKit suspends animation for
hidden views. With a visible window both were correct.

### The live site, https://rafaelzeredo.github.io/project-vital/

- All 26 app files served over HTTPS are byte-identical to the repository (SHA-256 compared);
  plain HTTP redirects to HTTPS.
- Chromium at phone size: secure context, service worker active with the right scope,
  26 files in the offline cache, manifest and icons load, onboarding completes, a fast
  survives a reload with the clock equal to real elapsed time (33303 s = 33303 s), all
  four tabs render, no console errors.
- The 14-step WebKit run was repeated against the live address: all passed, no script errors.

### Not tested

- **A physical iPhone.** Everything above ran on a Mac. macOS WebKit shares Safari's
  engine but is not iOS Safari. Still to confirm on a phone: Add to Home Screen and
  standalone launch, safe-area spacing around the notch and home indicator, sound with
  the silent switch on, vibration, voice quality, the share sheet for backups and the
  calendar file, the notification permission prompt, and keeping the screen awake.
- **Long real durations.** Multi-hour fasts were simulated by moving the start time,
  not by waiting.
- **Storage eviction** by iOS after long disuse.
