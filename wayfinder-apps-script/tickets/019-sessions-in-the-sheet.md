---
id: 019
labels: [wayfinder:task]
state: closed
assignee: claude
blocked_by: [018]
---

# Sessions and Pods in the sheet — the Logbook returns

## Question

The Logbook was removed in the port ([005](005-port-wheel-and-pods.md)) because Sessions belong
in the sheet and the sheet was not wired. This puts it back.

From [006](006-where-sessions-live.md), already decided:

- Sessions live **beside column A in the Class's own tab**, **one per row** — a hundred of them
  in a single cell would pass every test and then exceed the 50,000-character ceiling months in.
- The name is stored **in plain text** so the admin can read the tab without running anything.
- Sessions save **only when asked**, unlike Entries.
- Loading a Session **replaces** the working Entries behind an honest confirm, which is what
  makes a snapshot consistent by construction — there is no reconciliation anywhere.

## What to build

- Save, load, overwrite-by-name, delete, listed in the drawer.
- A Session carries its Entries **and** its Pods, so "Lab partners, week 3" comes back as it was.
- The same "not saved" marker as [018](018-write-classes-back.md); no new failure vocabulary.

## What to watch

A Session is a frozen snapshot, so it can hold Entries the Class no longer has. That is the
point, and nothing should quietly reconcile the two.

## Added 2026-09-16 — Pods are saved per Group already, in memory

A division into Pods is something a Teacher arranged, often by hand, and losing it because they
clicked away is the kind of loss that stops people trusting an app. So it is already stored on
the Group rather than on the page, and it rides the same `save()` seam as the Entries — this
ticket wires that seam to the sheet in one place rather than hunting call sites.

Built and working against memory:

- Making pods, and moving a name between them by hand, both write the arrangement to the Group.
- Entering pod mode on a Group that has a saved arrangement **restores it**, under a soft yellow
  banner: *"Loaded from this group's saved pods."* The banner clears the moment anything changes,
  because by then it is describing the past.
- **Reshuffling over a saved arrangement asks first** — it is the one destructive thing in pod
  mode and it is one tap from the button a Teacher presses all lesson.

Note this is a **deliberate departure from this ticket's own inherited rule** that "pods persist
only on explicit re-save". There is no explicit save for Pods any more: arranging them *is*
saving them, because a Teacher who drags four names into place and walks to the board has already
expressed their intent. If that turns out to be wrong, the thing to add is an undo, not a save
button.

## Resolution — 2026-09-16

**Built and deployed. The Logbook is back, as Sessions, in the sheet.**

### The layout, which was [006](006-where-sessions-live.md)'s and not a fresh decision

| | |
|---|---|
| A | Entries, verbatim, no header ([004](004-teacher-spreadsheet-contract.md)) |
| B | deliberately empty — a gutter, so a hand-edit of column A cannot run into script data and the tab reads as two things rather than one |
| C | the Session's name, in plain text |
| D | that Session's Entries and Pods as JSON |
| E | the Group's **current** Pods, one cell, row 2 |

Row 1 of C, D and E is a header. Column A has no header and does not get one: its first row is an
Entry, and the two columns are simply independent.

**One Session per row**, which is the part that earns its keep. A hundred Sessions in a single
cell would pass every test anybody would think to run and then hit Sheets' 50,000-character
ceiling months later, in front of a class, having worked perfectly until then. Rows make the
ceiling boring. A Session that would exceed a cell on its own is refused with a sentence rather
than truncated.

### Sessions inline with the page

**Loading a Session is *use*, not saving.** The load contract permits the ~1s round-trip floor on
a save and nowhere else, so a Teacher picking "Lab pairs, week 3" off the list must not wait on
Google for it. Sessions therefore travel inlined with everything else — a kilobyte or two each,
paid once at load, against a second of waiting every single time.

### Loading replaces, and nothing reconciles

A Session is a frozen snapshot, so it is **allowed to drift from the Class**: one saved in
September may hold a child who left in November. Loading **replaces** what is on the wheel rather
than merging into it, behind a question that says so. A merge is the only place inconsistency
could enter this design, so there is no merge — and consequently nothing anywhere has to
reconcile anything, which is the property worth protecting.

Saving over an existing name is how a Session is updated, as the glossary says, but it is still a
Session being thrown away, so it asks first.

### Pods: arranging them is saving them

The [departure this ticket recorded](#) stands and is now wired: there is no explicit save for
Pods, because a Teacher who drags four names into place and walks to the board has already
expressed their intent, and a Save button there would be a second thing to remember.

The write is **coalesced — one per pause, not one per drag** — so moving six names across a table
costs one round trip rather than six. Pods arranged on a Group that has no tab yet wait in memory
and go in with the first save of the Group itself.

### A detail that would have been a silent bug

**Deleting a Session clears columns C and D, not the row.** Deleting the row would take an Entry
out of column A with it — invisible until somebody noticed a child missing from the wheel weeks
later. The remaining Sessions are then compacted upward so the tab reads as a list rather than a
list with holes in it, and again only C and D move.

Unparseable JSON in column D is **dropped rather than thrown**: one corrupted cell must not cost a
Teacher their whole Class at eight in the morning. The name survives in column C either way, which
is what lets the admin see that something was there.

### Not yet observed

Deployed at version 37 and not yet exercised against the real spreadsheet — saving a Session,
reloading, and loading it back is the round trip that closes this, along with looking at columns
C, D and E on the tab. Everything above is a claim about code until then.
