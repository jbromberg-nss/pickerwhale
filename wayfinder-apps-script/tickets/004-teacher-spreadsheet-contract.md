---
id: 004
labels: [wayfinder:grilling]
state: closed
assignee: admin
blocked_by: []
---

# The teacher's spreadsheet: what is the contract, and what happens when they break it?

## Question

The map settled the shape — **one spreadsheet per teacher, one tab per class, owned by the
teacher and shared with the admin**. What it did not settle is the contract between that file and the
app, and this is the ticket where the design either survives contact with real teachers or
doesn't.

LoanerApp's hard-won rule applies: *schema is a declared contract in code, never inferred at runtime
from a live sheet.* Its answer was two tabs — an unprotected `Roster_Incoming` that the admin pastes
into, and a script-owned canonical `Roster` the app actually reads. That pattern ports, but
PickerWhale's situation is different in one important way: **LoanerApp has one maintainer and this has
one per file**, and the teacher is not a careful data-entry operator, they are someone typing
25 names in a hurry in September.

**What this ticket has to decide:**

- **The tab contract.** Is a tab's *name* the class name? If so, what happens when a teacher
  renames a tab mid-year, or names two tabs the same, or leaves `Sheet1` lying around. Is there
  a reserved tab the app owns, and does the teacher see it?
- **The column contract.** One column of names, or first/last split? The previous effort's
  roster findings are still live input
  requirements even with import gone: accented names, apostrophes, within-class first-name
  collisions. A wheel showing two identical "Jack"s is a real classroom failure.
- **Does the app ever write to the teacher's file?** If entries are read-only from the app's
  side, the file is a pure input and the failure modes shrink enormously. If the app writes
  back — reordering, marking absent, saving pods — then a teacher editing during a lesson and
  the app writing concurrently is a real race on one document.
- **What the app does with a file it cannot parse.** Refuse and say why, in words a teacher can
  act on, or silently skip the bad tab. It must never show a half-class, because nobody will
  notice a missing name until a child does.
- **Who creates the file and what it starts as.** The admin said they will *"just list teachers' email
  or invite them or something"* — so does the admin hand out a copy of a template file, or does the app
  create one on first run? A template is simpler and inspectable; creation-on-first-run is fewer
  steps for the admin.
- **Where the file lives and how the app finds it.** By ID stored per teacher, by a known name
  in their Drive, or by the teacher pasting a link once.

Consult `grilling` and `domain-modeling`: the previous effort's
session model already names Class, Entry and
Session, and those terms should survive the substrate change rather than be reinvented.

## Resolution — 2026-09-14

**The spreadsheet is storage, not a contract — and that dissolves most of what this ticket was
afraid of.** The admin: *"teachers never have to see the spreadsheet... class building happens on the
app."* Nobody hand-edits a schema they never open, so LoanerApp's paste-tab / canonical-tab split is
**not** borrowed. It existed to protect a script-owned copy from a human's edits, and there is no
human here.

### The shape

| | |
|---|---|
| Home | **One folder, one file per Teacher, one sheet tab per Class**, all owned by the admin |
| Contents | **Column A, verbatim, no header.** Every non-empty cell is an Entry. No first/last split — Entries are labels, not people, per the old effort's class-definition decision, and topics must work as well as names |
| Class names | Constrained to Sheets tab-name rules — no `/ \ [ ] * ? :`, 100 characters. **Rejected with a message naming the offending characters, never silently rewritten** |
| Teacher access | **None.** No Drive share at all. See the execution change below |
| Provisioning | **the admin pre-creates**, automated — ticketed as [012](012-provision-teacher-files.md) |
| Writes | The app writes. One **Session Claim** per Teacher: last-loaded page wins, the claim id rides every response, no lease, no expiry, no polling |

Accents, apostrophes and within-class name collisions stop being input-handling problems: an
Entry is a string, and two children called Jack are solved by a Teacher typing `Jack S.`, which
is better than anything code would do.

**Class names are constrained by storage, knowingly.** A Teacher naming a Class `Period 3/4
Math` hits a Sheets restriction with no visible cause. Accepted because the admin reads these files
to help with rostering, and a tab strip the admin can scan is worth more than unrestricted naming.

### The change this ticket forced, which is bigger than the ticket

The admin, mid-grilling: *"can we avoid the scary consent screen by having a central app write
change, or centralize all classes to tabs within a sheet that the teachers don't need any direct
access to anyway?"*

