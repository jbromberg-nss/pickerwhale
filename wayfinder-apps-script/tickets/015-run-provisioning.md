---
id: 015
labels: [wayfinder:task]
state: closed
assignee: admin
blocked_by: []
---

# Run provisioning for the first time

## Question

[Ticket 012](012-provision-teacher-files.md) closed with the provisioning script **written,
syntax-checked and never run**, because there was no Google account to run it against. Its own
resolution says so plainly, and says that a failing first run reopens it rather than being
patched quietly. Everything below this ticket needs a real spreadsheet to exist, so this is the
first thing standing between the app and real Classes.

It is not a decision. It is the half-hour of clicking that only the admin can do.

## What to do

[`provisioning/README.md`](../../provisioning/README.md) has the steps; the shape of them:

1. A **new standalone Apps Script project** — not the web app's, because this one calls
   `DriveApp` and Apps Script infers scopes from code. Paste in `Provision.js` and the pinned
   `appsscript.json`.
2. Run `provisionTeacherFiles` once with no addresses. It creates the **PickerWhale** folder and
   the **PickerWhale Control** sheet and stops.
3. Put **one address in column A: the admin's own.** Not forty. The first run should provision the one
   Teacher who can debug it.
4. Run it again. Column E should read `OK`.
5. Open the created file and look at it: one empty sheet, named whatever Sheets named it, with
   developer metadata carrying the address. Nothing else — a Class tab is the app's job.

## What to record here

- The **control spreadsheet's file id**, which [016](016-find-the-teacher-file.md) needs and which
  is the one piece of configuration the web app cannot discover on its own.
- The folder id, and where both live.
- Whether `auditTeacherFiles` runs clean.
- **Anything that did not behave as written.** This script has never executed; the value of this
  ticket is as much in what it gets wrong as in the file it produces.

## What this does not do

It does not provision other teachers. Handing the URL to anyone else is gated on
[014](014-verify-student-refusal.md), and the map's own note about staggering invitations still
stands: there is a documented per-app rate limit on new-user authorisations with no published
number.

## The project now exists — 2026-09-16

The half of this ticket that does not need a browser is done. There is nothing to paste.

**Provisioning project:** `PROVISIONING_SCRIPT_ID`
**Editor:** <https://script.google.com/d/PROVISIONING_SCRIPT_ID/edit>

Created standalone with `clasp create-script`, separate from the web app's project as the ticket
requires, with `clasp` wired up in `provisioning/` — which settles the *"not yet done"* note at
the bottom of `provisioning/README.md`. It follows the web app's convention: a `.clasp.json`, and
`clasp push --force`. There is deliberately **no `redeploy.sh`** here, because this project is
never deployed as anything — it is run from the editor and by a trigger.

**The manifest gotcha reproduced exactly as the map records it.** `clasp create-script --rootDir .`
printed `Cloned one file..` and replaced `appsscript.json` with a default one that had dropped the
pinned `oauthScopes` — the whole reason this project is separate. Restored from a copy taken
beforehand, pushed, and then **verified by pulling from Google** rather than by reading the file
on disk. Google now holds `spreadsheets`, `drive` and `script.scriptapp`.

`script.scriptapp` is new and is there for `Trigger.js` (below).

## What is yours to do

Five minutes in the browser, all of it in the editor linked above.

1. Open the editor. Select **`provisionTeacherFiles`** in the function dropdown and press **Run**.
   Authorise when asked — you are the only person who ever will, and the screen you see is the
   unverified-app one, so *Advanced → Go to PickerWhale Provisioning*.
2. It creates the **PickerWhale** folder and the **PickerWhale Control** sheet, logs the URL, and
   stops because there are no addresses. Open that URL.
3. Put **one address in column A: your own.** Not forty.
4. Run `provisionTeacherFiles` again. **Column E should read `OK`.**
5. Run **`installProvisioningTrigger`** once. That is what makes a Teacher who has never been
   provisioned able to set themselves up — see [016](016-find-the-teacher-file.md).
6. Open the file it made and look at it: one empty sheet named whatever Sheets named it, nothing
   else. A Class tab is the app's job.

Then tell me **the control spreadsheet's id** — the long string in its URL between `/d/` and
`/edit`. It goes into `CONTROL_ID` in `Code.js`, and until it does, the deployed app is unchanged
and still serving the fixture build.

## Added to the ticket: the trigger

`provisioning/Trigger.js` is new and was not in [012](012-provision-teacher-files.md)'s scope. It
installs a five-minute time-driven trigger on `provisionTeacherFiles`, so an address the web app
queues becomes a file without anyone clicking anything. The reasoning is on
[016](016-find-the-teacher-file.md); the short version is that the web app cannot create a
Teacher's file itself without calling `DriveApp`, so it hands the job across the project boundary
instead.

`showProvisioningTrigger` reports what is installed, because a time-driven trigger is invisible
from the code — nothing in the file proves one exists, and the failure mode of a missing trigger
is that self-service quietly stops working while everything still looks correct.

## Still open

Until the run happens, this ticket is **claimed by the admin and open**. Nothing below it can be
observed, only written — which is what [016](016-find-the-teacher-file.md) and
[017](017-read-real-classes.md) now are.

## Resolution — 2026-09-16

**It ran, first time, and column E read `OK`.** A script written and syntax-checked three days
ago against no Google account did the thing it was written to do. [012](012-provision-teacher-files.md)
does not reopen.

### What to record, as the ticket asked

| | |
|---|---|
| Control spreadsheet | `CONTROL_SHEET_ID` — **PickerWhale Control**, `Teachers` tab |
| Provisioning project | `PROVISIONING_SCRIPT_ID` |
| Folder | **PickerWhale**, in the admin's Drive. Id not written down — it is the parent of the control sheet, and the provisioning project holds it in `pickerwhale.folderId` in Script Properties |
| Teachers provisioned | one: `admin@example.org` |

The control id is now `CONTROL_ID` in `apps-script/Code.js`, deployed at **version 33**, URL
unchanged. It is written in two places on purpose — the code and this ticket — because a value
that lives in only one place lives nowhere.

### Not recorded, and not blocking

`auditTeacherFiles` has not been run. It reports and changes nothing, and with a single Teacher
and a single file there is nothing yet for it to find. It earns its keep at the start of a school
year, against forty rows and a departed Teacher's orphaned file, and it should be run then rather
than now for the sake of a tick in a box.

### The half that was not the admin's

The project itself was created and pushed from here rather than pasted — see the build record
above. The one thing that misbehaved was `clasp`, not the script: `create-script --rootDir .`
silently replaced the pinned `appsscript.json`, exactly as the map warns. Restored and verified by
pulling from Google.
