---
id: 016
labels: [wayfinder:grilling]
state: closed
assignee: claude
blocked_by: [015]
---

# How does the web app find a Teacher's spreadsheet?

## Question

`classesFor_(email)` returns a fixture. To return real Classes it has to turn an email address
into a spreadsheet, and the constraint that shapes the whole answer is one the map already
fixed: **the web app must never call `DriveApp`.** One such call silently upgrades the project
from the Sensitive `spreadsheets` scope to the Restricted `drive` scopes, and nothing warns you.

So the app cannot search Drive for a Teacher's file. It can only open things **by id**, which
`SpreadsheetApp.openById()` does inside the scope already pinned. That means the mapping has to
arrive from somewhere, and this ticket decides where.

## What has to be settled

- **How the control spreadsheet's id reaches the web app.** It is created by a different Apps
  Script project, so the two cannot share `ScriptProperties`. A constant in `Code.js`, a script
  property set by hand once, or something else — and the id is not a secret, but it is the one
  piece of configuration that cannot be discovered.
- **Whether the control sheet is read on every page load.** Two `openById` calls before `doGet`
  can return is server time on the exact path ticket 005 is trying to measure. `CacheService`
  makes the second load cheap; it also introduces a stale window when a Teacher is provisioned
  or moved. How long, and what invalidates it.
- **What a staff address with no provisioned file sees.** The gate lets in any non-student
  `@example.org` address, which is a larger set than the provisioned Teachers. The app cannot
  create the file itself — that needs Drive — so this is a real state with no self-service exit.
  A clear "ask the admin" card, or something better.
- **What a broken mapping does.** Provisioning writes each Teacher's address into their file's
  developer metadata precisely so a shifted control-sheet row can be detected. The web app should
  make the same check before it shows anyone a Class list, and **fail closed**: showing a Teacher
  someone else's Classes is the worst outcome this project has.

## Why this is a decision and not just typing

Each of the four above has a cheap wrong answer that works on the admin's account and fails on the
fortieth Teacher, in September, in front of a class — a cached mapping that never expires, a
missing file that renders as an empty Class list rather than an explanation, a metadata check
skipped because it costs a read. The build ticket underneath this one should be typing.

## Resolution — 2026-09-16

**The mapping arrives from the control sheet, cached and self-healing, and a Teacher with no
file provisions themselves — by being queued, because the app is not allowed to do it directly.**

The four things, in the order the ticket asked them.

### The control spreadsheet's id is a constant in `Code.js`

`var CONTROL_ID = '…'`, not a Script Property. The id is not a secret, there is exactly one of
these forever, and the deciding argument is what each option does when it goes wrong. A property
that gets wiped is a value nobody can restore from anywhere, because nothing records what it
should have been; a constant that is wrong is a redeploy. It is written on
[015](015-run-provisioning.md) as well, since a value that lives in only one place lives nowhere.

### The control sheet is **not** read on every load

`CacheService.getScriptCache()`, key `pw.file.<email>`, six hours. Script cache and not user
cache: under `USER_DEPLOYING` the User store keys to the **effective** user, so all forty
Teachers would share the admin's one store — [006](006-where-sessions-live.md) disqualified it on
exactly those grounds and the same reasoning applies here. The address goes in the key instead.

So the common load is **one** `openById` (the Teacher's file) and a cold one is **two**.

The stale window the ticket worried about turns out to be almost empty, and what remains closes
itself:

- A **newly provisioned** Teacher is never stale, because they were never cached. A miss reads
  the control sheet, so provisioning is visible on the next page load, not in six hours.
- A **changed** mapping is caught for free by a check that has to happen anyway. A cached id
  whose file will not open, or whose developer metadata names somebody else, is dropped from the
  cache and looked up again from the control sheet.

Nothing therefore has to remember to invalidate anything, which is the property worth having:
**a cache with a manual invalidation step is a cache that is stale the one time it matters.**

### A staff address with no file is queued, and provisions itself within five minutes

This is the answer that changed during the ticket. The admin asked the obvious question — *"can it
automatically establish a sheet for them in the same PickerWhale folder that I own?"* — and the
literal answer is no: `SpreadsheetApp.create()` needs only the Sensitive `spreadsheets` scope,
but the new file lands in the root of My Drive, and **moving it into the PickerWhale folder needs
`DriveApp`**, which is the one call this project must never make.

So the work splits along exactly that scope boundary, and self-service survives:

1. The web app writes the address into **column A of the control sheet** — a write the
   `spreadsheets` scope already covers — and shows a *"Setting up PickerWhale for you"* card with
   a **Check again** button.
2. The provisioning project, which is allowed Drive, runs `provisionTeacherFiles` on a
   **five-minute time-driven trigger** (`provisioning/Trigger.js`, installed once by running
   `installProvisioningTrigger`). It creates the file in the right folder, tags it, and fills in
   columns B–E.
3. The Teacher reloads into a working app.

Five minutes rather than one: a Teacher meeting this path is opening PickerWhale for the first
time and is being told what is happening, so the wait costs nothing, while a once-a-minute
trigger spends about twenty-five minutes of the account's daily script runtime doing nothing on
almost every run. The admin can still run provisioning by hand and skip the wait entirely.

**What the web app is trusted with, stated precisely**, because this is the first write it has
ever made: column A of a **new** row, with an address that came from `currentTeacher_()` and
never from anything a visitor typed, under a `LockService` lock, after re-reading to confirm the
address is not already there. It never touches columns B–E, which are the mapping itself. The
worst a bug here can do is add a row. A failed append is **silent** on purpose — the Teacher is
already looking at an accurate, reassuring card, and replacing it with an alarming one over
something the next page load retries would be a worse outcome than the failure.

### A broken mapping stops the app, and says so

`openVerified_()` reads the `pickerwhale.teacher` developer metadata that provisioning writes,
and refuses unless it matches the address the gate admitted. Three distinct refusals, each with
its own card copy: the file did not open, the file carries no owner tag, the file belongs to
somebody else.

The ticket called this the most expensive mistake the project could make and it is — so it is
checked on **every** load including cache hits, which costs one call on a spreadsheet that has to
be opened anyway. **An empty Class list would be the dangerous version of this**: it looks like a
Teacher who has not built a Class yet, and a Teacher would believe it. Every uncertain path ends
on a card instead.

## One thing the ticket did not ask and needed

**What counts as a Group.** A freshly provisioned file has one blank sheet that Sheets named, and
[015](015-run-provisioning.md) deliberately leaves it alone rather than guessing a Class name. If
the read treated every tab as a Group, every new Teacher would open the app to a Class called
`Sheet1`.

The rule: **a tab with no `pickerwhale.kind` metadata and no Entries is not a Group.** Every tab
the app itself creates carries the kind, so "untagged and empty" is unambiguous — an empty Class
a Teacher made is tagged and survives, and only the factory sheet is skipped. This does not
contradict [004](004-teacher-spreadsheet-contract.md)'s *absent means `class`*: a tab with
Entries and no kind is still a Class, as 004 says.

## Not settled here

The whole of this is **written and pushed, and has never run against a real spreadsheet**,
because [015](015-run-provisioning.md) has not been run — so `CONTROL_ID` is still empty and the
deployment has deliberately **not** been updated. Every claim above about what happens on a load
is a claim about code, not an observation. [017](017-read-real-classes.md) stays open until a
real read is seen.
