# PickerWhale — Apps Script project

The web app teachers use. Stood up by
[ticket 003](../wayfinder-apps-script/tickets/003-project-and-clasp-path.md); the wheel and pods
arrived with [ticket 005](../wayfinder-apps-script/tickets/005-port-wheel-and-pods.md), which is
what it serves now.

Groups come from the Teacher's own spreadsheet, found through the control sheet that
[provisioning](../provisioning/) maintains —
[016](../wayfinder-apps-script/tickets/016-find-the-teacher-file.md) decided how, and
[017](../wayfinder-apps-script/tickets/017-read-real-classes.md) built it. **Nothing is saved
yet**: edits to a Group last until the page is reloaded, and writing them back is
[018](../wayfinder-apps-script/tickets/018-write-classes-back.md).

The point of this build is the load contract — the Groups travel inlined in the page, and after
that the page never calls the server. `Client.html` counts every `google.script.run`, `fetch`
and `XHR` the page makes, in `CALLS`, with saves counted apart in `SAVES`; the difference should
never leave zero during a lesson. The **Judge** panel that used to display this on the board was
removed once the build it was written to judge was finished — the counters remain, readable from
the console.

`CONTROL_ID` at the top of `Code.js` is the one piece of configuration this project cannot
discover for itself. It is a constant, not a Script Property, so that it is recorded somewhere a
person can read — the reasoning is on
[016](../wayfinder-apps-script/tickets/016-find-the-teacher-file.md).

| | |
|---|---|
| Script id | `APP_SCRIPT_ID` |
| Deployment id | `DEPLOYMENT_ID` — also in `.deployment-id` (untracked) |
| `/exec` URL | https://script.google.com/a/macros/example.org/s/DEPLOYMENT_ID/exec |

## Standing it up — done 2026-09-16

The project exists and is deployed; this section is the record of how, not a to-do. `clasp` is
authenticated as `admin@example.org`, which under execute-as-deployer is also the identity
that will hold every Teacher spreadsheet.

**`clasp create-script --rootDir .` overwrites `appsscript.json` with a default one.** It says
`Cloned one file..` and silently drops the `webapp` block and the pinned `oauthScopes`. Restore
it from git before pushing, and confirm what actually landed with a `clasp pull` into a scratch
directory — it was verified that way here.

```
clasp login                                   # interactive; opens a browser
cd apps-script
clasp create-script --type standalone --title PickerWhale --rootDir .
clasp push
clasp create-deployment --description "initial"
echo '<deploymentId it printed>' > .deployment-id
```

Then open the `/exec` URL. You should see the hello card. Record the script id, deployment id and
URL in the table above **and** on ticket 003.

**From then on, only ever `./redeploy.sh "what changed"`.** Never `clasp deploy` again — see
below.

## Why `redeploy.sh` exists

Bare `clasp deploy` creates a **new** deployment on a **new** URL while the old one stays live
serving old code forever. No error, no symptom: the teacher simply never receives the fix.
`redeploy.sh` always updates the one recorded deployment, so the URL teachers bookmarked keeps
working, and it refuses to run at all if the deployment id has not been recorded. The unsafe form
cannot be typed by accident.

## What is here

- `appsscript.json` — `USER_DEPLOYING` / `DOMAIN`, with `oauthScopes` **pinned explicitly** to
  `spreadsheets` and `userinfo.email`. Pinning makes the scope list a reviewed decision rather
  than a side effect of an import.
- `Code.js` — `doGet`, the access gate, and the boot payload that inlines the Classes.
- `Index.html` — two branches decided server-side: the app for a Teacher whose spreadsheet
  opened, and one card for everybody else. The card carries three meanings and the difference
  between them is entirely its copy — **refused** (not staff), **pending** (staff, being
  provisioned, with a *Check again* button) and **error** (something is wrong and the app has
  stopped rather than guess). A visitor who gets the card receives no data and no script at all;
  the data is absent, not hidden.
- `Styles.html` — off-white with red trim, sized to be read from the back of a room, with no
  `prefers-color-scheme` dependence: a smartboard's theme is whatever the machine was left on.
- `Client.html` — the wheel, the pods and the reveal, ported from
  `server/static/app.html` with the server sync, the Logbook and the setup wizard removed.

`Fixture.js` is **gone**, deleted by
[017](../wayfinder-apps-script/tickets/017-read-real-classes.md) rather than kept as a fallback:
a fixture that loads when the real read fails is a page that looks like it worked while showing a
Teacher somebody else's synthetic drivers. The sample Groups it held now live in
`tools/preview-groups.js`, which the preview renderer uses and which is never pushed here. The
shape survived it: `{ id, kind, name, entries }`, with `id` a number because a Group's identity
is its sheet tab's permanent `getSheetId()`, never its name.

## The Log

Every load, every save and every refusal writes a row to a **Log** tab on the control
spreadsheet, so a Teacher reporting “it is broken” can be answered by looking. The page also
reports a JavaScript error inside the frame, once per load — otherwise that failure is
completely invisible from outside the iframe.

**No student names, no Group names, no Session names.** A Group is identified by its sheet id
and its size, which is what a troubleshooting question actually turns on. The one gap is that a
thrown JavaScript error could in principle quote a value; those are truncated, and the gap is
written down rather than assumed away.

The row is written inside `doGet`, so the load pays for it — the alternative was the page
reporting itself after render, which would put a round trip on every load and destroy the
property this design exists to keep. The cost is measured rather than assumed: `doGet` returns
it to the page as `BOOT.logMs`. `LOGGING` at the top of `Code.js` turns it all off in one
line. The oldest rows are trimmed once there are more than 5,000.

## Two rules this project must not break

**Never call `DriveApp` here.** Apps Script infers a project's scopes from its code, so one
`DriveApp` call silently upgrades this project to the Restricted `drive` scopes, with no warning.
Provisioning needs Drive and therefore lives in [its own project](../provisioning/).

**Every server function calls `currentTeacher_()` first, not just `doGet`.** Under execute-as-me
an ungated function runs with the admin's authority against the admin's files. The deployment is `DOMAIN`
because the access enum has no Google Group value, so students can reach the URL; the gate is what
stops them, and it fails closed against every shape `getActiveUser` can fail in — empty string,
null, undefined, or a throw.

The gate went in with the very first page deliberately. A project that starts ungated and gets
gated later is one forgotten function away from serving a student with the admin's credentials.

The cheapest way to gate a function that has no business being called at all is to make it
uncallable: **a trailing underscore**. `include` was a plain global from ticket 003 until 005
renamed it `include_`, which meant any domain account could have called
`google.script.run.include('Styles')`. It only ever returned this project's own HTML, so nothing
leaked — but the rule is the rule, and `currentTeacher_` and `classesFor_` follow it for the same
reason. Private functions are still visible to the template engine, which runs in the script's own
scope.

## `whoAmI` is gone

It existed to settle [ticket 013](../wayfinder-apps-script/tickets/013-verify-getactiveuser.md),
which closed on 2026-09-16 — `getActiveUser()` does return real addresses for non-deployers, and
`getEffectiveUser()` correctly stays the admin. That was settled on a throwaway project instead, so
this one never needed the diagnostic, and it was removed rather than left lying around. The
remaining student-refusal check is [014](../wayfinder-apps-script/tickets/014-verify-student-refusal.md)
and still runs against that throwaway.
