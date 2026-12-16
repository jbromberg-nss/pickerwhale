---
id: 014
labels: [wayfinder:task]
state: closed
assignee: admin
blocked_by: []
---

# Verify the gate actually refuses a student

## Question

Graduated from [013](013-verify-getactiveuser.md), which proved that
`Session.getActiveUser().getEmail()` returns a real address under execute-as-me but only ever
saw staff addresses. This is the other half, and it is the half with something at stake.

Under [the consent-screen decision](009-consent-screen-and-cloud-project.md) the deployment is
`DOMAIN`, because the `access` enum has no Google Group value. **Students can reach the URL.**
The only thing stopping a student from being served with the admin's authority, against files holding
real student names, is one line of string matching:

```js
var STUDENT_LOCAL_PART = /\d\d$/;
```

That rule was recorded at charting as "the district's student convention". It has never been checked
against a real student address. If the convention is wrong — or right for most students and
wrong for some cohort, a transfer, a name collision resolved with a suffix, a staff member whose
own local part happens to end in two digits — the gate fails in the direction that matters:
**open, not closed.**

A staff false positive is a teacher who cannot use a picker wheel and sends an email. A student
false negative is a student reading another teacher's class lists. The two are not symmetrical,
and only one of them tells you it happened.

## What to establish

- **A real student account opening the probe URL is refused**, and the recorded verdict reads
  `REFUSED (student address — ends in two digits)` rather than `ALLOWED (staff)`.
- **Whether the convention is universal.** One student proves the rule fires; it does not prove
  every student matches it. This is a question for the Admin console or the SIS export, not for
  the probe — do any student local parts end in something other than two digits?
- **Whether any staff local part ends in two digits.** The same question from the other side. A
  teacher named, say, `jsmith22` would be locked out of their own classroom tool, silently, and
  would have no idea why. If any exist, the rule needs an allowlist beside it.

## Where to run it

The throwaway probe from [013](013-verify-getactiveuser.md) is **still deployed** for this:

```
https://script.google.com/a/macros/example.org/s/PROBE_DEPLOYMENT_ID/exec
```

A student opening it sees only their own address echoed back and nothing else — no class data
exists yet, and the project holds nothing. Read the result with `readProbeLog` in the editor.

**Deleting the throwaway project is this ticket's last step**, once the refusal is observed.
Script id `PROBE_SCRIPT_ID`.

## What this does not block

Not [003](003-project-and-clasp-path.md) and not [005](005-port-wheel-and-pods.md) — building
the app and proving the load contract need no student. It blocks **handing the URL to teachers**,
because that is the moment the gate starts guarding something. There is no rollout ticket yet;
when one is written, this belongs in its `blocked_by`.

## The admin settled the convention — 2026-09-16

Asked directly, the admin answered both sides of it from the Admin console's reality rather than from
the charting-time assumption:

- **Student addresses end in two digits universally** — no cohort, transfer or collision breaks
  it. So `/\d\d$/` is not an approximation of the convention; it is the convention.
- **No staff local part ends in two digits** — *"none whatsoever"*. The silent-lockout case, where
  a teacher is refused by their own classroom tool and sees only "this app is for district staff", has
  nothing to trigger it. No allowlist is needed beside the rule.

This answers the two questions the probe could never reach, since a probe sees only the accounts
that happen to visit it. **What remains is one confirming observation**: a student account opening
the URL and being recorded as `REFUSED (student address — ends in two digits)`, so the rule is
known to fire and not merely to be correct on paper.

The ticket is therefore much smaller than it was written, but not empty. Keep it open until that
one visit exists — then delete the throwaway project, which is still this ticket's last step.

## Resolution — 2026-09-16

**Yes. Observed, with a real student account, and the two layers were separated by accident of
testing rather than by design — which is what makes the answer worth anything.**

The admin first reported *"it's blocked for students, including at the chrome URL allow policy level"*
and, asked which layer they had actually watched, said Chrome. That would have closed this ticket
with its own question unanswered: a student stopped at the browser never reaches `doGet`, so the
gate would not have been exercised and `/\d\d$/` would still have been an assumption guarding the
primary access control.

The admin then tested again **on a personal device**, off the managed-Chrome policy, with a student
account. *"I got the this app is for district staff message."*

### What that establishes

The **in-app gate refused a real student address.** `/\d\d$/` is no longer an assumed convention
that had never met the thing it describes — it met one and failed closed, which is the direction
that matters. Together with [013](013-verify-getactiveuser.md), where a non-deployer's real
address was seen arriving through `Session.getActiveUser()` with a control, the whole chain is now
observed rather than reasoned: a real address arrives, the rule reads it, the refusal renders, and
no data is built for the refused visitor — the page contains the card and nothing else, because
`doGet` only constructs `boot` for an allowed Teacher.

And it establishes it with a **control**, which is the standard this map holds itself to: the admin's
own staff address on the same deployment gets the app.

### Two independent layers, and they fail differently

| | Covers | Fails when |
|---|---|---|
| **Chrome URL allowlist policy** | every student on a managed device | the device is not managed — a phone, a personal laptop |
| **The in-app email gate** | every visitor, on any device | the naming convention is wrong for some particular student |

Neither is a backstop for a bug in the other, and the second is the one this project controls.
Both have now been seen working, on the paths where each is the only thing working.

### The one thing still assumed

The convention itself. One student address has been refused; the claim that **every** district student
address ends in two digits remains a statement about how the district names accounts, not
something this project can verify. The failure would be quiet — a student whose local part carries
no trailing digits would be treated as staff.

Recorded here rather than left implicit, along with what it would actually cost, because "a
security hole" is not a useful description of it: such a visitor would get **their own empty app**
and nothing else. [016](016-find-the-teacher-file.md)'s lookup resolves the spreadsheet from
*their* address, and `openVerified_()` refuses any file whose developer metadata names somebody
else, so there is no path from a gate failure to another person's Classes. What they would leave
behind is a junk spreadsheet in the admin's folder and their address sitting in column A of the control
sheet, where the admin reads it. A failure here is discovered by looking.

### What this unblocks

**Handing teachers the URL.** That is what this ticket was holding, and it is released. The map's
standing advice to stagger invitations no longer applies for the reason it was written — no
Teacher authorises anything under execute-as-deployer, so there is no per-app authorisation rate
limit to trip — but staggering remains the sensible way to meet the first real bug with two
teachers rather than forty.
