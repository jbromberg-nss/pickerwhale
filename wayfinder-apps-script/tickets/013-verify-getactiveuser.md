---
id: 013
labels: [wayfinder:task]
state: closed
assignee: claude
blocked_by: []
---

# Verify that getActiveUser returns an email under execute-as-me

## Question

Nothing to decide. This is a thirty-second check that the whole access model now rests on, and
it is cheap precisely because it can be done **before** any PickerWhale code exists.

[The spreadsheet contract](004-teacher-spreadsheet-contract.md) flipped the deployment to
`executeAs: USER_DEPLOYING`, which removed every Teacher's consent screen. The cost is that
`Session.getActiveUser().getEmail()` became the **only** way to know who is asking, and therefore
the foundation of [the no-two-digits email gate](009-consent-screen-and-cloud-project.md), which
is now the primary access control rather than defence in depth. It is also the exact call this
map deliberately avoided at charting, and the one
LoanerApp closed without ever testing.

**LoanerApp is already deployed in the identical configuration** — `USER_DEPLOYING` /
`DOMAIN` on `example.org`, confirmed on disk in its `appsscript.json`. So the question can be
settled there, today, without deploying anything of PickerWhale's.

**Needs the admin's say-so first**: it means adding a temporary function to LoanerApp's project, which
this map has otherwise been forbidden from touching. Ask, do it, remove it.

**What to establish:**

- Does `Session.getActiveUser().getEmail()` return a real address for a **second** Workspace
  user hitting a `USER_DEPLOYING` web app — not just for the deployer, who will always see their
  own address and proves nothing.
- What it returns when it fails: empty string, `null`, or a thrown exception. The gate must
  **fail closed** on all three, and knowing which one it is decides how the check is written.
- Whether `getEffectiveUser()` differs here. Under this mode it should return **the admin**, not the
  visitor — the opposite of the accessing-user mode — so confirm the two are not confused,
  because mixing them up is a silent authorisation bug rather than a crash.
- Whether the returned address is reliably lowercase, since the gate matches on a suffix and on
  a trailing-digit pattern.

If `getActiveUser()` turns out to return nothing for other users, **the execute-as-me decision
is unsound** and [004](004-teacher-spreadsheet-contract.md) has to be reopened — which is exactly
why this is worth ten minutes now rather than after a term of building.

## Documentation says this should work — 2026-09-14

Found incidentally while researching [where Sessions live](006-where-sessions-live.md); recorded
here so whoever picks this up knows what to expect, **not** as a substitute for running the check.

Google's `Session.getActiveUser()` documentation does list *"a web app deployed to 'execute as
me'"* among the conditions under which the email comes back blank — which is the alarming reading
this ticket was written to test. But it **immediately carves out an exception when the accessing
user and the script owner belong to the same Workspace domain.** The district is a single domain, so on
the documented behaviour `getActiveUser()` should return real Teacher addresses despite
`USER_DEPLOYING`, and [004](004-teacher-spreadsheet-contract.md)'s execution flip stands.

Two reasons this does not close the ticket:

- The finding is **INFERRED from a reading of the exception clause**, not an observation. This
  map's own standing rule is that a probe without a control is not a fact, and a documentation
  reading is weaker than a probe.
- It says nothing about the **failure shape** — empty string vs `null` vs throw — which is the
  half of this ticket that decides how the gate is written. A gate that fails closed against an
  empty string and open against a thrown exception is still a hole.

Full findings and source URLs: [research/006-session-storage.md](../research/006-session-storage.md).

## Harness ready, experiment not run — 2026-09-14

The admin gave the go-ahead. The probe is written and syntax-checked at
[`experiments/013-getactiveuser/`](../../experiments/013-getactiveuser/); it has **not been
deployed or run**, and the ticket stays open until it has.

**Why it stopped here.** `clasp` is installed on this workstation but **not authenticated**
(`~/.clasprc.json` holds `{"tokens":{}}`), and `clasp login` is interactive. More fundamentally,
the experiment needs a **second Workspace account** to open the URL — the deployer always sees
their own address, which proves nothing — and that is a person, not a command.

**The ticket's instruction to test inside LoanerApp is deliberately not followed.** LoanerApp
is live, serving version 40, and its own `STATUS.md` already flags a stale second deployment that
should be archived. Pushing code there would not reach teachers (their link is pinned to an
immutable version), but *testing* it would mean either cutting a version and re-pointing the link
— which does change what teachers load — or adding a third deployment to that project. A
throwaway project is in the identical `USER_DEPLOYING` / `DOMAIN` configuration, answers exactly
the same question, and is deleted afterwards, so there is no "remove the temporary function and
hope nothing was missed" step. If the throwaway somehow behaves differently from LoanerApp, that
difference is itself a finding and LoanerApp becomes worth testing after all.

**What the probe captures**, beyond the headline yes/no:

- The **failure shape** distinctly — `empty string`, `null`, `undefined`, or `threw` — because
  that is what decides how the gate is written, and a gate that fails closed against an empty
  string but open against a thrown exception is still a hole.
