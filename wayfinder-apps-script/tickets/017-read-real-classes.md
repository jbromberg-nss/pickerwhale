---
id: 017
labels: [wayfinder:task]
state: closed
assignee: claude
blocked_by: [016]
---

# Read real Classes out of the Teacher's spreadsheet

## Question

Replace `Fixture.js` with the real read. Everything about the shape is already decided — this is
the ticket that makes the decisions true.

From [004](004-teacher-spreadsheet-contract.md) and [006](006-where-sessions-live.md):

- **One sheet tab per Class.** The tab's name is the Class's name; the tab's permanent
  `getSheetId()` is the Class's identity, so a rename orphans nothing.
- **Column A, verbatim, no header.** An Entry is a label — topics have to work — so nothing is
  parsed, trimmed into shape, or split on a comma.
- Sessions live in the columns beside it and are **not** read by this ticket; the page ignores
  them until [019](019-sessions-in-the-sheet.md).

## What to get right

- `doGet` still inlines the result. The load contract does not change: this moves where the
  Classes come from, not when they arrive.
- **Delete `Fixture.js` rather than leaving it as a fallback.** A fixture that loads when the
  real read fails is a page that looks like it worked and shows a teacher somebody else's
  synthetic drivers. Failure should say it failed.
- The empty case is routine: a freshly provisioned file has one blank sheet and no Classes. That
  is a Teacher who has not built one yet, and the app already renders it.
- Time the read and put it in the Judge panel beside the other numbers, because it lands on the
  cold start.

## What this must not do

No `DriveApp`. No writes — this ticket only reads, so a bug in it cannot cost a Teacher their
Entries.

## Added 2026-09-16 — read the kind too

A Group is a Class or a **custom group**, and the kind decides whether the app offers Absence and
name abbreviation at all. [004](004-teacher-spreadsheet-contract.md) now specifies where it
lives: **developer metadata on the sheet tab**, key `pickerwhale.kind`, value `class` or
`custom`, **absent meaning `class`**. This ticket reads it; it does not get to choose again.

Read it with the tab rather than one call per tab — `Sheet.createDeveloperMetadataFinder()` and
the spreadsheet-level finder both exist, and a per-tab round trip on a Teacher with a dozen
Groups lands straight on the cold start.

## Built — 2026-09-16. Not yet observed.

`Fixture.js` is **deleted**, from the repo and from the Apps Script project (verified by pulling
the project's file list back from Google: six files, and it is not among them). `groupsFor_()` is
gone with it; `readGroups_(ss)` reads the real thing.

The read, as built:

- **One tab per Group.** `getSheetId()` is the id, the tab name is the name.
- **Column A verbatim.** Nothing is parsed, reshaped or split. A blank cell is skipped because a
  blank cell is not an Entry; every non-blank cell is passed through as Sheets holds it, so
  `Photosynthesis, respiration` is one Entry with a comma in it.
- **Kind in one call.** `ss.createDeveloperMetadataFinder().withKey('pickerwhale.kind').find()`
  at the spreadsheet level, then `getLocation().getSheet()` to attribute each hit to its tab. A
  Teacher with a dozen Groups costs one call, not a dozen. The map is sparse and a missing entry
  means `class`, as [004](004-teacher-spreadsheet-contract.md) specifies.
- **Timed, and in the Judge panel** as *"Reading the spreadsheet"*, which also says whether the
  file id came from cache or the control sheet had to be read as well. It sits directly under the
  navigation timings so a cold start can be attributed rather than guessed at.
- **No writes, and no `DriveApp`.**

### The factory sheet

Decided here and recorded on [016](016-find-the-teacher-file.md): a tab with **no kind metadata
and no Entries** is not a Group. Otherwise every freshly provisioned Teacher would open the app to
a Class called `Sheet1`, because [015](015-run-provisioning.md) deliberately leaves the default
sheet alone rather than guessing a Class name. Tabs the app creates always carry the kind, so an
empty Class a Teacher made is tagged and survives.

### The fixture data did not vanish, it moved

`tools/preview-groups.js`. `tools/render-page.js` needs something to draw, and that tool is what
catches layout breakage before a deploy — it is how the whale pointer being clipped in board mode
was found. Nothing in `tools/` is ever pushed to Apps Script, so the ticket's rule holds where it
matters: **there is no fixture the server can fall back to**, and a failed read now renders a card
that says it failed.

`render-page.js` also learned the four states `doGet` can produce, since there are now more than
two: `node tools/render-page.js [app|refused|pending|error]`. All four render with zero leftover
scriptlets, and the `app` state was screenshotted to confirm the page is unchanged.

### Why this ticket stays open

`CONTROL_ID` in `Code.js` is still an empty string, because [015](015-run-provisioning.md) has not
been run and no control spreadsheet exists. The source is **pushed but not deployed** — the live
URL still serves the fixture build, deliberately, because deploying this now would show the admin an
error card instead of an app.

Nothing above has read a real spreadsheet. It closes when one has.

## Observed — 2026-09-16

**the admin loaded the deployed app and it worked on the first try.** Version 33, the URL unchanged.

Everything in the build record above is now an observation rather than a claim about code. In
particular, on a real spreadsheet and a real address:

- the control sheet lookup found the row,
- `openVerified_()` opened the Teacher file and the `pickerwhale.teacher` developer metadata
  matched, so the app did not fail closed on its own owner,
- the **factory-sheet rule fired correctly**: a freshly provisioned file has exactly one blank,
  untagged tab and the app reported **no Groups at all** rather than a Class called `Sheet1`.

That last one is the result worth naming, because an empty app is the answer that looks most like
a failure and is in fact the proof: a Teacher who has built nothing has nothing, and the read said
so instead of inventing something.

`Fixture.js` is gone from the repo and from the project, `groupsFor_()` with it, and no code path
remains that can serve synthetic drivers to anybody.

**Closed.** [018](018-write-classes-back.md) is unblocked, and is where the Groups a Teacher builds
start surviving a reload.
