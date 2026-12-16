---
id: 009
labels: [wayfinder:grilling]
state: closed
assignee:
blocked_by: [008]
---

# The consent screen a teacher sees, and the Cloud project that decides it

## Question

Graduated from [the execute-as research](001-execute-as-user-and-consent.md), which confirmed
the isolation the map wanted but priced it: **the bill is the consent screen, and it is bigger
than charting assumed.** This is a *decide early or never* fork, because switching an Apps Script
project between Cloud projects later forces **every teacher to re-authorise**.

**The problem in one line.** `SpreadsheetApp.openById()` requires the **Sensitive** scope
`auth/spreadsheets`, whose user-facing text is *"See, edit, create, and delete **all** your
Google Sheets spreadsheets."* A teacher reads that, about all their spreadsheets, in order to
open **one file they already own**. `DriveApp.getFileById()` is strictly worse — it escalates to
the **Restricted** `drive` scopes. `drive.file`, the scope that would say only "the files you
pick", is not offered by the built-in Sheets or Drive services at all, and `@OnlyCurrentDoc`
cannot apply to a standalone app that opens a file by ID.

**The fork:**

- **(a) Default Cloud project, Sensitive scope.** What the map assumed. Ships immediately, no
  Cloud console work, no verification. Costs a frightening consent string shown to every teacher
  once, which is a rollout and trust problem rather than a technical one.
- **(b) Standard Cloud project + the Google Picker, `drive.file`.** The only documented route to
  a consent string a teacher would read without flinching. Costs a standard Cloud project owned
  by the district, an OAuth consent screen to configure, and a Picker flow where the teacher chooses their
  own file once. The research flagged this as **assembled from documented pieces but never
  verified end to end** — a candidate, not a finding.

**What this ticket has to decide, beyond (a) or (b):**

- **The student problem, which is worse than the map recorded.** The manifest's `access` enum has
  exactly four values and **none of them is a Google Group**, so the realistic audience is
  `DOMAIN` — every student included. Under execute-as-accessing-user, a student who reaches the
  URL is shown **a consent screen asking a student account to grant the Sensitive Sheets scope**,
  *before* `doGet` runs. A `GroupsApp` check inside the code cannot prevent that, because consent
  precedes execution — and adding it puts `auth/groups` on every teacher's screen too. So: is a
  student seeing that screen acceptable, does the audience need to be `ANYONE_WITH_GOOGLE` with a
  gate, or does this reopen execute-as entirely?
- **Whether read-only is available.** If the app never writes to the teacher's file, it can pin
  `spreadsheets.readonly` — *"See all your…"* instead of *"See, edit, create, and delete all
  your…"*. That is a free improvement to the scariest words on the screen, and it is decided by
  [where sessions live](006-where-sessions-live.md) and
  [the spreadsheet contract](004-teacher-spreadsheet-contract.md). Those two tickets are now
  partly consent decisions, not only storage ones.
- **What the invitation says.** Whichever fork wins, a teacher meets an OAuth screen. Telling
  them what to expect beforehand is cheaper than answering the same question forty times.

Blocked on [the Admin console check](008-workspace-admin-api-controls.md), because if the district blocks
unconfigured third-party apps then (b) may not be a preference but a requirement.

Consult `grilling`. Read the research file before deciding: `../research/001-execute-as-user.md`.

## Amended 2026-09-14 — the in-app gate is decided; the consent half is not

The admin, 2026-09-14: *"can we gate it so that only users with an email address that does not end
with two digits but DOES end with @example.org can run it? even if that's after the app loads"*

**Yes, and it is the right shape.** It is also exactly where
[001](001-execute-as-user-and-consent.md) landed from the other direction — with no Group value
in the manifest's `access` enum, *narrowing to teachers must be done in code*. This is cheaper
than the `GroupsApp` route, which would have put `auth/groups` on every teacher's consent screen
to answer the same question.

