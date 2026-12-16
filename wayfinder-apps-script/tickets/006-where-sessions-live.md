---
id: 006
labels: [wayfinder:grilling]
state: closed
assignee: claude
blocked_by: [004]
---

# Where do saved sessions and pods live now?

## Question

The session model survives the substrate change —
**Teacher → Class → Entry, plus Session as a frozen snapshot** of entries and pods, named slots
where the same name overwrites, absence and elimination expiring daily off a stored timestamp
compared at read time. That model was confirmed against a built prototype rather than invented,
so it is not up for redesign. What is up for decision is **where it is stored**, because every
previous answer has been overtaken.

The route so far: SQLite on the box, then
one JSON blob per teacher, then
the browser's `localStorage` — and
now none of those exist. Three candidates, and they are not equivalent:

- **The teacher's own spreadsheet.** One more tab, script-owned. Everything in one file the
  teacher already has, portable, inspectable, and backed up by Drive for free. Costs a
  `google.script.run` round trip per save, and puts the app in the business of writing to a file
  a teacher is simultaneously editing — which [the spreadsheet contract](004-teacher-spreadsheet-contract.md)
  may already have ruled against.
- **`PropertiesService.getUserProperties()`.** Per-teacher, private to them, invisible in Drive,
  roughly 500KB. Almost exactly the shape of the blob decision, with identity solving "which
  teacher" for free. But it is invisible: nothing to inspect, nothing to hand back, and no
  obvious recovery if it is lost.
- **`localStorage`,** as ticket 020 decided. Survives with zero server cost and zero round trips,
  but dies with "clear browsing data" and does not follow a teacher between devices — and the
  reason 020 accepted that (*"teachers carry their own laptops"*) is still true.

**What this ticket has to decide**, beyond picking one:

- **Does a session need to survive a device change?** 020 said no because the laptop is personal.
  If that still holds, the cheapest answer wins.
- **The daily-expiry mechanism** was designed as a timestamp compared at read time, specifically
  so nothing scheduled could fail. Confirm that still works wherever the data lands — Apps Script
  triggers exist but adopting one would reintroduce exactly what 010 avoided.
- **Whether the ~730-session ceiling** measured in 013 has any analogue here, or dies with the
  `MAX_BODY` limit that produced it.

Consult `grilling` and `domain-modeling`. Do not relitigate the model itself.

## Amended 2026-09-14 — this is now a consent-screen decision too

[The execute-as research](001-execute-as-user-and-consent.md) found that
`SpreadsheetApp.openById()` requires the **Sensitive** `auth/spreadsheets` scope, whose consent
text is *"See, edit, create, and delete **all** your Google Sheets spreadsheets."*

If the app **never writes** to a teacher's file, it can pin `spreadsheets.readonly` instead —
*"See all your…"* — which removes the four most alarming words from the screen every teacher
sees, at no cost. Choosing the teacher's spreadsheet as the home for sessions and pods therefore
spends something that the other two candidates do not, and the price is paid by every teacher at
authorisation rather than by the app at runtime.

Weigh that alongside the round-trip cost already listed. It does not decide the ticket on its
own — a session that survives a device change may well be worth the scarier string — but it must
not be discovered after [the consent fork](009-consent-screen-and-cloud-project.md) is settled.

## Corrected 2026-09-14 — ignore the consent argument above

The amendment above is **wrong as of the same day it was written**. It argued that keeping the
app read-only would let it pin `spreadsheets.readonly` and soften the Teacher's consent screen.
[004](004-teacher-spreadsheet-contract.md) then flipped the deployment to execute-as-the admin, and
**Teachers no longer see a consent screen at all**, so there is nothing to soften. Scope choice
now affects only the admin's one-time authorisation.

That removes a reason to avoid writing, and the ticket's three candidates change standing
accordingly:

- **The Teacher's own spreadsheet** — now the front-runner rather than the expensive option. The
  app already writes there, it is the only candidate that survives a device change, and Drive
  backs it up for free.
- **`PropertiesService`** — still viable, still invisible, and "invisible" is worse than it was:
  The admin can no longer inspect a Teacher's state when helping them, which is a thing the admin has said they
  want to do.
- **`localStorage`** — weakest now. Teachers have no other copy of their data, so losing it to
  "clear browsing data" means losing the Class outright rather than losing a cache of it.

Still genuinely open: whether a Session must survive a device change, and whether a Class's
identity being its **sheet tab name** means a rename orphans its saved state — which
[004](004-teacher-spreadsheet-contract.md) raised and deliberately left here.

## Resolution — 2026-09-14

**The spreadsheet is the single source of truth; `localStorage` keeps exactly one thing, and the
two hold disjoint data so nothing is ever reconciled.**

The three-way choice did not survive contact with the facts. It collapsed into a two-store split
along the line of *what expires tonight* versus *what must outlive the year*.

### The shape

| | |
|---|---|
| Entries, Sessions, Pods | **The Class's own sheet tab**, in the admin-owned per-Teacher file from [004](004-teacher-spreadsheet-contract.md). Column A stays Entries verbatim as 004 specified; Session state lives out in columns beside it |
| Session layout | **One Session per row** — column C the Session name in plain text, column D its JSON |
| Picked and Absence | **`localStorage`, and nothing else lives there.** Never written to the sheet |
| Class identity | **The sheet tab's permanent `getSheetId()`**, not its name |
| Session ceiling | **100 per Class**, refused with a message at the limit |
| Entry writes | **Autosaved on a debounce** |
| Session writes | **Only when the Teacher asks** |
| Write failure | A persistent, unobtrusive **"not saved" marker** — never a modal, never a silent retry |

### `PropertiesService` was not rejected, it was disqualified

