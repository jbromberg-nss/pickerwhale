---
id: 021
labels: [wayfinder:task]
state: closed
assignee: claude
blocked_by: [020]
---

> **Closed unbuilt 2026-09-17 — out of scope, not done.** The admin: *"new staff can just do
> the 5 minute thing."* With every invited Teacher pre-provisioned by
> [020](020-going-to-production.md), the card is met by a new staff member, once, not
> mid-lesson, and the current wording is accurate. The trigger-health argument below is
> real but does not on its own buy a build: `showProvisioningTrigger` answers the same
> question in ten seconds whenever the admin wonders. This returns only if somebody actually
> gets stranded on the card.

# The "Setting up PickerWhale for you" card recovers by itself

## Question

Nothing to decide — [020](020-going-to-production.md) decided it. This is typing.

A staff address with no Teacher file is queued into column A of the control sheet and sees a
pending card. Today that card says: come back in about five minutes and reload. After
[020](020-going-to-production.md), the named set of Teachers never meets this path, so the only
person who does is somebody arriving unanticipated — which makes the card the whole of their first
contact with the app, with nobody standing next to them.

Build:

- **Poll while the card is up.** Every twenty to thirty seconds, ask the server whether the file
  has appeared, and swap the page for the working app when it has. The Teacher should not have to
  know what "reload" means or remember to come back.
- **Give up at about three minutes, onto a card that names the admin.** This is the half that matters
  more than the polling. `Trigger.js` warns that a missing time-driven trigger is invisible —
  *"self-service quietly stops working while everything still looks correct"* — and a spinner that
  runs forever is exactly what would keep it invisible. Three minutes is comfortably under the
  five-minute interval's worst case only if the trigger is alive; if it is not, the card is the
  only place the failure can surface.

## Constraints this must not break

- **The gate runs on every server function.** Under execute-as-me an ungated function executes
  with the admin's authority against the admin's files, so the poll's server endpoint is a server function
  like any other and gates like one. A poll is not an exception.
- **No `DriveApp`, ever.** The check is `openById` on the control sheet and nothing else.
- **The queue write stays single.** `queueForProvisioning_` already locks and re-reads so two page
  loads a second apart do not both append. A poll must not become a second path that appends —
  it asks whether the mapping exists, it does not re-queue.
- **A failed poll is not an alarm.** The existing card is accurate and reassuring; a transient
  network failure mid-poll should be swallowed and retried, exactly as a failed append is
  swallowed today, rather than replacing a calm card with a frightening one.

## Not blocking production

Nobody on the pre-provisioned list can reach this card. It should ship before `clasp logout`
because that is cheap ordering, not because the link is waiting on it.
