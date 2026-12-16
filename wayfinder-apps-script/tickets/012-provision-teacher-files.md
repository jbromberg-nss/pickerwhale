---
id: 012
labels: [wayfinder:task]
state: closed
assignee: claude
blocked_by: [004]
---

# Automate creating the per-Teacher files

## Question

Nothing to decide — [the spreadsheet contract](004-teacher-spreadsheet-contract.md) settled the
shape. The admin asked for the manual part to be automated: *"I guess pre-create, maybe help me
automate that where possible."*

**This is much simpler than it was an hour ago.** Under the old accessing-user design, each file
had to be created *and shared* to its Teacher, and sharing needed a Drive scope that worsened
every Teacher's consent screen. Under `USER_DEPLOYING` **Teachers get no Drive access at all**,
so there is nothing to share. The job reduces to: make a file per Teacher in the admin's folder, name
it, and record which address it belongs to.

**The work:**

- A script **the admin runs as himself** — not part of the Teacher-facing web app, so its scopes never
  reach a Teacher's consent screen and can be as broad as convenient.
- Input is the list of Teacher addresses the admin is maintaining anyway to decide who gets a link.
- For each: create a spreadsheet in the PickerWhale folder, named so a human scanning the folder
  can tell whose it is.
- Record the mapping from Teacher address to file id somewhere the app reads. **Where that
  mapping lives is the one real question** — a control spreadsheet in the same folder is the
  obvious answer and keeps everything inspectable, but `ScriptProperties` is faster and
  invisible. Prefer the inspectable one: the admin is the person who will debug this at 8am.
- **Idempotent.** Running it twice must not create a second file for anyone. Match on the
  recorded address, not on the file name.
- Handle the Teacher who joins in March: the same script, run again, creates only what is
  missing.

**Things to get right:**

- **Never share the folder itself**, only ever files, and under this design not even those. A
  folder shared to Teachers exposes every Teacher's file to every Teacher — the failure this
  whole structure exists to prevent.
- **What happens when a Teacher leaves.** The admin owns the files, so nothing evaporates, but a
  departed Teacher's file becomes clutter that still contains student names. Removing it is a
  deliberate act; the script should make it easy to find, not do it automatically.
- Do not put real names in anything committed to this repo. The script takes a list at runtime;
  it does not carry one.

## Sharpened 2026-09-14 — the admin specified the input

The admin: *"I'd like to automate the per teacher files based on an importable firstname/lastname list
as a simple 'add if they don't exist already'."*

**The add-if-missing half is confirmed, not new** — this ticket already required idempotence, and
the admin naming it independently settles that re-running the script is the *normal* way to use it
rather than a recovery path. The Teacher who joins in March is handled by running it again, and
there is no separate "add one Teacher" mode to build.

**One thing must be settled before this is built: a first name and a last name are not an
address, and the entire system keys on the address.**
[The email gate](009-consent-screen-and-cloud-project.md) matches on it, `getActiveUser()`
returns it ([013](013-verify-getactiveuser.md)), and this script's own address-to-file-id mapping
is keyed by it. A name list does not carry one, so something has to bridge the gap:

- **The list carries the address too**, and the name is only used to title the file readably. By
  far the safest, and it costs the admin one more column in whatever the admin is already maintaining.
- **Derive the address from the name** by the district's staff convention. Cheapest to type and the most
  likely to bite: hyphenated surnames, apostrophes, accents, people who go by a middle name, two
  staff who genuinely collide, and anyone whose address was minted before the current convention.
  The failure is quiet and bad — a file provisioned under an address nobody owns, and a Teacher
  who opens PickerWhale to find it empty with no clue why.
- **Look the address up in the Workspace directory** from the name. Accurate where it matches,
  but it still has to resolve ambiguity, and it needs an Admin SDK scope on the admin's grant — which
  [008](008-workspace-admin-api-controls.md) has now confirmed is permitted, so this is possible
  rather than ruled out.

**Recommendation: the first.** Derivation is the option that looks free and is not, and the
script is run by the one person who can simply put the addresses in the list.

### Settled the same day — the input is addresses, and nothing else

The admin: *"we can just use email address only."* The name columns are **withdrawn**, not made
optional. The input is a flat list of `@example.org` addresses, which is what this ticket asked
for before the name-list idea appeared, so the fork above closed without costing anything.

This is the better shape for a reason worth recording: **the address is the only identifier the
rest of the system has.** The gate matches on it, `getActiveUser()` returns it, the mapping is
keyed by it — so a list of addresses needs no bridge, no convention, and no ambiguity to resolve.
The derivation failure mode this ticket was worried about cannot occur, because nothing is
derived.

