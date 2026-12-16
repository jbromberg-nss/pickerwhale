---
id: 020
labels: [wayfinder:grilling]
state: closed
assignee: claude
blocked_by: []
---

# Going to production: what the handover consists of, and what happens to clasp

## Question

The admin arrived with two questions in one breath — *"any way to speed up new teacher accounts from
the five minute thing? and I'm about to put into production, do I just log you out of clasp?"* —
and they turn out to be the same question asked from two sides. Both are about the moment
PickerWhale stops being a thing the admin loads and starts being a thing teachers load.

The map recorded that **nothing blocks handing teachers the URL**. It did not record what handing
them the URL *consists of*, and the two things that change at that moment are the two the admin named.

### What has to be settled

- **Whether the five-minute wait is a problem to engineer away or a path to avoid.**
  [016](016-find-the-teacher-file.md) chose a five-minute trigger over a one-minute one on a
  runtime-cost argument, and designed a card to make the wait legible. But the wait only exists
  for a Teacher with no file, and whether anybody meets that path at all is a rollout decision,
  not a code one.
- **Who is on the list**, given that the gate admits every non-student `@example.org` address,
  which is a far larger set than the people who will ever open PickerWhale.
- **What the invitation is.** *Rollout and teacher-facing docs* has sat in the map's
  **Not yet specified** since charting. This is the moment it either graduates or is ruled out.
- **What happens to the `clasp` session.** The question sounds like hygiene and is not. `clasp`
  can push arbitrary code into the **provisioning** project, and that project holds the full
  `drive` scope and runs as the admin — so a live `clasp` session is not deploy access to PickerWhale,
  it is a path to everything in the admin's Drive. From the moment Teachers start typing, that
  includes real student names, which is the one hard constraint this map has carried from the
  start and has so far held by convention alone.

## Resolution — 2026-09-17

**Nobody who gets the link ever waits, the link is the whole rollout, and `clasp` becomes
session-scoped rather than standing.**

### The five minutes is avoided, not shortened

The admin types a **small named set of addresses** into column A of **PickerWhale Control** by hand and
runs `provisionTeacherFiles` once. Every Teacher who receives the link therefore already has a
file, and the pending card is not on their path at all. No trigger interval changes, no new
scopes, no code.

The options that were passed over, and why:

- **A one-minute trigger** shortens the wait for people who mostly do not exist. It was already
  priced on [016](016-find-the-teacher-file.md) at roughly twenty-five minutes of daily script
  runtime spent on empty runs, and it buys, at best, fifty-nine fewer seconds for a Teacher who
  is opening the app for the first time and not mid-lesson.
- **A synchronous call from the web app to the provisioning project** — deploying provisioning as
  its own web app and reaching it over `UrlFetchApp` — genuinely removes the wait entirely, and
  does so without breaching the `DriveApp` rule, since `script.external_request` is not a Drive
  scope. It was rejected on blast radius: it means a second deployment, a shared secret, and an
  endpoint that creates Drive files as the admin, standing permanently, to spare a handful of people a
  few minutes once each. The scope boundary the two-project split exists to enforce would be
  bridged by a network call, which is a worse property than the one it buys.
- **Provisioning every staff address** was rejected for the opposite reason to the above: it is
  free of engineering and expensive in noise. Dozens of spreadsheets for people who will never
  know PickerWhale exists, sitting in the control sheet the admin reads by eye, and in the folder
  `auditTeacherFiles` is meant to make legible at the start of a year.

**The self-service queue stays.** Pre-provisioning removes the wait for the named set; it does not
remove the path, and should not. A staff address outside the set that tries the link still gets
queued and still provisions itself within five minutes, which is the correct behaviour for the
one case it now serves: somebody the admin did not anticipate, arriving out of the blue.

### The card that serves that path has to recover by itself

Which is the one thing this ticket found that the admin did not ask for. The pending card currently
tells a Teacher to come back in about five minutes and reload. That instruction is accurate and it
is handed to the person least equipped to act on it, at their first ever contact with the app.

Decided: **the card polls and swaps itself for the working app when the file appears, and gives up
after about three minutes onto a card that names the admin.** The give-up matters more than the poll.
`Trigger.js` already warns that a missing time-driven trigger is invisible — *"self-service
quietly stops working while everything still looks correct"* — and an endless spinner is precisely
the surface that would keep it invisible, while telling a lie to somebody standing in front of a
class. Ticketed as [021](021-pending-card-recovers.md); not a blocker on production, because
nobody on the named list can reach it.

### There is no invitation email

The admin: *"no invitation email, just give me a link to share."*

So **Rollout and teacher-facing docs is ruled out of scope**, not deferred. The reasoning is
the admin's and it holds: the admin knows these teachers, the set is small enough to type by hand, and the app
was built so that every uncertain path ends on a card that explains itself and names the admin. A
document explaining an app that explains itself, written for a dozen colleagues in the same
building, is work the product has already done.

The link is:

`https://script.google.com/a/macros/example.org/s/DEPLOYMENT_ID/exec`

Recorded on [003](003-project-and-clasp-path.md) as well, which stays the canonical place for it.

### `clasp` logs out at go-live and back in per work session

**the admin runs `clasp logout` when the link goes out, and `clasp login` only when a change is wanted
shipped.**

What this actually buys, stated precisely, because "log out for safety" is the kind of reasoning
that sounds right and often is not:

The hard constraint has always been that Claude may not see real student data. Until today that
was held by nothing but the instruction itself — `~/.clasprc.json` held a refresh token, `clasp`
could push code into a project with full `drive` scope running as the admin, and the only thing between
that and a Teacher's Class list was that nobody did it. Logging out converts the constraint from a
promise into a mechanism, and does it without inventing anything: the mechanism is that the
credential is absent.

It is also true independent of Claude. A standing refresh token to a district IT account's Drive,
sitting in a WSL home directory on a workstation, is a credential somebody could find. Removing it
between work sessions is ordinary hygiene that happens to also solve this.

**The price, named honestly:** every future fix needs an interactive browser login before it can
ship. That is real friction, and it is paid at exactly the moment the admin is already sitting at the
machine wanting a change made, which is why it is affordable. The alternative considered —
logging out permanently and pasting code into the Apps Script editor by hand — was rejected as
making a Tuesday-morning bug fix meaningfully harder for a marginal gain over session-scoped
login.

**Ordering matters and is easy to get wrong.** `clasp` is how anything ships, so anything that
should be in production ought to ship *before* the logout, not after. This session's one piece of
work — [021](021-pending-card-recovers.md) — is deliberately the last thing that needs it.

### Three things that are *not* changed by any of this

- **The provisioning trigger stays installed.** It runs as the admin with full `drive` scope every five
  minutes, and `clasp logout` does not touch it — a time-driven trigger is server-side and belongs
  to the project, not to any local credential. It is what makes the self-service path work, so
  removing it would undo the decision above.
- **No Teacher authorises anything**, still. Execute-as-deployer means the consent screen does not
  exist for them, so the map's charting-era note about *staggering invitations* against an
  authorisation rate limit no longer applies to this design and should not be acted on.