- `getEffectiveUser()` on the same visit, which should read **the admin** even for the second person.
  If it ever matches a non-the admin active user, the two calls are being confused somewhere, which is
  a silent authorisation bug rather than a crash.
- Whether the address is reliably lowercase, since the gate matches on a suffix and a
  trailing-digit pattern.
- **The real gate rule, not an approximation** — the probe runs the same `@example.org`
  minus-trailing-two-digits check that ships, so a student account opening the URL tests the rule
  against a real address instead of an assumed convention.

Results are recorded **server-side** and read by the admin with `readProbeLog`, so the second person
has nothing to report back and nothing to read correctly.

## Probe deployed, waiting on a second account — 2026-09-16

`clasp` is authenticated on this workstation as `admin@example.org`, and the throwaway probe
from [`experiments/013-getactiveuser/`](../../experiments/013-getactiveuser/) is deployed and
live in the configuration under test — `USER_DEPLOYING` / `DOMAIN`, the same as
LoanerApp.

| | |
|---|---|
| Script id | `PROBE_SCRIPT_ID` |
| Deployment id | `PROBE_DEPLOYMENT_ID` (version 1) |
| URL | `https://script.google.com/a/macros/example.org/s/PROBE_DEPLOYMENT_ID/exec` |

**This is a throwaway and is deleted when the ticket closes.** It is deliberately *not* the
PickerWhale project: [003](003-project-and-clasp-path.md) is blocked by this ticket, so standing
up the real app first would jump its own dependency, and the throwaway needs no "remove the
diagnostic and hope nothing was missed" step.

**What is still needed** is the thing that was never a command: a **second** `@example.org`
account opening that URL. The admin's own visit proves nothing, because the deployer always sees their
own address. A **student** account opening it is worth more than a second staff account, because
it tests the trailing-two-digits rule against a real address rather than an assumed convention —
and a student seeing the page is harmless, since it reports only their own address back to them.

Every visit is recorded server-side, so no visitor has to report anything correctly. Read them by
opening the script editor and running `readProbeLog`, then reading the execution log.

### New gotcha, found the hard way

**`clasp create-script --rootDir .` overwrites an existing `appsscript.json` with a default one.**
It reported `Cloned one file..` and silently replaced the manifest, dropping the entire `webapp`
block — the `executeAs` and `access` values that are the whole subject of this ticket. Pushing
without noticing would have deployed something other than the configuration under test and the
probe would have answered the wrong question. Restore the manifest from git after creating a
script, and check it before `clasp push`. This applies equally to
[003](003-project-and-clasp-path.md), where the manifest also carries the pinned `oauthScopes`.

## Resolution — 2026-09-16

**`getActiveUser()` works under execute-as-me, and the execution flip stands.** A second
Workspace account, `techsupport@example.org`, opened the probe URL and the server saw:

| | Active user | Effective user |
|---|---|---|
| The admin's visit (the control) | `admin@example.org` | `admin@example.org` |
| The second account's visit | `techsupport@example.org` | `admin@example.org` |

That is the whole question answered, with a control:

- **A real address comes back for a non-deployer.** Google's documentation lists *"a web app
  deployed to execute as me"* among the blank-email conditions, and the same-Workspace-domain
  carve-out is what saves it. The carve-out was INFERRED from a reading on 2026-09-14; it is now
  observed. [004](004-teacher-spreadsheet-contract.md) does **not** reopen.
- **The two calls are not confused.** `effective` read the admin on someone else's visit — the
  opposite of accessing-user mode. Had both moved together it would have been a silent
  authorisation bug rather than a crash, which is precisely why this was worth ten minutes.
- **Addresses arrive lowercase**, on both visits, so the gate's suffix match and trailing-digit
  test can rely on it. Case is still normalised in `currentTeacher_()`, because relying on two
  observations for a string Google normalises somewhere we cannot see is not worth the saving.
- **The gate rule ran correctly** on a real staff address: `ALLOWED (staff)`.

### What this did NOT establish, recorded rather than glossed

**The failure shape was never observed.** No visit failed, so whether a broken
`getActiveUser()` yields an empty string, `null`, `undefined`, or a throw remains unknown — and
in a single-domain Workspace there may be no way to provoke it. This does not block, because
`currentTeacher_()` was written to fail closed against **all four** shapes rather than against
the one we expected; the ticket asked which shape it is so the gate could be written, and the
gate was instead written not to care. That is the stronger answer, but it is not the answer the
ticket asked for, and nobody should later read this as "the failure path was tested."

**No student account opened the probe**, so the `@example.org`-minus-trailing-two-digits rule is
still an assumed convention rather than an observed one — and that rule is the **primary access
control** over files holding real student names. Graduated to
[014](014-verify-student-refusal.md) rather than being folded in here, because it is a different
question: not *does `getActiveUser` work*, but *is the convention it is matched against true*.

**The throwaway project is deliberately still alive** so [014](014-verify-student-refusal.md) can
use it. Deleting it is that ticket's last step, not this one's.
