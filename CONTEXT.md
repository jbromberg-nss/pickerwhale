# PickerWhale

A spinning name picker and group generator for district teachers, shown on a classroom
smartboard. It replaces pickerwheel.com so that names a teacher types never go to an
unvetted vendor. This context covers what a teacher builds, what the wheel does with it, and
what is remembered between lessons.

## Language

**Teacher**:
The person who builds and runs a wheel. The only kind of person the app knows about. There
are no other roles and no accounts; a Teacher is identified by their Workspace address.
_Avoid_: user, staff, operator, owner

**Entry**:
One item on the wheel: a label, not necessarily a person. A Teacher may type student names,
but topics, prompts, or anything else are equally valid, and the app never assumes otherwise.
An Entry is whatever was typed, verbatim.
_Avoid_: student, name, participant, item, option

**Group**:
A named, durable list of Entries that a Teacher builds and keeps, rather than retyping each
lesson. A Group's name is a **label, not its identity**: renaming a Group leaves it the same
Group, keeping its Sessions and its Entries, so a Teacher may rename freely.

Every Group has a **kind**, and the kind is not decoration — it decides which controls exist.
_Avoid_: list, roster, section, set, and a Pod

**Class**:
A Group of **people**. Because its Entries are people, a Class is the only kind that can mark
someone **Absent**, and the only kind whose Entries can be shortened to a first name and an
initial — both of those are claims about people and neither means anything otherwise.

Earlier versions of this glossary made Class the container and noted that the name "survives the
strain of a Class holding topics rather than people". It stopped surviving it. Class is now the
kind that holds people, and Group is the word that holds both.
_Avoid_: using it for a Group of topics

**Custom group**:
A Group of anything that is not people — topics, prompts, tasks, questions. It is not offered
Absence or name abbreviation, and the controls for those are **absent rather than disabled**: a
greyed-out button still asks to be read.
_Avoid_: list, other, misc

**Spin**:
One turn of the wheel, selecting exactly one Entry from those currently eligible.
_Avoid_: draw, pick, roll, shuffle

**Round**:
A run through a Group in which no Entry is selected twice. An Entry chosen during a Round is
**Picked** and is skipped by later Spins until the Round ends. A Round ends when the Teacher
resets it, or automatically once every eligible Entry has been Picked.
_Avoid_: game, session, cycle, pass

**Picked**:
The state of an Entry that has been selected during the current Round. A Picked Entry still
appears on the wheel, shown faded, rather than being removed — a Teacher can see who has
already had a turn. Ends with the Round.
_Avoid_: used, eliminated, removed, done, drawn

**Absence**:
A Teacher's mark that an Entry should be skipped because the person is not here today.
Distinct from **Picked**: "Jordan is away" and "Jordan already had a turn" are different
facts with different lifetimes, and collapsing them would mean marking someone absent merely
to stop them being chosen twice. An Absence expires at the end of the day; a Pick expires
with the Round.
_Avoid_: excluded, skipped, out, removed

**True Random**:
The Spin mode in which every eligible Entry can be selected on every Spin, including one
already Picked. The alternative to running a Round, and a deliberate choice rather than a
fallback.
_Avoid_: with replacement, unrestricted, normal mode

**Pod**:
One group produced by sorting a Group's Entries into between two and ten groups. Pods are
hand-editable after they are generated. A Pod is always **within** a Group and never the Group
itself. The entry list was briefly headed *"In this pod"* — a pod of whales being a class-sized
group — and it was withdrawn: a word that means both a Group and a division of one can do
neither job on a screen showing both at once.

Note the two words now point in opposite directions: the container is a **Group**, so calling a
Pod "a group" is no longer merely vague, it names the wrong thing.
_Avoid_: group, team, table, cluster, and a whole Group

**Session**:
A frozen snapshot of a Group's Entries together with its Pods, saved under a name the Teacher
chooses. Saving under an existing name replaces it. Loading a Session **replaces** the working
Entries rather than merging into them, which is what keeps a snapshot internally consistent:
there is no reconciliation anywhere.
_Avoid_: save, state, preset, template, snapshot file

**Session Claim**:
The right to be the one live page acting for a Teacher. The most recently loaded page holds
the Claim; an older page discovers it has been displaced rather than being told in advance.
This is what stops two open pages from writing over each other.
_Avoid_: lock, lease, session, login