The ticket had it as viable-but-invisible. It is worse than that: **under
`executeAs: USER_DEPLOYING` the User property store is keyed to the *effective* user, who is
always the admin** — so all forty Teachers would share one store rather than getting forty private
ones. It is not per-Teacher storage on this deployment at all.

This is tagged **INFERRED at high confidence, not DOCUMENTED** — Google never states the
interaction in one sentence. The chain: the `PropertiesService` reference describes
`getUserProperties()` as scoping to "the current **or effective** user", treating the two as
interchangeable; the older `UserProperties` page keys the store to the identity the script is
*running* under; and the web-app guide says `USER_DEPLOYING` "always executes as you, the owner
of the script, no matter who accesses the web app."

Worth naming the failure mode, because it is the nastiest kind: **this would have passed every
test the admin ran alone.** One person testing sees one store behaving perfectly. It breaks only when
a second Teacher uses it, and it breaks as silent cross-contamination rather than an error.
`CacheService.getUserCache()` carries the identical flaw for the identical reason, so it is out
on the same grounds — recorded here because it is the obvious thing to reach for next.

Full findings: [research/006-session-storage.md](../research/006-session-storage.md).

### One device, so the device-change question dissolved

The admin: *"assume they only use the laptop with the board plugged in as a display."* The smartboard
is a **display, not a computer** — one browser, one profile, one `localStorage`. So 020's
reasoning survives the substrate change intact, and the ticket's own first question needed no
engineering at all.

This is the answer that made the split possible. Had the board been its own PC, every lesson
would be a device change and `localStorage` could hold nothing, forcing Picked and Absence into
the sheet and a round trip onto every Spin — which the load contract forbids.

### Why `localStorage` gets exactly one job

**Picked and Absence have nowhere else to go.** The sheet is wrong for them: writing on every
Spin violates the load contract's *pay the round trip on save, never on use*. Memory alone is
wrong too — an accidental reload mid-lesson resets the Round and the wheel re-picks a child who
already had a turn, which is precisely the unfairness the Round exists to prevent and exactly the
kind children notice and say so about.

The discipline that makes this safe is that **the two stores overlap in nothing.** A cache
mirroring the sheet would reintroduce the two-writer reconciliation problem the Session model was
built to avoid, and CONTEXT.md's *"there is no reconciliation anywhere"* would become false. Here
it stays true by construction: the sheet never holds Picked or Absence, the browser never holds
an Entry or a Session.

**The daily-expiry mechanism survives unchanged**, which the ticket asked to confirm. A stored
timestamp compared at read time works in `localStorage` exactly as it worked in SQLite —
arguably better, since the comparison now happens in the browser with no server involved at all.
No Apps Script trigger is adopted, so 010's rule
holds: nothing is scheduled, so nothing scheduled can fail.

**The price, stated rather than buried:** Picked and Absence are the one thing the admin cannot see
when helping a Teacher, and the one thing Drive does not back up. Accepted without argument
because both expire within a day by design — there is no state worth recovering.

### Class identity is the sheet id, and that was nearly free

004 made a Class's tab name its identity and left the consequence here. Renaming `Period 3` to
`Period 3 Math` would have orphaned its Sessions **silently** — no error, nothing broken from the
code's point of view, the Pods simply gone.

Every sheet tab already carries a permanent numeric `getSheetId()` that survives renames, so the
Class gets a stable identity nobody has to mint, store, or keep unique. The tab name reverts to
being a *label*, which is what CONTEXT.md says a Class name is, and renames become a non-event.
Written to [CONTEXT.md](../../CONTEXT.md): *a Class's name is a label, not its identity.*

It also quietly softens 004's knowingly-accepted cost. Class names are still constrained by
Sheets tab rules, but a Teacher who picks a bad name and fixes it later now loses nothing.

### Why one Session per row, not one blob

A measurement, not a preference. A Class of 25 Entries plus its Pods is roughly **800–1500
characters of JSON**, so 100 Sessions is **80,000–150,000 characters** against a per-cell ceiling
documented at 50,000. A single blob would have worked with three Sessions in testing and failed
at an unpredictable point months in, mid-lesson.

Rows also make the ceiling boring: 100 rows is nothing to a sheet, where 013's `MAX_BODY`
analogue simply does not exist. The admin: *"limit sessions to 100 or something, not a concern."*
At the limit, **refused with a message naming it** — following 004's precedent that a constraint
is reported, never silently worked around.

Column C carries the Session name in plain text beside the JSON so the admin can read *"Lab pairs,
Reading groups, Field trip"* at a glance. One column, bought for the same reason 004 bought the
scannable tab strip.

### Writes: the asymmetry is deliberate

**Entries autosave; Sessions do not.** Entries are the single irreplaceable thing in the system —
a Teacher typed 26 names once a year and nothing regenerates them — and an explicit save button
is a thing people forget. A Session is by definition a deliberate named act, and autosaving
snapshots would fill the slots with junk nobody chose to keep.

**Failure is loud but small.** Every Teacher's writes pool against the admin's quota under
execute-as-me, and 004 established that a displaced Session Claim is discovered rather than
announced, so a save genuinely can fail mid-lesson. A modal error in front of 25 children is bad;
failing quietly is worse, because a Teacher believes a Class is saved when it is not and finds
out in September. So: a persistent unobtrusive *"not saved"* marker that does not clear until a
write actually succeeds, and no silent retry-forever.

### Implementation notes for whoever builds this

- Key `localStorage` by **Teacher email plus Class sheet id**, not sheet id alone. One device
  today, but a shared or reimaged laptop costs nothing to survive and the key is free.
- Nothing here needs a `DriveApp` call, so the map's standing scope warning is unaffected.
