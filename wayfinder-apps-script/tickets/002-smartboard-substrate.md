---
id: 002
labels: [wayfinder:research]
state: closed
assignee: claude
blocked_by: []
---

# Does an Apps Script web app work on a classroom smartboard?

## Question

Big-font, smartboard-first display is a **hard requirement from a teacher**, not a preference
(naming and the previous destination both say so). The
self-hosted version served its own page and could do anything. HTML Service cannot: it runs
inside a sandboxed iframe on `script.googleusercontent.com`, reached through a 302 from `/exec`.

Find out, from primary sources:

- **The iframe sandbox.** Which `sandbox` attributes HTML Service applies, and what they forbid.
  Specifically whether the **Fullscreen API** works from inside it, since a wheel on a smartboard
  wants the whole screen and browser chrome is wasted pixels at the back of a room.
- **Whether the page can control its own viewport** — orientation, zoom, `width=device-width`,
  and whether the iframe's own scrollbars can be suppressed.
- **What a bookmark actually points at.** `/exec` redirects to a one-time URL, so establish
  whether the bookmark stays stable across redeploys, and whether a teacher's bookmark survives
  a `clasp deploy`. If every deployment invalidates bookmarks, that is a rollout landmine.
- **Cold-start reality.** LoanerApp's research measured `doGet` at 5–15s normal and 60–75s during
  multi-day platform regressions, and loads are deliberately non-cacheable. Confirm whether those
  figures still hold in 2026 and whether anything has changed — a v8 runtime improvement, a
  documented SLA, or nothing.
- **Keyboard and touch.** A smartboard is a touch device. Whether the sandbox interferes with
  touch events or fullscreen gestures.

Where a claim cannot be sourced, say so plainly rather than reasoning to a confident answer.

## Answer

**Verdict: yes, it works on a smartboard — but the big-screen requirement is met by the browser,
not by the page.** Full findings, every claim sourced and dated and tagged DOCUMENTED / INFERRED /
UNSOURCED: [research/002-smartboard-substrate.md](../research/002-smartboard-substrate.md).

Nothing here invalidates the charting decision. Five things change how it gets built.

**1. Stop planning on the Fullscreen API.** It is gated by Permissions Policy, not by the sandbox —
there is no `allow-fullscreen` sandbox keyword and never was, so the token list is a red herring.
The `fullscreen` policy's default allowlist is `'self'`, and the frame is cross-origin
(`script.googleusercontent.com` inside `script.google.com`), so it is denied unless Google puts
`allowfullscreen` on its own wrapper — which Google **documents neither way**, and which could not
be verified here because the district's web filter intercepted every probe. Formally
undetermined; `document.fullscreenEnabled` in the console settles it in thirty seconds after the
first deploy. **It does not need to be settled**, because F11 and the browser's own fullscreen are
user-agent behaviour that iframe sandboxing provably cannot touch, and the district's managed-Chrome estate
can push a desktop icon that opens the app chrome-free in its own window
(`default_launch_container: window`). Big fonts come from CSS sized in viewport units against the
frame's own box; a Fullscreen button ships only when `document.fullscreenEnabled` is true. Also:
under F11 no `fullscreenchange` fires and `document.fullscreenElement` stays `null`, so **do not
key layout logic off those events.**

**2. `<meta viewport>` in the HTML file is silently discarded.** Google states it outright:
*"Meta tags included directly in an Apps Script HTML file are ignored."* It must be
`addMetaTag('viewport', …)` server-side, and only four tag names are allowed. This is a trap that
would have cost an afternoon. Scale the wheel with `transform: scale()`; suppress the frame's own
scrollbars with `overflow:hidden` on **both** `html` and `body`.

**3. Bookmarks survive redeploys — the landmine is staleness, not breakage.** Documented: updating
an existing deployment *"updates the application for all users while maintaining the same URL or
deployment ID."* But bare `clasp deploy` creates a **new** deployment on a **new** URL, and the old
one stays live serving old code forever. The teacher's bookmark keeps working and silently never
gets the fix — no error, no bug report. **Standing rule: create the deployment once, record its ID,
and always `clasp redeploy <thatId>`.** Wrap it in a `deploy.sh` so the unsafe form cannot be typed.
Separately: 200 versions per script is the lifetime budget, and web apps break if script ownership
changes — the URL is person-dependent on the admin.

**4. Cold start: unchanged, and structurally unmeasurable.** Apps Script became a Workspace **core
service on 2026-06-22** — real governance, and it strengthens the MAP's privacy argument — but it
is **still absent from the Workspace SLA**, and the SLA's Downtime definition is *server-side error
rate*, not latency. A tenfold slowdown returning HTTP 200 produces no incident, no dashboard entry
and no credit. The words *latency*, *startup*, *cold start* and *warm* appear **zero times** across
the whole guide set and the complete release-note history; there is no documented instance model,
so the keep-alive-trigger folk remedy has no basis and should not be built. Loads are confirmed
non-cacheable (`no-store`, per Google DevRel 2025-07-09). LoanerApp's 5–15s / 60–75s figures have not
been superseded, contradicted or updated — carry them forward. The MAP's "open it once and leave it
open" call is right; add that **the first paint must never be blank** (templates send nothing until
processing completes — a white screen on a wall in front of thirty children), and tell teachers not
to reload, because a reload starts a second cold execution.

**5. Touch works, but use Pointer Events, not Touch Events.** MDN warns that many browsers disable
the Touch Events API on desktop devices *even those with touch screens* — which is exactly what a
smartboard is. A wheel built on `touchstart` can work flawlessly under a mouse and do nothing under
a finger on the board. `pointerdown`/`pointermove`/`pointerup` plus `touch-action: none`. Keyboard
events only reach the frame once it has focus, so **tap must be the primary gesture and spacebar a
convenience.** A tick sound works if the `AudioContext` is created inside the tap handler, never at
load. Pointer Lock and orientation lock are blocked; neither is wanted.

**One finding nobody asked for:** the app depends on **two** hosts, and the district's web
filter sits in the path. If `script.google.com` is allowed and `script.googleusercontent.com` is
not, the page loads and the wheel never appears — a failure that looks like a broken app, not a
blocked site. Confirm both hosts with district IT before rollout, on a real smartboard on the wired
network.

The research file ends with a ten-minute first-deployment checklist that closes six of the ten
open questions. **That session is worth more than any further desk research.**
