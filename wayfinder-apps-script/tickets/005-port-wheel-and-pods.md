---
id: 005
labels: [wayfinder:prototype]
state: open
assignee: admin
blocked_by: [003, 004, 010]
---

# Port the wheel and pods into a web app, and prove the zero-round-trip claim

## Question

The map's load contract is borrowed, not measured: *the class inlines into the page at load and
all matching is client-side, so spinning costs zero round trips.* That claim is the entire
reason Apps Script is acceptable for a smartboard app despite a ~1s call floor and a slow cold
start. **Prove it end to end before anything else is built on it.**

Port `prototypes/pickerwhale.html` and `server/static/app.html` — the existing wheel and pods
work — into the `doGet` shell from [the project ticket](003-project-and-clasp-path.md), with one
real class inlined from a fixture the way LoanerApp does it:

```js
t.boot = JSON.stringify(boot).replace(/</g, '\\u003c');
```

**What this has to demonstrate, on a real deployment, not locally:**

- A spin, a re-spin, an elimination and a sort into pods with **no `google.script.run` call
  anywhere** — verifiable in the network panel, not by reading the code.
- **How slow the first load actually is**, timed several times across a day, since the measured
  figures vary by time of day and the map assumed "annoyance, not dealbreaker" without evidence.
- That the display still reads **from the back of a classroom** inside the iframe. The original
  wheel prototype's whole purpose was that question; the sandbox must not have cost it.
- What it looks like when the class is empty, because that is now a routine state rather than
  an error.

Use `samples/classes-test.csv` or `samples/roster-sample.csv`. **Never real names.**

This stays a prototype: it answers whether the substrate holds, and it is allowed to be rough.
If the round trips cannot be kept out of the spin, or the cold start is worse than assumed, say
so plainly — that finding is worth more than a working demo, and it is the one result that
would send the whole map back to the self-hosted path.

## Amended 2026-09-14 — build rules from the smartboard research

[Ticket 002](002-smartboard-substrate.md) settled how the display requirement is actually met,
and four of its findings are build constraints rather than decisions. None of them changes what
this prototype is for; all of them change how it is written.

- **Do not chase the Fullscreen API.** It is gated by Permissions Policy with a default allowlist
  of `'self'`, the frame is cross-origin, and Google documents it neither way. Use **F11 or a
  managed-Chrome desktop icon** (`default_launch_container: window`) — user-agent behaviour the
  sandbox provably cannot touch. One caveat: under F11 no `fullscreenchange` event fires and
  `fullscreenElement` stays `null`, so **never key layout off those**. If curiosity demands it,
  `document.fullscreenEnabled` in the console settles the question in thirty seconds after the
  first deploy.
- **Set the viewport server-side.** `<meta viewport>` written into the HTML file is silently
  discarded; it must be `.addMetaTag('viewport', …)` on the `HtmlOutput`.
- **Bind to Pointer Events, never Touch Events.** A smartboard is a touch device, and many
  browsers disable the Touch Events API on desktop devices even with touch screens. A wheel on
  `touchstart` can work under a mouse and do nothing under a finger on the board — the most
  likely way this port fails silently on the real hardware, and the reason the verification below
  has to happen on an actual smartboard rather than a laptop.
- **Deploy with `clasp redeploy <id>`, never bare `clasp deploy`**, which creates a new URL and
  leaves the old deployment serving stale code.

Blocked additionally on [the district web filter](010-district-web-filter.md): a page that cannot
load is an unrun prototype, not a failed one, and the difference decides the whole map.

## Built and deployed — 2026-09-16, half resolved

The port exists and is live on the recorded deployment, URL unchanged (version 4). What the agent
could settle alone is settled; what needs a room and a board is not, and this ticket stays open
until it is. **Nothing below is a measurement** — no visit has been made to the deployed page by
anyone yet.

**What was ported**, from `server/static/app.html` rather than `prototypes/pickerwhale.html` — the
server prototype is the later and richer of the two, and the wheel in it is the same wheel:

- the wheel, the pods, the reveal, the entry list and the back-row check panel, carried over
  with their comments intact, so the substrate is the only thing that differs between the runs;
- `Fixture.js`, seven Classes of synthetic F1 drivers — one Teacher's four classes, plus
  *Topics* (one entry is a whole sentence), *Awkward text* (accents, apostrophes, and several
  entries that collapse to the same "First L." label so the duplicate warning fires), and
  *Period 6*, empty;
- `doGet` inlining all seven into the page via `JSON.stringify(boot).replace(/</g,'\\u003c')`,
  2.1 KB of it.

**What was dropped, and why:** the `fetch` sync and sync badge (no API here); the Logbook
(Sessions live in the sheet — the next build ticket, and the one place a round trip is allowed);
the setup wizard and class creation (Classes arrive inlined); the sample-set chips (the inlined
Classes are the samples now); and `requestFullscreen()`, per this ticket's own amendment. Board
mode now hides the page's chrome and nothing else; **F11** is what fills the board, and the hint
line says so. Nothing keys layout off `fullscreenElement`.