One consequence for the file name, which is what a human scanning the folder reads: it now comes
from the **address** rather than a person's name. That is unambiguous where a name is not — two
staff can share a name, and none share an address — so the folder stays scannable without the
name list ever existing.

**Also still to decide when this is built** (unchanged from above, restated because it is the
other real question): where the address-to-file-id mapping lives. A control spreadsheet in the
same folder keeps it inspectable at 8am; `ScriptProperties` is faster and invisible. The
inspectable one is preferred — and note that
[006](006-where-sessions-live.md) has since found `ScriptProperties`' sibling, the *User* store,
to be unusable under `USER_DEPLOYING`; the *Script* store is unaffected, but the episode is a
reason to favour the thing a human can open.

## Resolution — 2026-09-14

**Written, syntax-checked, and never run.** The code is [`provisioning/`](../../provisioning/) —
`Provision.js`, a pinned `appsscript.json`, and a README. Read the honesty note at the bottom
before trusting any of it.

### The mapping lives in a control spreadsheet

The ticket's one real question, decided as it leaned: **`PickerWhale Control`, a spreadsheet in
the same folder**, with a `Teachers` tab. Column A is the admin's — the admin pastes addresses into it.
Columns B–E are the script's: file id, file name, provisioned timestamp, and a per-row status
that says `OK` or says why not. `ScriptProperties` would have been faster and invisible, and
invisible is the wrong trade for the person who debugs this at 8am.

### Two things this ticket did not ask for, and needs

**It must be its own Apps Script project, and that is not a preference.** Provisioning calls
`DriveApp` to create the folder and move files into it. Apps Script **infers a project's scopes
from its code**, so pasting this into the web app's project would silently upgrade that project
to the Restricted `drive` scopes with no warning and no symptom — exactly the failure the map's
standing rule is about. Keeping it separate makes that rule mechanical rather than a thing to
remember. Scopes are pinned explicitly in the manifest for the same reason.

**Each Teacher file carries its own address in developer metadata.** This is the part the ticket
did not anticipate and it guards a genuinely dangerous failure. The control sheet is hand-edited
by the admin in column A while columns B–E are row-aligned script data; a paste that sorts or shifts
rows desynchronises addresses from file ids, and row-aligned data alone would then hand one
Teacher **another Teacher's Classes** — silently, with nothing erroring anywhere. Tagging each
file makes it self-identifying, so `checkExisting_` detects the mismatch and refuses instead.

Developer metadata rather than a marker tab, deliberately: a tab would appear in the tab strip
that [004](004-teacher-spreadsheet-contract.md) bought precisely so it reads as one tab per
Class, and the app would need to know to skip it.

### Also built in

- **Student addresses are refused**, on the same trailing-two-digits convention as
  [the gate](009-consent-screen-and-cloud-project.md). A student file would never be reachable —
  it would sit in the folder looking provisioned, and the mistake would surface much later as
  "PickerWhale is broken for this person" rather than as a bad address.
- **Duplicate rows are refused**, naming the row they duplicate.
- **`auditTeacherFiles`** reports and changes nothing: rows whose file has gone or been
  reassigned, and files no row claims — which is how a **departed Teacher's file** surfaces. It
  will not delete one. Those files still contain Entries, and removing one is a deliberate act.
- **Nothing is ever shared.** No `setSharing`, no `addEditor`, no `addViewer`, and the folder is
  never shared — verified by grep, not just by intent.
- **No addresses enter this repo.** The list lives in the control sheet at runtime.
- A new Teacher file is left with its single empty default sheet. A Class tab appears when a
  Teacher builds their first Class; inventing a name here would put a Class in the strip nobody
  asked for.

### The honesty note

**This script has never executed.** It is syntax-checked with `node --check` and its manifest
parses, which is worth very little — it needs the admin's Google account and an Apps Script project,
and neither exists yet. That puts it in a weaker position than backups
on the old map, which was closed only after the restore was *rehearsed*, and the difference is
worth naming rather than glossing.

What the first run actually proves, in order: that `DriveApp.createFolder` and `moveTo` behave as
assumed; that `addDeveloperMetadata` / `createDeveloperMetadataFinder` work on a spreadsheet the
script just created; that the pinned scope list is sufficient and the authorisation screen is one
the admin is willing to accept; and that `getOrCreateControl_` produces a sheet whose columns line up
with the constants. Any of those failing is an adjustment, not a redesign — but if the run does
fail, this ticket reopens rather than being patched silently.

**Not wired to `clasp`**, deliberately: [003](003-project-and-clasp-path.md) settles the project
and push path, and this should follow whatever it decides rather than inventing a second
convention first. Copy-and-paste is fine for a script run a handful of times a year.