**Decided: the app gates on the accessing user's email.** Allow only addresses on `@example.org`
whose local part does **not** end in two digits, the district's student convention. Read the address with
`Session.getEffectiveUser().getEmail()` — **not** `getActiveUser()`, which depends on
domain-visibility rules and is the call LoanerApp never verified; under execute-as-accessing-user the
effective user *is* the accessing user. Confirm that on the first deploy rather than assuming it;
it is a thirty-second check.

**This is a control, not a deterrent** — and that is a real difference from the old effort's
OS check, which was knowingly spoofable.
Nobody can change their own Google account address.

**What it does not buy, and this ticket still has to answer:**

- **It cannot run before consent.** `doGet` executes only *after* the user has accepted the
  Sensitive Sheets scope, so a student is still shown *"See, edit, create, and delete all your
  Google Sheets spreadsheets"* on a student account. The gate stops them **using** PickerWhale;
  it does not stop them being **asked**. That was this ticket's central problem and it survives.
- **The isolation was already structural anyway.** Under execute-as-accessing-user a student who
  got all the way in could only ever open their own Drive, never a teacher's class. So the gate
  buys tidiness and support load, not data protection. Worth having; not load-bearing.

**Failure modes, which are asymmetric and must be handled deliberately:**

- **False allow** — a student whose address does not end in two digits: a transfer, a legacy
  account, a name collision resolved some other way. They pass.
- **False deny** — any staff or role account whose local part *does* end in two digits
  (`library01@`, a name carrying a numeric suffix). They are locked out, and it will read as a
  bug rather than as policy. **Fail closed, but name the admin in the message**, so the first person it
  bites can find a human in one step instead of filing a ticket.
- **Brittleness.** If the district ever changes the student address format, the gate silently inverts and
  nothing announces it. This belongs in a code comment at the gate itself, not only here.

**Possibly superseded before it is built** — see [008](008-workspace-admin-api-controls.md): if
Workspace app access control can be scoped to an organisational unit, students can be stopped
*at the door*, before consent, which is strictly better. Unverified. If it works, keep both:
admin scoping at the door, the email gate as defence in depth.

## Resolution — 2026-09-14

**The fork dissolved rather than being chosen.** This ticket existed to pick between a default
Cloud project with a frightening consent string and a standard Cloud project with the Picker and
`drive.file` to soften it. The admin asked a better question mid-grilling on
[004](004-teacher-spreadsheet-contract.md): *"can we avoid the scary consent screen by having a
central app write change, or centralize all classes to tabs within a sheet that the teachers
don't need any direct access to anyway?"*

**Yes.** Deploying `executeAs: USER_DEPLOYING` means a Teacher's account never touches Sheets —
no Drive share, no file in their Drive, nothing to authorise — so **there is no consent screen to
choose the wording of.** The default Cloud project is fine, the Picker is unnecessary, and the
re-authorisation trap that made this decide-early-or-never is gone with it.

Settled, so nothing downstream need revisit:

| | |
|---|---|
| Cloud project | **Default.** The only reason to want a standard one was the consent string |
| Audience | **`DOMAIN`.** Still the only sensible value — `ANYONE_WITH_GOOGLE` is wider, and the enum has no Group. Students can still reach the URL; the gate is what stops them |
| The gate | `@example.org` addresses whose local part does **not** end in two digits. **Fail closed.** On **every server function**, not only `doGet` — under execute-as-me an ungated function runs with the admin's authority |
| Blocked user | A readable message naming the admin, not a raw 403, and it must not reveal whether anything valid exists behind it |

**What this ticket got wrong while it was open, corrected on [004](004-teacher-spreadsheet-contract.md):**
it recorded the gate as buying *"tidiness and support load, not data protection"* because
isolation was structural. Under execute-as-me that is **false** — isolation is now code-enforced,
and the gate is the primary access control. The same flip makes
`Session.getActiveUser().getEmail()` load-bearing, which is
[013](013-verify-getactiveuser.md) and is worth settling before anything is built on it.

The consent screen is not softened here. It is **deleted**, for Teachers. The admin still authorises
once, as the deployer, which is what [008](008-workspace-admin-api-controls.md) now exists to
protect.