**The load contract is instrumented rather than asserted.** The claim that a spin costs nothing is
checkable from the board with no laptop attached: every access to `google.script.run`, every
`fetch` and every `XHR` bumps a counter in the check panel, which is green at zero and red at
anything else. The Judge panel lists the hosts the page actually contacted, from resource timing,
and reports whether the `google.script.run` hook installed at all — a counter that silently failed
to install would be worse than no counter, so it says so instead of letting a zero stand for
something it never watched.

**Timing is reported honestly and incompletely.** The page shows Apps Script's own server time for
`doGet`, this frame's first byte and full receipt, and DOM-ready. It cannot see the wait on
`script.google.com` before the frame was requested — that is cross-origin, and it is exactly the
part a teacher experiences as "it hasn't opened yet". The readout names that exclusion rather than
quietly under-reporting the cold start, which is why the stopwatch below is not optional.

**Found in passing, fixed:** `include` was a plain global function from ticket 003, so any domain
account could have called `google.script.run.include('Styles')`. Under execute-as-deployer that is
a function running with the admin's authority, ungated — the exact shape the map's rule exists to
prevent. It only ever returned this project's own HTML, so nothing leaked. Renamed `include_`;
a trailing underscore makes a function uncallable from the client while leaving it visible to the
template engine.

**Verified without a browser:** both template branches render with no scriptlets left behind and
every inline script parses; the refusal branch contains **no data and no script at all** — a
refused visitor's page has the fixture absent, not hidden; and the manifest Google actually holds
was re-pulled after the push and still reads `USER_DEPLOYING` / `DOMAIN` with the two scopes
pinned.

**Known risk the port introduces:** the page loads webfonts from `fonts.googleapis.com`, a
**third** host beyond the two [ticket 010](010-district-web-filter.md) cleared. `display=swap` and
a real fallback stack mean a blocked or slow font host costs the wordmark rather than the app, and
the wheel re-measures itself once `document.fonts` settles either way — but it is untested against
the filter, and the Judge panel's host list is what will show it.

### What is left, and only the admin can do it

https://script.google.com/a/macros/example.org/s/DEPLOYMENT_ID/exec

1. **The cold one.** First open of the day on the board, from a standing start, timed with a
   phone. Then open it again straight after for the warm number. Several times across a day, since
   the figures this map inherited vary by time of day.
2. **Zero round trips.** Spin, spin again, mark someone out, switch Class, make pods, move a name
   between pods. Watch the counter. If it ever leaves zero, that is the finding.
3. **From the back row**, on the real panel, in both themes, with the lights as they actually are.
   The check panel predicts; the back row decides.
4. **With a finger, on the board** — not a mouse on a laptop. Two taps move a name between pods.
   This is the check that cannot be faked from a desk.
5. **The empty Class.** Open *Period 6* and see whether it reads as a state or as a fault.
6. **The Judge panel** (top right) has the numbers for 1, and the host list for the font risk.

## The admin's first look — 2026-09-16, deployed at version 5

The admin opened it and said *"great otherwise, time to build the wiring"*, with four changes. All four
are in and redeployed; the URL is unchanged.

- **The needle is a whale**, nose down — which for a whale is upside down, and that is the joke.
  The admin supplied a reference icon; it arrived as an image rather than a file, so the silhouette is
  redrawn as a path instead of embedded, which keeps it taking `--pointer` and the ground-coloured
  halo that stops it dissolving into a light wedge. Drop the real asset into the repo and it can
  be embedded instead.
- **Deep is the default ground**, set on the `<html>` element rather than by script so the board
  never flashes off-white first. Recorded on the naming ticket.
- **The slogan is "Epitomizing Ersatz Excellence."** Same ticket.
- **The empty Class read as a fault, not a state** — the hub badge sat on the middle of "Nothing
  in the water yet" and ate a word. The hub now hides when the wheel is empty. This was the one
  defect in the screenshot, and it was found by looking rather than by testing.

And the result screen, from a second pass:

- **"Put back" is now "Back on the wheel."** the admin: *"I don't know what put back means."* The
  naming rule working as intended.
- **"Done" is now "FINished"** — a pun on a tappable action, which the naming rule forbids, at
  the admin's direct request and recorded there as a knowing exception.
- **"Not here today" dropped to small text** below the buttons: an Absence is the rare move and
  should not compete with the three common ones.
- **"After a pick" moved out of the Settings drawer** onto the result screen beside it, as a text
  toggle that states what is happening — *"Picked names come off the wheel"* — and flips on tap.
  That is where a teacher is standing when the question comes up, rather than in a drawer they
  opened once in September.

**A build tool came out of this and is worth keeping:** `tools/render-page.js` renders `Index.html`
the way `doGet` would, so headless Chrome can screenshot the real page — including the result
screen, board mode and an empty Class — before anything is deployed. It caught the whale being
clipped off the top of the screen in board mode, which reading the CSS had not revealed; the fix
was to make the wheel size a variable and have the column reserve the overhang as padding. It is a
preview, not a test: the real iframe is cross-origin, differently sized, and behind the district
filter.

**Still unmeasured, and still what closes this ticket:** the cold-start timing, the round-trip
counter under real use, back-row legibility on the panel, and touch with a finger on the board.
