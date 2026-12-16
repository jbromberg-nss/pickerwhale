---
id: 010
labels: [wayfinder:task]
state: closed
assignee: admin
blocked_by: []
---

# Do both Apps Script hosts pass the district web filter?

## Question

Graduated from [the smartboard research](002-smartboard-substrate.md), which nobody asked for and
which is the kind of thing that is obvious in hindsight and invisible in advance. HITL: it needs
district IT and the filter console, not a probe.

**An Apps Script web app depends on two hosts, not one.** A teacher's bookmark hits
`script.google.com/…/exec`, which 302s to `script.googleusercontent.com`, where the page content
actually lives. **If one passes the filter and the other does not, PickerWhale loads a frame and
the wheel never appears** — which a teacher reports as "the app is broken", not as "a site is
blocked", and which nobody debugging the code will find.

This is not hypothetical here. Research probes from the admin's workstation were intercepted by the
district's TLS-inspecting filter, which 302'd to `web-filter.example` and then
to an Azure SSO login — so the filter is live on this network and does rewrite Google traffic.

**What to confirm, with district IT:**

- That **both** `script.google.com` **and** `script.googleusercontent.com` are allowed, on the
  **student** policy as well as the staff one, since classroom PCs and smartboards may not carry
  a teacher's profile.
- Whether the web filter's TLS inspection breaks anything about the frame in practice — the cheapest
  test is to open the real deployment on a real classroom smartboard once
  [the prototype](005-port-wheel-and-pods.md) exists.
- Whether the answer differs by network segment. The previous effort learned the hard way that
  this district's segments do not behave alike, and a filter policy bound to a subnet would do
  the same thing again.

**Why it blocks the prototype.** [005](005-port-wheel-and-pods.md) has to be *looked at* on the
real hardware to answer what it is for. A page that cannot load is not a failed prototype, it is
an unrun one — and mistaking the first for the second would send the whole map back to the
self-hosted path for the wrong reason.

## Resolution — 2026-09-14

**Both hosts pass.** The admin: *"hosts pass filter."* `script.google.com` and
`script.googleusercontent.com` are both allowed, so the split-host failure this ticket was
written to catch — a page that loads a frame while the wheel never appears, reported as "the app
is broken" rather than "a site is blocked" — will not happen.

This unblocks [the wheel and pods port](005-port-wheel-and-pods.md) from the filter side: a
prototype that fails on the board will be failing for a reason worth reading, not because the
page could not load. That distinction was the whole point of asking.

**Two parts of the question are answered by observation, not by this ticket, and are better left
that way:**

- **Whether the web filter's TLS inspection breaks the frame in practice.** The filter is live on this
  network and provably does rewrite Google traffic — it intercepted this map's research probes
  and served an Azure SSO page. "Allowed" and "passes through unmangled" are not the same claim.
  The cheapest test remains the one this ticket named: open the real deployment on a real
  classroom smartboard once [005](005-port-wheel-and-pods.md) exists.
- **Whether the answer differs by network segment or by student policy.** The previous effort
  learned the hard way that this district's segments do not behave alike. Under
  [004](004-teacher-spreadsheet-contract.md) students are not expected to load the app at all, so
  the student policy matters less than when this was written — but a smartboard that does not
  carry a Teacher's profile is still worth noticing on the first real-hardware run.

Neither is left as an open question: they are things the first smartboard test will show, and
recording them here means whoever runs it knows to look.
