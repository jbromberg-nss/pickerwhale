---
id: 011
labels: [wayfinder:prototype]
state: closed
assignee: claude
blocked_by: [005]
---

# Rounds, True Random, and what a Picked Entry looks like on the wheel

## Question

Requested by the admin 2026-09-14: *"add to the wheel some sort of true random vs randomize among not
already picked this round, name faded on wheel upon next spin, with a round reset button (auto
reset when everyone has been picked)."*

Vocabulary is settled in [CONTEXT.md](../../CONTEXT.md) — **Spin**, **Round**, **Picked**,
**True Random**, **Absence** — and the model question this raised was answered in
[004](004-teacher-spreadsheet-contract.md): **Round and Absence are two concepts, not one.**
Do not merge them. Both expire through the **same read-time comparison with a flag choosing the
policy** — end of day for an Absence, end of Round for a Pick — so nothing is ever scheduled and
nothing scheduled can fail.

**What to build:**

- **A mode choice: True Random or Round.** In True Random every eligible Entry can come up every
  Spin, repeats included. In Round mode a Spin never selects a Picked Entry.
- **A Picked Entry stays on the wheel, faded.** Not removed — a Teacher wants to see who has
  already had a turn, and a shrinking wheel also destroys the visual continuity of the thing.
  The fade appears on the **next** Spin, not the moment of selection, so the winning Entry is
  readable while the class looks at it.
- **A Round reset**, as a control the Teacher presses.
- **Automatic reset when every eligible Entry has been Picked**, so the wheel never reaches a
  state where it cannot spin.

**Things to get right, none of which the request settles:**

- **What "eligible" means when Absence and Picked interact.** An absent Entry is skipped; does it
  also count toward "everyone has been Picked" for the auto-reset? If it does, the Round ends
  early; if it does not, an absent child blocks the reset forever. One of these is right and the
  ticket has to say which.
- **What the wheel shows at the moment of auto-reset.** A Round completing and instantly
  resetting could look like a bug — everything un-fading at once with no explanation. It probably
  needs a beat, or a word, that a Teacher can narrate to the room.
- **Whether the mode is per Class or per Teacher**, and whether it is remembered between lessons.
- **Whether a Teacher can un-Pick one Entry** without resetting the whole Round, for the case
  where the wrong name was called or a child was skipped by mistake.
- **Contrast on a smartboard.** "Faded" has to still be legible from the back of the room, which
  is the requirement the whole product is built around. A fade that reads as grey mush at four
  metres has failed, and this must be checked on the real hardware, not on a laptop.
- **Accessibility.** Fade is a colour and opacity cue, and the map's fog already carries
  colour-blind safety as unresolved. A Picked Entry probably needs a second, non-colour signal.

Blocked on [the port](005-port-wheel-and-pods.md): there is no point designing Round behaviour
onto a wheel that has not yet been shown to work inside the iframe.

## Resolution — 2026-09-16

**Narrowed to the part that was a defect, and the fade moved from the names to the wheel.**
The admin, asked how much of this to build: *"let the wheel go down to a single option, then 0 fades
out the wheel and presents a reset button."*

### What was rejected, and why it was the right call

This ticket asked for **a Picked Entry to stay on the wheel, faded** — the wheel keeping its shape
all Round. That is not what got built, and the reasoning is better than the ticket's:

**A shrinking wheel is honest.** With one name left there is genuinely one name left, and a rim of
faded wedges that the pointer is quietly forbidden to land on is decoration pretending to be a
mechanism. It would also have needed a second non-colour cue for accessibility, a contrast check
on real hardware, and a rule about what a faded wedge does when tapped — three open questions
bought in exchange for a visual.

The ticket's stated worry about the shrinking wheel was that it "destroys the visual continuity of
the thing". In practice the continuity break happens once, at the end, and that is exactly where
the app now puts a deliberate one.

### What was actually wrong

`liveEntries()` empties when the last Entry is picked, and `spin()` returns on the first line.
**The Spin button silently did nothing, with no explanation** — not a missing feature, a dead end
a Teacher would meet in front of a class and read as a broken app.

### What was built

The wheel and the whale **fade to 8% over 0.7 s** — receding, not vanishing, because a room that
has been watching it for ten minutes would read a disappearance as a fault. In its place, over the
ghost of the wheel where everyone is already looking:

> **Everyone has had a turn.** — *Start a new round*

A sentence a Teacher can read aloud, which is what the ticket meant by "a beat, or a word, that a
Teacher can narrate to the room". The Spin control is **not offered**, because there is nothing to
spin. **Space** starts the next Round, since a Teacher's hand is already on it and the alternative
is a key that has quietly stopped working; the hint line under the wheel says so.

Reset is in two places on purpose: on the wheel, where a Teacher is standing when the Round ends,
and in the drawer, where they go looking for it mid-Round.

### The interaction the ticket flagged, settled

**An absent Entry does not block the Round from ending, and does not end it early either.** The
end-of-Round state is *every Entry that could have been picked has been* — `liveEntries()` empty —
and `liveEntries()` already excludes absences. A child who is away simply is not part of this
Round. Absence and Picked stay two concepts, as [004](004-teacher-spreadsheet-contract.md)
insisted, and neither is consulted about the other.

Two states are deliberately **not** the end of a Round, because both would produce a sentence that
is a lie: a Group with no Entries at all (nobody has typed one yet), and a Group whose Entries are
every one marked absent (nobody had a turn; they are all away).

### Not built, and not missed

- **True Random as a separate mode.** It already exists and predates this ticket: *Remove names
  once picked*, unticked, is True Random — every eligible Entry can come up every Spin, repeats
  included. A second control naming the same state would be two ways to say one thing.
- **Per Class or per Teacher.** Settled while doing something else: the setting is per Teacher,
  keyed by the address the gate admitted, and remembered between lessons.
- **Un-picking one Entry.** Dropped. Reset exists, a Round is a few minutes long, and the case it
  serves — the wrong name was called — is rarer than the clutter of a control for it.
- **A second non-colour signal for a Picked Entry.** Moot: a Picked Entry is not on the wheel.

**Closed.**
