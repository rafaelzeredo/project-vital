# Research, scope and test record

Written 2 December 2026 for version 1.0.0. Section 5, added 3 December 2026, records
what changed in 1.1.0 and how it was tested; where it differs from the sections above,
section 5 is the current state.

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
| Languages other than English and Portuguese | Portuguese was added in 1.1; no others |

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

## 5. Version 1.1.0 (3 December 2026)

Changes asked for by the owner after trying 1.0.0 on the live site.

### What changed

- **Fast and Body are one tab.** The app has three tabs: Today, Fast, Breathe. The old
  `#/body` address opens the Fast tab.
- **Stages on the ring.** Each stage is an icon on the fasting ring at the hour it
  typically begins (angle = start hour / goal hours). Stages that begin at or after the
  goal are not on the ring, and an icon that would land within 26 degrees of the top
  one is left out. Icons are outlined before their hour, filled after it, and the
  current one glows. Tapping one opens a sheet with the animated scene, name,
  approximate range, the clock time it falls at in this fast, the explanation, and
  Previous / Next through all six stages. With no fast running the ring previews the
  plan; during the eating window the six icons are listed under the dial.
- **Removed:** the hour ruler, the trend curves, the per-stage "what varies" text and
  the evidence labels. The ranges are still worded as approximate ("Roughly 12-16
  hours"), and the autophagy stage still says that most research is in animals and
  cells and that timing in people is still being studied.
- **Fewer notices.** One line remains in the stage sheet: "This is education, not
  medical advice. Fasting is not suitable for everyone. Read who should not fast
  without medical guidance." The list of who should not fast is unchanged in the
  onboarding and in Settings > Health and safety. The repeated "Vital does not measure
  anything" statements were removed; the app still makes no measurement claim anywhere.
  The breathing safety guidance is unchanged.
- **English and Portuguese.** An EN | PT button on every page, in the onboarding and in
  Settings switches all text. Dates and decimals follow the language; the 12/24-hour
  clock follows the device. The voice guide uses a voice in the chosen language. The
  four built-in reminders are translated until the user renames them. The choice is
  stored with the data and kept through backup, import and erase. The Portuguese was
  written by the same author as the English and has not been reviewed by a second person.

### Tests

- `node --test tests/`: 28 tests, 28 pass. New: ring-icon angles and the overlap rule
  for eleven plan lengths; every stage, plan note, reminder title, date word and
  validation message changes with the language; the stored language survives
  normalisation and import; no `L()` call has only one language; no date is formatted
  with the browser's default locale.
- Chromium at 375 x 812, by hand through the page: ring icons on idle, running and
  eating-window states; past / now / next states with a fast moved to 13.2 h; the sheet
  opened from the ring, from the stage card and from the Today card; Previous and Next
  to both ends; every tab, sub-tab and sheet read in Portuguese with no English left
  except user-typed reminder names; language switched from the page button, from
  Settings and inside the onboarding (the ticked health notice stays ticked); a full
  breathing session in Portuguese through the summary; no console errors.
- WebKit, 390 x 844: 15 scripted steps, all passed, no script errors. New checks: the
  icons lie on the ring (distance from centre within 3 % of the ring radius); icon
  states for a 16-hour fast at 13.5 h are past, past, past, now; the old Body address
  lands on Fast; all six stages are reached with Next; the last step switches to
  Portuguese and reads the tabs, date, settings groups, reminder names and stage sheet.

- The live site after the 1.1.0 deploy: all 27 app files served over HTTPS are
  byte-identical to the repository (SHA-256 compared), the removed `js/ui/body.js`
  returns 404, the service worker reports cache `vital-v1.1.0`, and the 15-step WebKit
  run against the live address passed with no script errors.

### Not tested in 1.1.0

- A physical iPhone, as before.
- The Portuguese voice guide by ear: voices are chosen by language code, and which
  Portuguese voices exist depends on the device.
- Reminder and goal notifications in Portuguese were not triggered; only their code was read.
- The goal-reached state and the offline reload were not repeated by hand for 1.1.0.

## 6. Version 1.2.0 (16 December 2026)

The owner asked for more stage icons, each with its explanation, and for fasts that last
several days ("3 days or more"), with the later stages shown too. He supplied one
screenshot of a reference app as an example of the idea (a ring of icons with a text
panel). Nothing was taken from it: the stages, texts, icons, scenes and layout here were
written for Vital. The screenshot is not in the repository.

### What changed

- **Ten stages instead of six**, covering 0 hours to 7 days: the five within the first
  day as before, then making new glucose (24-36 h), cellular housekeeping (36-48 h,
  marked "timing uncertain"), ketosis established (day 2-3), protein sparing (day 3-5)
  and prolonged fast (day 5-7). Each has its own icon, animated scene and text in both
  languages.
- **Plans up to 7 days.** The plan sheet has a "Longer fasts" group (36, 48, 72 hours)
  and the custom plan runs from 1 hour to 168 hours, with a slider and one-hour steps.
  This reverses the 24-hour cap of 1.0, at the owner's request. The onboarding still
  offers only the daily plans. One line in the plan sheet and one in Health and safety
  say that fasts over 24 hours carry more risk and need medical guidance.
- **How the ring is divided.** Up to 24 hours it is still a plain clock. Beyond that,
  each stage gets an equal arc (the stage the goal cuts short gets a shorter one), and
  the progress head moves through each arc at that stage's own pace, so it reaches
  every icon exactly when the stage begins. Otherwise the first five stages of a
  three-day fast would be crowded into the first third of the ring.
- Past records and start-time corrections may now span up to 8 days (was 48 hours).
- The clock shrinks slightly at 100 hours or more so three hour digits fit.

### The new physiology text

Written from general, textbook-level physiology of prolonged fasting (gluconeogenesis
after glycogen depletion, rising ketones and falling brain glucose use, higher growth
hormone in multi-day fasts, sodium and water loss with low insulin, reduced protein
breakdown as ketones rise, falling T3, mineral losses and refeeding risk). As before, no
literature review was done and no papers are cited, the ranges are worded as
approximate, and the autophagy stage states that timing in people is not established.
**This copy should be reviewed by someone with clinical training**, more so now that it
covers multi-day fasts.

### Tests

- `node --test tests/`: 29 tests, 29 pass. The new one checks, for every plan length
  from 1 to 168 hours in half-hour steps: the arcs fill the ring, no icon is dropped
  beyond 24 hours, icons are at least 20 degrees apart, progress never moves backwards,
  and progress equals each icon's position at the hour its stage begins.
- Chromium at phone size, by hand, in Portuguese: a 72-hour fast at 50.3 h (eight icons,
  seven passed, "Ketosis established" current); a 168-hour fast at 130.5 h (ten icons,
  clock 130:30:02 inside the dial); all ten stage sheets with scene and time in this
  fast; the plan sheet with the longer plans, the custom slider and steps, and switching
  plan during a fast; the Today card. No console errors.
- WebKit: 16 scripted steps, all passed, no script errors. The new step picks the
  72-hour plan in Portuguese, moves the start back 60 hours and checks the clock
  (60:00:00), eight icons with seven passed, and ring progress 0.938 as calculated.

### Not tested in 1.2.0

- A physical iPhone, as before.
- A real multi-day fast: long durations were simulated by moving the start time.
- History and insights charts with multi-day records were not examined by hand.

## 7. Version 1.3.0 (16 December 2026)

Owner feedback on 1.2: the stage pop-up said nothing about hormones and covered the
whole screen; choosing a plan before fasting is unnecessary ("if you start the fast, it
counts on the clock; if you stop, it shows which stage you stopped at"); the icons and
colours looked childish; he asked for a simpler app, a defined visual theme, and a
silhouette of a person seated in lotus position in the centre of the ring. A food
section is planned for later and is not part of this version.

### What changed

- **No plans, no goals.** The plan picker, the plan step in onboarding, the goal on the
  clock, pause and resume, the eating-window countdown and the goal notification are
  gone. A fast starts, counts, and ends. Ending shows the duration and the stage
  reached; so does each row of the history and the card for the last fast.
  A fast left paused by an earlier version carries on from where it stopped. Old
  records keep loading; their stored goal is ignored.
- **The ring always shows all ten stages**, evenly spaced, around the seated figure,
  which brightens as the fast goes on. The clock sits under the ring.
- **Stage panel instead of a full-screen sheet.** A compact card over the lower part
  of the screen (at most 42% of its height). The ring shrinks and stays whole above it;
  tapping another icon switches stage, tapping the same one closes it. The animated
  scenes were removed.
- **Hormone explanations.** Each stage has a new paragraph in both languages naming
  the hormones and signals involved (insulin, glucagon, ghrelin, cortisol,
  noradrenaline, hormone-sensitive lipase, growth hormone and IGF-1, mTOR and AMPK,
  T3, leptin) and what each does at that point.
- **Fewer screens.** Fast has three sub-tabs (Timer, History, Log) instead of four:
  Insights was removed and three figures moved into History. Today shows the fast,
  breathing, water and the week.
- **Theme.** Dark stone surfaces with a fine grain, bone-coloured type, one brass
  accent for fasting and a pale sage for breathing. Stage icons are one colour:
  outlined until reached, filled for the current stage. New app icon to match.
  The figure, icons and palette were drawn for Vital; nothing was taken from the
  reference app.

### The hormone text

Same standard as before: general textbook physiology, written for this app, no
literature review, no citations, timing worded as approximate, and the autophagy stage
says that what happens in people is not established. It has **not been reviewed by a
clinician** and should be before the app is promoted.

### Tests

- `node --test tests/`: 27 tests, 27 pass. Plan, pause, eating-window and chart-series
  tests were removed with the code; new checks cover the open-ended fast, the stage a
  record reached, the ten evenly spaced icons, ring progress at each stage start, and
  that every stage has a hormone explanation.
- WebKit, 16 scripted steps, all passed with no script errors. They check that no plan,
  pause or goal control exists, the figure is drawn, the panel is not full-screen
  (0.42 of the height) and the ten icons stay visible above it, all ten stages have
  hormone text, ending shows the stage reached, and a 60-hour fast shows "Ketosis
  established" with ring progress 0.750 as calculated.
- Chromium at phone size, by hand: timer running and idle, panel, end sheet, history,
  Today, Breathe. No console errors.

### Not tested in 1.3.0

- A physical iPhone, as before; in particular how the grain texture and the panel look
  on a real screen.
- Upgrading an installed 1.2 with a fast in progress was checked only through the
  data-normalising test, not on a device.

## 8. Versions 1.3.1 and 1.4.0 (17 December 2026)

The owner asked for a nutrition part in Today: things to avoid, the allowed
carbohydrates from a published food list he likes, a minimal "healthy keto" guide with a
short description of the plate (half salad and vegetables, a quarter protein, a quarter
fat), symbols for the foods, and general improvement of the app. He asked that the
author of that list is not named, and that the change can be undone.

### 1.3.1, small fixes (commit of its own)

- Leftovers of the old colour scheme replaced (ring track, chart lines, sheet backdrop,
  the destructive button).
- Stepper values such as "2000 ml" no longer break over two lines; two unused style
  blocks removed.
- A history row shows the day once when a fast starts and ends on the same day.

### 1.4.0, the Food section (commit of its own)

- **Where.** One section on Today, between water and the week: a drawing of the plate
  with its three parts, and two rows, "Allowed carbohydrates" and "What to avoid". All
  three open one sheet with three tabs (Plate, Carbohydrates, Avoid).
- **Plate.** Half salad and vegetables (about 7 to 10 cups over a day), a quarter
  protein (about a palm, 85 to 170 g a meal), a quarter natural fat.
- **Allowed carbohydrates**, six groups from the freest to the most limited: leafy
  greens, vegetables, sweeter vegetables, berries, nuts and seeds, fermented
  foods and extras. A usual range of 20 to 50 g of net carbohydrate a day is stated.
- **What to avoid**, six groups: sugar and sweets, grains and flour, starchy vegetables,
  most fruit, sweet drinks and alcohol, refined oils and packaged food.
- **Symbols.** Fourteen line symbols drawn for Vital, one per group and per plate part,
  in the same single-colour style as the stage icons.
- **Health.** The sheet carries the one-line notice, and "Health and safety" has a new
  Food group: medication for diabetes or blood pressure, pregnancy and breastfeeding,
  under 18, kidney, liver, pancreas or gallbladder disease, eating disorders.
- Nothing is logged or counted; the section is reading matter.

### Where the food content comes from

The amounts (cups of vegetables, protein per meal, net carbohydrate range) and the
foods come from one published food list for a vegetable-heavy ketogenic diet and its
beginner guide, read on the web on 17 December 2026. The author is deliberately not
named, at the owner's request. Food names and amounts are facts; the selection, the
grouping, the wording and the symbols are ours, and the list was shortened (about 50 of
its roughly 200 foods).

Departures from that list, decided here:

- Carrot is in "sweeter vegetables, smaller amounts". The source lists it both as
  approved and as starchy.
- "Cassava and tapioca" was added to starchy vegetables because the app is used in
  Brazil; the source does not name it. The examples under "Most fruit" (banana, grapes,
  mango, orange, pineapple, dried fruit) are ours too: the source says only "most fruit".
- Beans and other legumes are on neither list. The source allows only hummus and
  sprouted beans and does not rule on ordinary beans.
- The app describes the foods as "left out" of this way of eating and makes no claim
  that any of them is harmful.

This is a description of one way of eating, not a recommendation, and it has **not been
reviewed by a dietitian or doctor**.

### Undoing it

The Food section is one commit. `git revert <that commit>` removes it and leaves 1.3.1.
All of it lives in `js/lib/food.js`, `js/ui/food.js` and one block of `css/app.css`;
`today.js` and `settings.js` each have one import and one line.

### Tests

- `node --test tests/`: 30 tests, 30 pass. Three are new: the plate shares; every food
  group has a drawn symbol, a name and foods in both languages, and no food is on both
  lists; no file in the app names the author of the list.
- WebKit, 17 scripted steps (one new, "food"), all passed with no script errors. The
  new step checks the plate drawing (the vegetable wedge measures 47 x 94 units, the
  other two 47 x 47), the six groups and their amounts on each tab, that every symbol is
  drawn, the notice, and that the Food group appears in "Health and safety".
- Chromium at phone size, by hand: the section on Today and the three tabs in
  Portuguese. No console errors.

### The live site

Pushed `dee3da4..dd669ac` on 17 December 2026. GitHub Pages reported `built dd669ac`.
The 29 files of the app (the 28 in the offline list and `sw.js`) were downloaded from
https://rafaelzeredo.github.io/project-vital/ and are identical to the repository by
SHA-256. The 17 WebKit steps were run again against the live address: all passed with
no script errors, and the live `sw.js` reports `vital-v1.4.0`.

### Not tested in 1.4.0

- A physical iPhone, as before.
- The food content was not reviewed by a dietitian. The Portuguese food names were not
  reviewed by a second person.


## 9. Version 1.4.1 (24 December 2026)

Owner report from an iPhone 16: during a breathing session, part of the screen behind
showed at the bottom. He also asked to be able to move the start of a running fast.

- While a session is open the app behind is now hidden and the player's background
  continues below its own edge. The fault could not be reproduced here, so the fix
  still needs to be confirmed on his phone.
- Editing the start already existed (a small "since …" line under the clock) but was
  not noticed. It is now a bordered button that says "Edit".
- Unit tests 30 of 30; 17 WebKit steps passed locally, with new checks that the app is
  hidden during a session, the player covers the bottom edge and the app returns after.
  By hand in Chromium, a new fast was moved to 21:00 the day before and the clock
  showed the full length.