**Yes. The deployment flips to `executeAs: USER_DEPLOYING` — execute as the admin.** Teachers see
**no consent screen at all**, because a Teacher's account never touches Sheets: no Drive share,
no file in their Drive, nothing to authorise. This removes the single biggest rollout risk found
by [001](001-execute-as-user-and-consent.md), and it does so by deleting the problem rather than
softening its wording, which is all [009](009-consent-screen-and-cloud-project.md)'s standard-
Cloud-project fork could have achieved.

**The price, stated plainly because it reverses an earlier claim on this map.** Isolation moves
out of the runtime and into the code. Under the old mode a Teacher structurally could not read
another's Classes; now only correct code stops it, and a student reaching the URL runs a script
holding **the admin's** credentials. So:

- **The no-two-digits email gate stops being defence in depth and becomes the primary access
  control.** [009](009-consent-screen-and-cloud-project.md) recorded it as buying "tidiness and
  support load, not data protection". That is no longer true.
- **`Session.getActiveUser().getEmail()` becomes load-bearing** — the only way to know who is
  asking. It is the call this map deliberately avoided and LoanerApp never verified. It must **fail
  closed**, it must gate **every server function** and not only `doGet`, and it is now worth
  verifying before anything is built on it: [013](013-verify-getactiveuser.md).
- **Quota concentrates on the admin.** Every Teacher's execution counts against the admin's account's Apps
  Script limits rather than their own. Almost certainly fine for a wheel that writes rarely, and
  the one place where "scalable" — rejected as a reason at charting — actually means something.
- **Teachers lose any way to reach their own data outside the app.** No Drive share means that if
  PickerWhale is down, a Class is unreachable to the person who typed it. A CSV export matters
  more than it did; carried to the map's fog rather than ticketed, because it is not on the route.

Accepted because the worst case is one Teacher seeing another's Class list — not grades, not
anything a child is harmed by.

### Also decided here

**Round and Absence are two concepts, not one** ([Q2](#), confirmed by the admin). *"Jordan is away"*
and *"Jordan already had a turn"* are different facts, and merging them would mean marking a
child absent purely to stop them being chosen twice, corrupting the absence data wanted tomorrow.
Both expire by **the same read-time comparison with a flag choosing the policy** — end of day for
an Absence, end of Round for a Pick — which preserves the old model's rule that nothing is ever
scheduled, so nothing scheduled can fail. Wheel behaviour ticketed as
[011](011-wheel-rounds-and-true-random.md); glossary written to [CONTEXT.md](../../CONTEXT.md).

## Amended 2026-09-16 — a Class is now one kind of Group

The admin renamed the container: **Group** is the durable list of Entries, and **Class** is the kind of
Group that holds people. A **custom group** holds anything else — topics, prompts, tasks — and is
offered neither Absence nor name abbreviation, because both are claims about people.
[CONTEXT.md](../../CONTEXT.md) carries the full definitions; this is the part that lands on the
spreadsheet contract.

**The contract above is now short one field.** It says one sheet tab per Class, column A verbatim,
Sessions in the columns beside. It says nothing about where a Group's **kind** lives, and a tab
that does not record its kind comes back as a Class, which would hand a teacher a "Mark abs"
button next to *Photosynthesis*.

**So the contract gains a field, decided here rather than left to the ticket that happens to need
it first.** A Group's kind is stored as **developer metadata on the sheet tab**, key
`pickerwhale.kind`, value `class` or `custom`. **Absent means `class`.**

Three candidates, and the choice between them is not aesthetic:

- **A reserved cell** is the obvious one and the wrong one. [006](006-where-sessions-live.md) puts
  Sessions in the columns beside column A, one per row, and the admin hand-edits column A — the exact
  situation [012](012-provision-teacher-files.md) already had to defend against at file level,
  where "a paste that shifts rows would otherwise hand one Teacher another Teacher's Classes with
  nothing erroring anywhere". A kind in a cell is a kind that a paste can move.
- **A tab-naming convention** puts the field in the one string that is explicitly a **label, not
  an identity** — a Teacher may rename freely, and a rename would change what the Group *is*.
- **Developer metadata on the sheet** survives both, and it is the mechanism this project already
  chose, one level up, for precisely this reason.

The cost is that the kind is invisible to the admin reading the spreadsheet, which is a real loss
against [006](006-where-sessions-live.md)'s preference for storing Session names in plain text so
the admin can read them. It is worth it here because a kind is not a thing they need to read — it is a
thing the app must not get wrong.

**The default is `class`, and that direction is deliberate.** Every tab that exists before this
ships has no kind recorded. Offering Absence on a list of topics is untidy; withholding it from a
list of children is broken.
