---
id: 008
labels: [wayfinder:task]
state: closed
assignee: admin
blocked_by: []
---

# Does the district's Workspace admin allow this app to run at all?

## Question

Graduated from [the execute-as research](001-execute-as-user-and-consent.md), which found this
is the one thing that can stop the project dead and **cannot be answered from documentation**.
HITL: it needs the Admin console, so it is the admin's to check, not a probe to run.

Google Workspace Admin lets an administrator block **unconfigured third-party apps** from
requesting OAuth scopes. If the district has that set, a teacher clicking their PickerWhale link gets
refused at the consent screen and nothing in the code can fix it. Worse, the research found
Google's own documentation **stops agreeing** on whether an Apps Script using a *default* Cloud
project counts as "Internal" for this purpose — default projects are owned by a Google service
account, not the district's Cloud organisation — so the safe assumption is that it may be treated as
third-party.

**What to find out, in the Admin console** (Security → Access and data control → API controls):

- Is **"Trust internal, domain-owned apps"** on?
- Are unconfigured third-party apps set to **blocked**, **limited**, or **trusted**?
- If blocked or limited, what is the process and the lead time to allowlist an app by its
  OAuth client ID — self-serve, or a request to someone else?
- Whether an app built on a **standard Cloud project** owned by the district's own Cloud organisation is
  treated differently from one on Apps Script's default project. This is the fact that decides
  [the consent-screen fork](009-consent-screen-and-cloud-project.md).

**Why it blocks the build.** If allowlisting is needed and has lead time, that is a calendar
problem, not a code problem, and it should start now rather than be discovered by the first
teacher. If a standard Cloud project turns out to be required, it must be decided **before**
[the project is created](003-project-and-clasp-path.md), because moving an Apps Script project
between Cloud projects later forces **every teacher to re-authorise**.

Record the answer plainly, including "I don't have access to that console" if that is the
answer, since that is itself a finding with a person attached to it.

## Added 2026-09-14 — one more thing to look for in the same console

The admin proposed gating the app in code on the accessing user's email address, which
[009](009-consent-screen-and-cloud-project.md) accepts. But an in-app gate runs *after* consent,
so it cannot stop a student account being asked for the Sensitive Sheets scope.

**App access control may be able to stop them at the door instead.** Workspace Admin can mark an
OAuth app trusted, limited or blocked — and it may be possible to scope that **by organisational
unit**, so that students cannot grant the app scopes at all and never reach a consent screen.
**This is unverified**, which is why it is a question here rather than a finding on 009.

While in the console, establish:

- Whether app access control can be applied **per organisational unit** rather than domain-wide.
- If so, whether staff and students actually sit in **separate OUs** at the district, since the mechanism
  is worthless if everyone shares one.
- What a student sees when an app is blocked for their OU — a Google refusal page, ideally, and
  not a silent failure that looks like PickerWhale is broken.

If this works it is **strictly better** than the code gate, and the two should both be kept:
admin scoping at the door, the email check as defence in depth. If it does not, the code gate in
[009](009-consent-screen-and-cloud-project.md) is the whole answer and the consent screen stands
as an accepted cost.

## Narrowed 2026-09-14 — still real, but now about one person

[004](004-teacher-spreadsheet-contract.md) flipped the deployment to `executeAs: USER_DEPLOYING`,
so **no Teacher ever authorises anything**. That changes this ticket in two ways.

**The OU question above is moot.** Scoping app access control per organisational unit was about
stopping students at a consent screen. There is no longer a consent screen for anyone but the admin,
and students are stopped by [the email gate](009-consent-screen-and-cloud-project.md) instead.
Ignore that section.

**The main question is unchanged but its blast radius shrank.** If the district blocks unconfigured
third-party apps, it now blocks **the admin's** one-time authorisation rather than forty teachers' —
and since every execution runs under the admin's grant, a block still stops the whole app dead. So this
is no longer a rollout problem across the district; it is a single yes-or-no that gates
everything, which if anything makes it worth answering sooner and is cheaper to fix.

Still worth establishing, in one console visit:

- Whether unconfigured third-party apps are **blocked, limited or trusted**, and whether
  **"Trust internal, domain-owned apps"** is on.
- If blocked: the process and lead time to allowlist by OAuth client ID.
- Whether a **default**-Cloud-project Apps Script counts as internal here. Google's own docs stop
  agreeing on this, so it is a question for the console rather than the documentation — and it
  matters now only for the admin's grant, not for anyone else's.

The standard-Cloud-project question this ticket used to feed has gone: with no Teacher consent
screen, the default project is fine and [009](009-consent-screen-and-cloud-project.md) is closed.

## Resolution — 2026-09-14

**Allowed.** The admin, from the Admin console: *"yes, it's allowed on the workspace."*

The one thing that could have stopped the project dead does not. The admin's one-time authorisation
will go through, and since every execution runs under the admin's grant, that is the whole of what this
ticket needed to establish after [004](004-teacher-spreadsheet-contract.md) narrowed it from
forty Teachers' consent screens to one person's.

**What this unblocks:** [the Apps Script project and clasp path](003-project-and-clasp-path.md),
which was waiting on this and on [013](013-verify-getactiveuser.md). No allowlisting request, no
lead time, no calendar problem — the risk this ticket existed to surface simply is not present.

**What was deliberately not pursued.** The OU-scoping section above was already moot before this
answer: with no Teacher consent screen there is nothing to stop students at, and
[the email gate](009-consent-screen-and-cloud-project.md) is the control. The
default-versus-standard Cloud project question also died with 009, so it was not put to the
console.

**Recorded honestly as a narrower answer than the ticket asked for.** The ticket listed three
sub-questions — the *blocked / limited / trusted* setting, whether *"Trust internal, domain-owned
apps"* is on, and the allowlist process if blocked. What came back is that the app is permitted,
which answers the only one that gates anything. If a future change to the app's scopes or its
Cloud project makes it look like a different app to those controls, this is worth re-checking
rather than assuming the answer carries over.
