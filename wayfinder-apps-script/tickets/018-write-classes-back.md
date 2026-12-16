---
id: 018
labels: [wayfinder:task]
state: closed
assignee: claude
blocked_by: [017]
---

# Write Classes back: entries, names, creation, deletion

## Question

The drawer can already build a Class — type entries, rename it, make a new one, delete one — and
none of it survives a reload. This ticket gives those four actions a sheet tab to write to, and
it is the first time the app can destroy something a Teacher typed.

From [006](006-where-sessions-live.md): **Entries autosave; a failed write shows a persistent,
unobtrusive "not saved" marker rather than a modal in front of twenty-five children.** From
[004](004-teacher-spreadsheet-contract.md): Class names inherit Sheets' tab rules and are
**rejected with a message rather than silently rewritten**.

## What to build

- **Entries autosave** to column A, coalesced — one write per pause, not per keystroke. This is
  the one place a `google.script.run` round trip is allowed, and the counter in the corner will
  start moving. It should move on save and nowhere else.
- **Create** a Class → insert a sheet tab. **Rename** → rename the tab, refusing the names Sheets
  refuses, with a message. **Delete** → remove the tab, which is the action that needs more care
  than the tap-twice button it has now: a deleted tab takes its Entries with it.
- The **"not saved" marker**, and what a Teacher can do when it appears.
- Every server function runs the gate first, and writes only inside the calling Teacher's own
  file. Under execute-as-the admin an ungated write is a write to anyone's spreadsheet.

## The question underneath it

**Is the sheet the only copy?** A tab deleted by a mis-tap is gone, and a Teacher has no Drive
access to undo it. Version history exists but a Teacher cannot reach it. Whether that is
acceptable, or whether deletion should archive rather than remove, is a decision this ticket has
to make rather than discover.

## Also settles

Whether `localStorage` survives in the Apps Script frame at all — flagged on
[005](005-port-wheel-and-pods.md), and [006](006-where-sessions-live.md) put Picked and Absence
there. If preferences do not survive a reload on the real deployment, that decision needs
revisiting before Picked and Absence are built on it.

## Added 2026-09-16 — the saving model is already built, unwired

The drawer now behaves as though it saves, against the in-memory Group. This ticket
connects the same seam to the sheet; it does not get to redesign it.

- **"Save class" replaces "Use these entries",** and it is **low contrast until there is
  something to save** — the draft in the typing box not matching the Group's stored Entries.
  A button that is always bright says nothing about whether it needs pressing.
- **A Group cannot be saved under its default name.** "New class" is what a Group is called
  when nobody named it; the refusal puts the cursor in the name field, which is the one moment
  a Teacher is reliably looking at it.
- **Navigating away with unsaved changes asks**, in the page rather than in a dialog box:
  *"You have unsaved changes in Grade 7A. Is this class FINished, or are these changes just
  ambergris?"* — save, or discard. `confirm()` is deliberately not used anywhere: a sandboxed
  frame may not be allowed to open one, and a modal in front of a class is worse than a question
  that sits still and waits.
- A Teacher with no Groups **starts with one**, called "New class" — which is also the one name
  it cannot be saved under, so the first thing the app asks for is a name.

What is missing is only the write. `save()` is still a no-op, and the hint under the button says
so in as many words.

## Resolution — 2026-09-16

**Built, deployed, and exercised by the admin on the real spreadsheet.** Entries, names, creation and
deletion all reach the sheet.

### The seam was not where the ticket said it was

`save()` was described on [005](005-port-wheel-and-pods.md) as the one place to wire, "so the next
ticket wires one function to the sheet rather than hunting for the places that should have called
it". **It is the wrong function**, and wiring it would have been a quiet disaster: it is called
from marking someone absent and from rearranging Pods — per-lesson paths that must never write —
so a write on every Spin is precisely the load contract failing.

It stays a no-op, with a comment saying why. The sheet is written from the two places a Teacher
actually asked for it: `saveGroupToSheet` and `deleteGroupFromSheet`.

### What is trusted, precisely

Both functions are the first on this project callable from the page, so both begin with the gate
and then resolve the spreadsheet **from the caller's own address**. Note what is absent from both
signatures: **a file id**. The page never says which spreadsheet to write to, and could not be
believed if it did. It names a sheet tab inside a file the server chose.

### The question underneath it: deletion

**the admin's call: hide and tag, do not remove.** The two outcomes are not comparable. A removed tab
takes every Entry with it; a Teacher has no Drive access, so no undo and no version history; and
the button sits one mis-tap from being pressed in front of a class. A hidden tab costs a row in a
file nobody looks at.

The tab is **renamed** with the date as well as tagged, because the person who restores it reads a
tab strip and cannot see developer metadata. The admin verified the whole cycle: *"the sheet hiding
works, and me unhiding restores it, with the deleted date name append still there."* The suffix
staying is deliberate — renaming it back is the act that says "I meant to restore this".

Hiding the last visible sheet throws, so a blank one is inserted first when that would happen —
which is exactly the untagged empty tab [017](017-read-real-classes.md) already skips.

### Four things only a real deployment found

The admin put the first build in front of a class list and reported all four:

1. **The Save button stayed grey while the name was edited.** Typing in the name field mutated the
   only copy of the name, so nothing could tell it had changed. Groups now carry `savedName`.
2. **A refused name sat there until something else replaced it.** The rules now run in the page as
   the Teacher types, so the complaint clears when the problem does — and the round trip never
   happens for a name Sheets was always going to refuse.
3. **Duplicates were not refused at all.** Now they are, case-insensitively on both sides: two
   Groups differing only in capitals is a slip every time, and the tab strip
   [004](004-teacher-spreadsheet-contract.md) bought is unreadable with both in it.
4. **The message was in the wrong place** — under the Save button rather than under the field it
   was about. It has its own line beneath the name input now.

### One detail worth keeping

Column A is forced to **plain-text number format** before writing. Without it Sheets reads an
Entry beginning with `=` as a formula and a topic called `007` as the number 7, and both come back
from the next load as something the Teacher did not type — which is the one thing "verbatim" was
supposed to rule out.

### The round-trip counter still means something

The Judge panel now splits it three ways: total, saves you asked for, and calls during a lesson.
The admin, after using it: *"the judge call count is perfect."* The number that has to stay zero stays
zero with real writes in play.

### Not settled here

**Whether `localStorage` survives in the Apps Script frame.** This ticket was supposed to settle
it and did not — the preferences now ride on it (labels, spin length, elimination rule, theme,
keyed by the Teacher's address so a shared board does not blend two Teachers), but nobody has
watched a preference survive a reload on the real deployment. It is a ten-second check and
[006](006-where-sessions-live.md)'s placement of Picked and Absence rests on it, so it is carried
forward to [005](005-port-wheel-and-pods.md) rather than closed here.
