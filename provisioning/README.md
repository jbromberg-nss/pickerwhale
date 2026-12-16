# PickerWhale provisioning

Creates one spreadsheet per Teacher in one Drive folder, all owned by the admin, and records which
file belongs to which address. Resolves [ticket 012](../wayfinder-apps-script/tickets/012-provision-teacher-files.md);
the shape it provisions is [ticket 004](../wayfinder-apps-script/tickets/004-teacher-spreadsheet-contract.md).

## This must be its own Apps Script project

**Do not paste this into the PickerWhale web app's project.** It calls `DriveApp`, Apps Script
infers a project's OAuth scopes from its code, and one `DriveApp` call would silently upgrade the
web app to the Restricted `drive` scopes. Nothing warns you. A separate project makes the map's
"never call `DriveApp`" rule mechanical instead of something to remember, and this project's
scopes are the admin's alone — no Teacher authorises anything here or in the web app.

The scopes are pinned explicitly in `appsscript.json` for the same reason: so the list is a
reviewed decision rather than a side effect of an import.

## Setup, once

1. Create a **new standalone Apps Script project** at <https://script.google.com> — not bound to
   a spreadsheet, and not the web app's project.
2. Paste `Provision.js` in, and set the manifest to `appsscript.json` (Project Settings → *Show
   "appsscript.json" manifest file in editor*).
3. Run `provisionTeacherFiles` once and authorise. With no addresses yet it creates the
   `PickerWhale` folder and the `PickerWhale Control` sheet inside it, then logs the URL and
   stops.

## Use, every time

1. Open **PickerWhale Control** and paste Teacher addresses into **column A**. One per row,
   `@example.org`.
2. Run `provisionTeacherFiles`.
3. Read column E. Every row says `OK`, or says why not.

Columns B–E are written by the script. Re-sorting or shifting them by hand is the one edit that
can do real damage, which is why each Teacher file also carries its own address in developer
metadata — if the rows ever desynchronise, the script detects the mismatch and refuses rather
than handing a Teacher someone else's Classes.

**Re-running is normal, not a recovery path.** It creates what is missing and touches nothing
else, so the Teacher who joins in March is a paste and a run.

**An already-provisioned Teacher's file is never written to, and never gets a second file.** Two
guarantees, both made mechanical on 2026-09-17 rather than left to the shape of the loop:

- *Never written to.* `checkExisting_` is read-only. It used to take an `allowTag` flag that
  provisioning passed as `true`, so a routine re-run could add developer metadata to a live
  Teacher's file as a side effect of a function called "check". An untagged file is now reported
  and left alone; repairing one is a deliberate act, by hand.
- *Never a second file.* The set of addresses that already have a file is worked out across the
  whole sheet **before** anything is created, so it cannot depend on row order. A row with no file
  id whose address is provisioned further down is refused by name and told which row holds the
  real one. Previously that row would have been read as a new Teacher and handed a duplicate.

The one thing a re-run does write for an already-provisioned Teacher is **column E of the control
sheet** — the status. That is the control sheet, not their file.

**Only one run happens at a time**, via `LockService`; a second logs that it did nothing and
returns. This was missing until 2026-09-17 and it made **two files for every Teacher on the
list**. "Has this address got a file?" is answered by reading column B, which is only written
*after* the file is made, so a manual run and a trigger firing a moment later both saw every row
as unprovisioned and both created the lot. Nothing was lost — each duplicate carried the right
address in its metadata, so no Teacher could ever have been shown another's Classes — but it is
the reason the lock is not optional and the reason the trigger and the Run button are no longer
independent of each other.

## `auditTeacherFiles`

Reports and changes nothing. It lists rows whose file has gone or been reassigned, and files in
the folder that no row claims — a **departed Teacher's file**, or a duplicate from before the
lock. Deleting one is a deliberate act and this never does it.

## `trashUnclaimedEmptyFiles`

The cleanup for the above, and the one function here that removes anything. It **trashes** (thirty
days in Drive trash, not deleted) only a file that clears all four guards: no control row claims
it, it carries the `pickerwhale.teacher` tag so provisioning made it, it has exactly one tab, and
that tab is completely empty. Anything else is left alone with the reason logged.

This does not overturn the rule below. That rule exists because a Teacher file holds Entries
somebody typed and nobody can regenerate, so refusing anything that might hold any is how the
rule is kept rather than broken. Run `auditTeacherFiles` first to see the same set without
touching it.

## What this never does

There is no `setSharing`, no `addEditor`, no `addViewer`, and the folder is never shared.
Teachers get no Drive access at all: the spreadsheet is storage they never see. A shared folder
would expose every Teacher's file to every Teacher, which is the exact failure the
one-file-per-Teacher structure exists to prevent.

It also holds no addresses. The list lives in the control sheet at runtime and never enters this
repo.

## Self-service provisioning

`Trigger.js` installs a five-minute time-driven trigger on `provisionTeacherFiles`, so an address
the web app queues becomes a Teacher file without anyone clicking anything. Run
`installProvisioningTrigger` once; `showProvisioningTrigger` reports what is installed, which is
worth having because a trigger is invisible from the code and the failure mode of a missing one is
that self-service quietly stops working while everything still looks correct.

**In the editor these three functions live in `Trigger.gs`, not `Provision.gs`.** `clasp` uploads
`.js` as `.gs`, and the Run dropdown lists only the functions of the file currently open — so
`installProvisioningTrigger` does not exist as far as the dropdown is concerned until you select
`Trigger.gs` in the Files list. Worth writing down because the symptom is indistinguishable from
the function never having been pushed.

Why the web app cannot just do this itself: `SpreadsheetApp.create()` is within its pinned scopes,
but **moving the new file into the PickerWhale folder needs `DriveApp`**. So the job is split
along exactly that boundary — the app writes an address into column A, this project turns it into
a file. The reasoning is [ticket 016](../wayfinder-apps-script/tickets/016-find-the-teacher-file.md).

## clasp

Wired up, following the web app's convention: a `.clasp.json` here, and `clasp push --force`.
There is no `redeploy.sh`, because this project is never deployed as anything — it is run from
the editor and by its trigger. The project id and editor URL are on
[ticket 015](../wayfinder-apps-script/tickets/015-run-provisioning.md).

Note that `clasp create-script --rootDir .` **overwrites `appsscript.json`**, silently dropping
the pinned `oauthScopes` that are the whole reason this project is separate. It did exactly that
when this project was created. Restore the manifest, push, and verify by pulling from Google
rather than by reading the file on disk.
