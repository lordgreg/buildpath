# Passive tree browser review

## Method

Measured the production PoE 1 Absolution Guardian guide and the explicitly
enabled, local-only PoE 2 Spark draft in Chromium 145.0.7632.6. Each route ran
at 1365×900 and 375×812. Playwright sent twelve browser wheel inputs and a
12-step pointer drag over each desktop SVG; mobile viewport tests used
Chromium-emulated touch drag events. The probe recorded animation-frame
intervals; this is a local headless-browser observation, not a physical-device
test or performance budget.

The trees contain 5,005 circles / 2,970 lines (PoE 1) and 4,483 circles /
4,737 lines (PoE 2). The same machine, browser, routes and actions were used
before and after the PoE 2 change.

## Results

P95 and maximum frame intervals, in milliseconds:

| Game / viewport | Action | Before | After |
|---|---|---:|---:|
| PoE 1 · 1365×900 | Zoom | 16.7 / 16.8 | 16.7 / 16.8 |
| PoE 1 · 1365×900 | Pan | 16.7 / 16.7 | 16.7 / 16.7 |
| PoE 1 · 375×812 | Zoom | 16.7 / 16.8 | 16.7 / 16.8 |
| PoE 1 · 375×812 | Pan | 16.7 / 16.7 | 16.8 / 16.8 |
| PoE 2 · 1365×900 | Zoom | 66.7 / 166.5 | 16.8 / 16.8 |
| PoE 2 · 1365×900 | Pan | 66.6 / 166.6 | 16.7 / 16.7 |
| PoE 2 · 375×812 | Zoom | 66.7 / 183.3 | 16.8 / 16.8 |
| PoE 2 · 375×812 | Pan | 83.3 / 183.3 | 16.7 / 16.7 |

Before the change, each PoE 2 action produced 12 frame intervals above 33 ms;
none did afterward. PoE 1 already stayed near the 16.7 ms frame cadence, so its
renderer was left unchanged.

## Screenshots

These are real browser renders from the routes above. “Initial” shows the
default whole-tree view; “fit” frames the selected allocation; “after-pan”
records the result of a pointer drag.

| Game | Desktop initial | Desktop fit | Mobile fit |
|---|---|---|---|
| PoE 1 | ![PoE 1 passive tree, desktop](poe1-1365x900-before.png) | ![PoE 1 fitted allocation, desktop](poe1-1365x900-fit.png) | ![PoE 1 fitted allocation, mobile viewport](poe1-375x812-fit.png) |
| PoE 2 | ![PoE 2 passive tree, desktop](poe2-1365x900-before.png) | ![PoE 2 fitted allocation, desktop](poe2-1365x900-fit.png) | ![PoE 2 fitted allocation, mobile viewport](poe2-375x812-fit.png) |

The PoE 2 guide is a local draft fixture only. No restricted artwork was
retrieved or used.
