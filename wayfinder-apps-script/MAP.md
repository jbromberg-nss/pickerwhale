# Map: PickerWhale on Google Apps Script

`wayfinder:map` · charted 2026-09-11 · supersedes
the self-hosted map, which stays as the record of the path not taken

## Destination

A **Google Apps Script web app on the district's Workspace** serving the PickerWhale spinning picker and
pod generator. A Teacher builds and keeps their Classes **in the app**; each Teacher's Classes are
stored in a spreadsheet in the admin's folder that the Teacher never sees and needs no access to. The
app inlines the chosen Class into the page at load, so Spins and sorting into Pods cost **zero
round trips**. The script runs as the admin, so **no Teacher authorises anything and there is no
consent screen** — and an email gate, not a secret URL, is what decides who may use it. Done means
a Teacher opens a bookmark on the classroom smartboard, from any network, and it just works.

*Amended 2026-09-14 by [004](tickets/004-teacher-spreadsheet-contract.md).* Storage moved from
each Teacher's Drive to the admin's, and execution from the accessing user to the deployer — the same
destination reached by a different route, and both changes are priced on that ticket.

Vocabulary throughout this map and its tickets is [CONTEXT.md](../CONTEXT.md).

## Notes

**Domain:** K-12 school district IT. Self-hosted replacement for pickerwheel.com, whose
problem is that student names go to a vendor nobody vetted.

**This map carries execution, not just planning**, inherited from the previous effort. The admin's
stated preference is "prototype and have you test first, then adjust", and the destination is a
deployed web app — so wayfinder's plan-only default is **overridden**. Tickets may build and
deploy real things.

**Hard constraint — no real student data.** Claude has no permission to see or handle real
student rosters or class lists. All work uses `samples/roster-sample.csv` (synthetic F1 drivers)
or the 12-class fixture `samples/classes-test.csv`. Teachers, and the admin, put real names into their
own spreadsheets; the agent never does. **This does not expire**, and it is sharper on this
substrate than the last one, because here the agent *could* read a teacher's file if handed
access. It must not be.

**Companion skills are installed now.** The previous map recorded `grilling`, `domain-modeling`,
`prototype` and `research` as missing; they are available under `mattpocock-skills:` and every
decision ticket should consult grilling + domain-modeling. There is still no issue tracker, so
this map runs on the local-markdown tracker (TRACKER.md).

### Decided at charting (no ticket need revisit these)

| | |
|---|---|
| Substrate | **Apps Script HTML Service web app.** Chosen for three reasons that hold: it deletes the routing problem and the missing DNS record, it deletes patching a box nobody tracks, and it puts the admin on one stack with LoanerApp. *"Scalable" was explicitly rejected as a reason* — one classroom at a time is not a scaling problem on either path |
| Class storage | **One folder, one file per Teacher, one sheet tab per Class — all owned by the admin.** *Amended 2026-09-14*: was "owned by that teacher, shared with the admin". Teachers get **no Drive access at all** — the spreadsheet is storage they never see, and Class building happens in the app. Column A, verbatim, no header — but **the tab holds more than column A**: Sessions live in columns beside it, one per row, and a Class's identity is the tab's permanent `getSheetId()`, not its name ([006](tickets/006-where-sessions-live.md)) |
| Execution identity | **Execute as the admin** (`executeAs: USER_DEPLOYING`). *Reversed 2026-09-14 by [004](tickets/004-teacher-spreadsheet-contract.md)* — it was accessing-user, chosen for structural isolation. The admin asked whether a central app could avoid the consent screen, and it can: a Teacher's account never touches Sheets, so **no Teacher authorises anything**. The price is that isolation is now **code-enforced rather than structural**, and `Session.getActiveUser()` is load-bearing rather than avoided — [013](tickets/013-verify-getactiveuser.md) settles whether it works |
| Access management | **The in-app email gate is the access control** — `@example.org` addresses whose local part does *not* end in two digits, the district's student convention. Settled in [009](tickets/009-consent-screen-and-cloud-project.md). The `access` enum has no Group value, so the deployment is `DOMAIN` and students can still reach the URL; the gate is what stops them, it must **fail closed**, and it must gate **every server function** — under execute-as-me an ungated function runs with the admin's authority |
| Load contract | **The class inlines into the page at load**, borrowed from LoanerApp's `doGet` — *"the Roster ships to the browser once at load and all matching is client-side, so the board costs zero round trips to render."* The ~1s `google.script.run` floor may be paid on **save**, never on use |
| Round vs Absence | **Two concepts, not one** ([004](tickets/004-teacher-spreadsheet-contract.md)). *"Jordan is away"* and *"Jordan already had a turn"* have different lifetimes, and merging them would mean marking a child absent purely to stop them being picked twice. Both expire by the **same read-time comparison with a flag choosing the policy** — end of day, or end of Round — so nothing is scheduled and nothing scheduled can fail |
| Autofill | **Dropped.** The admin: *"no need to save the teachers a tiny bit of work once a year."* Building a class is an annual act, not a desk workflow. This is what keeps a central roster out |
| Cold start | A slow first load is an **annoyance, not a dealbreaker** — assumed, twice unchallenged. The design must therefore favour a page teachers open once and leave open. **Still an assumption 2026-09-14**: [002](tickets/002-smartboard-substrate.md) found Apps Script absent from the Workspace SLA, which measures server-side error rate and not latency, so a 10x slowdown returning HTTP 200 is not an incident and there is nothing to check LoanerApp's 5–15s / 60–75s figures against |
| Carried over intact | The wheel prototype, pods, the session model (Teacher → Class → Entry, Session as a frozen snapshot), and the naming and visual rules — all substrate-independent |

**The privacy argument has to stand on its own.** While charting, the case for Google was partly
made on "the district's roster is already in Sheets for LoanerApp." **That was wrong** — the admin:
*"LoanerApp is still on test data."* LoanerApp runs on the F1 fixture and has never held production data. So
per-teacher class lists would be the **first** real student names to enter a Sheet through this
work. The defensible case is that Google is the district's contracted processor while pickerwheel.com is
an unvetted vendor, and that a teacher's own Drive file is a narrower exposure than a central
roster — not that it has already happened. **Changed 2026-09-14** by [004](tickets/004-teacher-spreadsheet-contract.md): the files are now **the admin's**, not each Teacher's. That is the central store the original shape avoided, traded knowingly for permanent rostering access and for files that do not evaporate when staff leave. The exposure becomes one district IT account rather than forty Drives — narrower in one sense, more concentrated in the other. **Strengthened 2026-09-14** by [002](tickets/002-smartboard-substrate.md): Apps Script became a Google Workspace **core service on 2026-06-22**, so it now falls under the same Workspace terms as Drive and Gmail rather than sitting beside them as an add-on.

**What this move throws away**, recorded honestly so nobody rediscovers it as a surprise: the
`.deb`, the systemd units, the hourly backups and rehearsed restore runbook, the Python server,
the secret-URL token scheme, and a working deployment. Roughly six closed tickets of real work.
**It is deleted now.** The old container was decommissioned, and the
`server/`, `packaging/` and `prototypes/` trees left the working copy on 2026-09-21. Git history is
where superseded work belongs; a tree that still looks runnable is where somebody runs it.

**Prior art to read before building:** `LoanerApp/apps-script/Code.js` (1949
lines; `doGet` at 398) and `Client.html` (1122 lines; `search()` at 457). Two patterns port
directly — inlining the data at load, and the **unprotected paste tab plus script-owned canonical
tab** (`Roster_Incoming` / `Roster`) that stops a teacher's hand-editing from breaking the app.

**Standing gotchas:** write scripts with the Write tool, not `cat <<'EOF'` heredocs. Never write
credentials into a repo file — record a pointer. **A probe without a control is not a fact.**

**Never call `DriveApp`, and pin `oauthScopes` explicitly in the manifest.** One stray `DriveApp`
call silently upgrades every teacher from the Sensitive `spreadsheets` scope to the **Restricted**
`drive` scopes, and because scopes are inferred from the code, nothing warns you — the next
teacher to authorise just sees a worse screen. Pinning the list in `appsscript.json` makes the
consent string a reviewed decision rather than a side effect of an import.
**Stagger the invitations.** There is a documented per-app rate limit on new-user authorisations
with no published number, so inviting forty teachers in one morning is a risk that costs nothing
to avoid.

**`clasp create-script --rootDir .` overwrites an existing `appsscript.json`.** It prints
`Cloned one file..` and replaces the manifest with a default one, silently dropping the `webapp`
block and the pinned `oauthScopes` — the two things this map insists are reviewed decisions.
Restore the manifest from git immediately after creating a script, and read it before `clasp
push`. Found while deploying [013](tickets/013-verify-getactiveuser.md)'s probe.

**Never run bare `clasp deploy`.** Updating an existing deployment keeps its URL, so teacher
bookmarks survive — but bare `clasp deploy` silently creates a **new** deployment on a **new**
URL while the old one stays live serving old code forever. No error, no symptom: the teacher
simply never receives the fix. Create the deployment once, record its ID in
[003](tickets/003-project-and-clasp-path.md), and always `clasp redeploy <thatId>` — wrapped in a
script so the unsafe form cannot be typed by accident.

**`<meta viewport>` written into the HTML file is silently discarded.** HTML Service strips it;
it must be set server-side with `.addMetaTag('viewport', …)`, and only four tag names are
accepted. Documented by Google, and worth an afternoon of confusion to anyone who misses it.

**Use Pointer Events, never Touch Events.** A smartboard is a touch device, and MDN warns that
many browsers disable the Touch Events API on desktop devices *even ones with touch screens*. A
wheel bound to `touchstart` can work perfectly under a mouse and do nothing at all under a finger
on the actual board — the most likely way the port fails silently on real hardware.

**Probes from this workstation run through the district web filter.** The district's TLS-inspecting content
filter 302s to `web-filter.example` and then to an Azure SSO login, so a research agent
fetching Google's own pages can get an SSO page instead and mistake it for a finding. Check what
came back, not just that something did.

**The glossary is [CONTEXT.md](../CONTEXT.md)** — Teacher, Entry, Class, Spin, Round, Picked,
Absence, True Random, Pod, Session, Session Claim. Use those words; do not invent synonyms.
Two in particular: **"tab" is banned on its own**, because a *browser* tab and a *sheet tab* are
both in play — say **Session Claim** for the browser side and **sheet tab** for storage. And
**Entry, never "name"**, because an Entry may be a topic.

**Never share the PickerWhale folder — only ever files, and under the current design not even
those.** A folder shared to Teachers exposes every Teacher's file to every Teacher, which is the
exact failure the one-file-per-Teacher structure exists to prevent.

**The five-minute trigger and the Run button are not independent.** Provisioning answers "has
this address got a file?" by reading column B, which is written only *after* the file is created,
so two overlapping runs both see every row as unprovisioned. On 2026-09-17 a manual run inside the
trigger's five-minute window made **two files for every Teacher on the list**. `LockService` now
serialises `provisionTeacherFiles`, and `trashUnclaimedEmptyFiles` cleans up after it. The general
lesson is that **anything creating Drive files on a timer needs a lock**, and that a
read-then-create with the write at the end is a race wearing an idempotence costume.

**Every server function must run the email gate, not just `doGet`.** Under execute-as-me an
ungated function executes with the admin's authority against the admin's files. A gate on the page entry
point alone is not a gate.

## Decisions so far

- [What does "execute as the accessing user" actually cost a teacher?](tickets/001-execute-as-user-and-consent.md):
  **keep it — the isolation is real and documented, but the bill is the consent screen and it is
  bigger than charting assumed.** `SpreadsheetApp.openById()` needs the **Sensitive**
  `auth/spreadsheets` scope, which tells a teacher *"See, edit, create, and delete **all** your
  Google Sheets spreadsheets"* in order to open one file they own; `DriveApp` is worse
  (**Restricted** `drive`), and `drive.file` is not offered by the built-in services at all. The
  unverified-app interstitial is a **non-issue** in-domain. Two things are worse than the map
  recorded: **there is no Google Group audience** — the `access` enum has four values and none is
  a group — so `DOMAIN` means students, and under accessing-user a **student is shown a consent
  screen asking for the Sensitive Sheets scope before `doGet` runs**, which no in-code gate can
  prevent because consent precedes execution. LoanerApp settles none of this: on disk it is
  `USER_DEPLOYING` / `DOMAIN`, the opposite mode, so **no librarian has ever seen a consent
  screen for it.** Graduated [the Admin console check](tickets/008-workspace-admin-api-controls.md)
  and [the consent-screen fork](tickets/009-consent-screen-and-cloud-project.md); full findings,
  with five unknowns left explicitly open, in [research/001-execute-as-user.md](research/001-execute-as-user.md).
  **Overtaken 2026-09-14** by [004](tickets/004-teacher-spreadsheet-contract.md): the execution mode
  it endorsed was reversed, so the consent costs priced here **no longer apply to Teachers**. The
  research stands; what it was deciding does not. Read it for the scope and audience facts, not
  for the recommendation.


- [Does an Apps Script web app work on a classroom smartboard?](tickets/002-smartboard-substrate.md):
  **yes — but the big-screen requirement is met by the browser, not by the page.** The Fullscreen
  API is the wrong lever: it is gated by *Permissions Policy*, not the sandbox, its default
  allowlist is `'self'`, and the frame is cross-origin — Google documents it neither way and the
  district's TLS-inspecting filter blocked every probe, so it is formally
  undetermined. It also **does not need settling**: F11 and a managed-Chrome desktop icon
  (`default_launch_container: window`) are user-agent behaviour that sandboxing provably cannot
  touch. Cold start is **unchanged and structurally unmeasurable** — Apps Script became a
  Workspace **core service on 2026-06-22** yet is still absent from the SLA, which measures
  server-side error rate and not latency, so a 10x slowdown returning HTTP 200 produces no
  incident; LoanerApp's 5–15s / 60–75s figures are carried forward as neither confirmed nor refuted.
  Bookmarks **survive** redeploys. Graduated [the district web filter](tickets/010-district-web-filter.md)
  from an unasked-for finding: the app depends on **two** hosts, and if one passes the filter and
  the other does not, the page loads and the wheel never appears — which reads as a broken app,
  not a blocked site. Full findings, 71 claims each tagged DOCUMENTED / INFERRED / UNSOURCED, in
  [research/002-smartboard-substrate.md](research/002-smartboard-substrate.md).

- [The teacher's spreadsheet: what is the contract, and what happens when they break it?](tickets/004-teacher-spreadsheet-contract.md):
  **the spreadsheet is storage, not a contract** — the admin: *"teachers never have to see the
  spreadsheet... class building happens on the app."* Nobody mangles a schema they never open, so
  LoanerApp's paste-tab split is **not** borrowed. One folder, one file per Teacher, one sheet tab per
  Class, all **the admin's**; column A verbatim, no header, because Entries are labels and topics must
  work. Class names inherit Sheets' tab rules, rejected with a message rather than silently
  rewritten, knowingly trading naming freedom for a tab strip the admin can scan. **The ticket forced a
  bigger change than itself:** asked whether a central app could dodge the consent screen, the
  answer was yes — the deployment flips to **execute as the admin**, and no Teacher authorises
  anything. The price is stated on the ticket rather than buried: isolation moves from the runtime
  into the code, the email gate becomes the **primary** access control rather than defence in
  depth, `getActiveUser()` becomes load-bearing, quota concentrates on one account, and Teachers
  lose any way to reach their own data outside the app. Also settled **Round and Absence as two
  concepts**, expiring through one read-time comparison with a flag choosing the policy.
- [The consent screen a teacher sees, and the Cloud project that decides it](tickets/009-consent-screen-and-cloud-project.md):
  **the fork dissolved rather than being chosen.** With no Teacher consent screen left to word,
  the default Cloud project is fine, the Picker is unnecessary, and the re-authorisation trap that
  made this decide-early-or-never is gone. What survives is the gate specification: `DOMAIN`
  audience, `@example.org` minus trailing two digits, **fail closed**, on **every server function**
  — because under execute-as-me an ungated function runs with the admin's authority.

- [Where do saved sessions and pods live now?](tickets/006-where-sessions-live.md): **the
  spreadsheet is the single source of truth, `localStorage` keeps exactly one thing, and the two
  hold disjoint data so nothing is ever reconciled.** Entries, Sessions and Pods go in the Class's
  own sheet tab — column A Entries as [004](tickets/004-teacher-spreadsheet-contract.md)
  specified, Sessions one per row beside it, name in plain text so the admin can read them; **Picked
  and Absence live in `localStorage` and are never written to the sheet**, because writing on
  every Spin would violate the load contract and holding them only in memory would let a reload
  re-pick a child who already had a turn. **`PropertiesService` was disqualified, not rejected**:
  under `USER_DEPLOYING` the User store keys to the *effective* user, so all forty Teachers would
  share the admin's one store — and it would have passed every test the admin ran alone, breaking as silent
  cross-contamination the moment a second Teacher used it. `CacheService.getUserCache()` is out
  on identical grounds. The device-change question **dissolved** — the board is a display, not a
  computer, so 020's one-laptop reasoning
  survives. **A Class's identity is its tab's permanent `getSheetId()`**, which cost nothing and
  stops a rename silently orphaning saved Pods; the name is now a label, written to
  [CONTEXT.md](../CONTEXT.md). Sessions are **one per row** because 100 of them in a single cell
  would exceed the 50,000-character ceiling — it would have worked in testing and failed months
  in. Entries **autosave**, Sessions save **only when asked**, and a failed write shows a
  persistent unobtrusive *"not saved"* marker rather than a modal in front of 25 children.
  Findings: [research/006-session-storage.md](research/006-session-storage.md).

- [Does the district's Workspace admin allow this app to run at all?](tickets/008-workspace-admin-api-controls.md):
  **allowed.** The admin, from the Admin console: *"yes, it's allowed on the workspace."* The one thing
  that could have stopped the project dead is not present — no allowlisting request, no lead time,
  no calendar problem. Unblocks [003](tickets/003-project-and-clasp-path.md), which now waits only
  on [013](tickets/013-verify-getactiveuser.md). Recorded as a **narrower answer than the ticket
  asked for**: the *blocked / limited / trusted* setting and the allowlist process were not
  established, only that the app is permitted — so if the app's scopes or Cloud project ever change
  enough to look like a different app, re-check rather than assuming this carries.

- [Do both Apps Script hosts pass the district web filter?](tickets/010-district-web-filter.md):
  **both pass.** `script.google.com` and `script.googleusercontent.com` are allowed, so the
  split-host failure — a page that loads a frame while the wheel never appears, reported as "the
  app is broken" rather than "a site is blocked" — will not happen. Unblocks
  [005](tickets/005-port-wheel-and-pods.md) from the filter side. **"Allowed" is not "passes
  through unmangled"**: the web filter's TLS inspection is live and provably rewrites Google traffic, so
  whether it breaks the frame in practice, and whether any of this differs by segment or on the
  student policy, are left to the first real-smartboard run rather than treated as settled.

- [Automate creating the per-Teacher files](tickets/012-provision-teacher-files.md): **written,
  syntax-checked, and never run** — [`provisioning/`](../provisioning/). Input is a flat list of
  addresses and nothing else (the admin: *"we can just use email address only"*), which needs no
  convention and no ambiguity to resolve, because the address is the only identifier the rest of
  the system has. The mapping lives in an inspectable **control spreadsheet**, not
  `ScriptProperties`. Two things the ticket did not ask for and needed: it **must be its own Apps
  Script project**, because it calls `DriveApp` and scopes are inferred from code, so pasting it
  into the web app would silently upgrade that project to the Restricted `drive` scopes; and each
  Teacher file **carries its own address in developer metadata**, because the admin hand-edits column A
  beside row-aligned script data, and a paste that shifts rows would otherwise hand one Teacher
  another Teacher's Classes with nothing erroring anywhere. Student addresses and duplicates are
  refused; `auditTeacherFiles` surfaces a departed Teacher's file without deleting it; nothing is
  ever shared. **Weaker than backups on the old map, which
  was closed only after the restore was rehearsed** — this has no Google account to run against
  yet, and a failing first run reopens the ticket rather than being patched quietly.

- [Does getActiveUser return an email under execute-as-me?](tickets/013-verify-getactiveuser.md):
  **yes, observed with a control.** A second Workspace account hitting the deployed probe was
  seen as `techsupport@example.org` while `getEffectiveUser()` stayed `admin@example.org` — a real
  address for a non-deployer, and the two calls demonstrably not confused. The documented
  same-domain carve-out that [004](tickets/004-teacher-spreadsheet-contract.md) was resting on is
  now fact rather than a reading, so **the execute-as-the admin flip stands and 004 does not reopen**.
  Addresses arrive lowercase. Two things it did **not** settle, both recorded on the ticket rather
  than glossed: the **failure shape was never observed** — no visit failed, and a single-domain
  Workspace may offer no way to provoke one, which does not block only because
  `currentTeacher_()` fails closed against all four shapes instead of against the expected one;
  and **no student ever opened it**, so the trailing-two-digits rule remains an assumed
  convention guarding the primary access control, graduated to
  [014](tickets/014-verify-student-refusal.md). Unblocks
  [003](tickets/003-project-and-clasp-path.md), and through it the whole build chain.

- [Stand up the PickerWhale Apps Script project](tickets/003-project-and-clasp-path.md):
  **deployed, gated, and on the safe redeploy path.** Standalone project
  `APP_SCRIPT_ID`, one versioned deployment, URL and
  ids recorded on the ticket. The admin loaded it and saw the card, so the whole chain is observed
  rather than assumed — and the gate did not merely compile, it **ran and allowed the right
  person** on a real request. Three things worth carrying: the manifest was verified by pulling
  from Google rather than reading the file on disk, because `clasp create-script` had silently
  replaced it; `redeploy.sh` was **exercised**, taking one deployment through three versions with
  the URL unchanged and refusing to run without a description; and `whoAmI` was deleted once
  013 closed, so no diagnostic is left lying around. **Flagged, not decided:** creating the
  project made `admin@example.org` the deploying identity, which under execute-as-deployer
  *is* the access to every Teacher spreadsheet — reversible now, expensive once
  [provisioning](tickets/012-provision-teacher-files.md) runs and files start being owned.
  Unblocks [005](tickets/005-port-wheel-and-pods.md).

- [Does the gate actually refuse a student?](tickets/014-verify-student-refusal.md): **open.**
  Graduated from 013. `/\d\d$/` on the local part has never met a real student address, and it
  fails in the direction that matters — open, not closed. Does not block building; blocks
  **handing teachers the URL**, which is when the gate starts guarding something.

- [Run provisioning for the first time](tickets/015-run-provisioning.md): **it ran, first time,
  and column E read `OK`.** A script written and syntax-checked against no Google account did
  what it was written to do, so [012](tickets/012-provision-teacher-files.md) does not reopen.
  The **PickerWhale** folder, the **PickerWhale Control** sheet
  (`CONTROL_SHEET_ID`) and one Teacher file exist in the admin's Drive;
  the control id is now `CONTROL_ID` in `Code.js` and on the ticket, because a value that lives
  in only one place lives nowhere. The provisioning project is
  `PROVISIONING_SCRIPT_ID`, created and pushed with `clasp`
  rather than pasted — which settles the *"clasp is not wired up here"* note that
  [012](tickets/012-provision-teacher-files.md) left open. **The one thing that misbehaved was
  `clasp`, not the script**: `create-script --rootDir .` silently replaced the pinned
  `appsscript.json`, exactly as this map warns, and the manifest was verified by pulling from
  Google rather than by reading the file on disk. `auditTeacherFiles` was **not** run and is
  recorded as such — with one Teacher and one file it has nothing to find, and it earns its keep
  in September against forty rows and a departed Teacher's orphan.

- [How does the web app find a Teacher's spreadsheet?](tickets/016-find-the-teacher-file.md):
  **the control sheet is the mapping, its id is a constant in `Code.js`, and a Teacher with no
  file provisions themselves.** The id is a constant rather than a Script Property because the
  failure modes are not symmetric — a wiped property is a value nobody can restore from anywhere,
  a wrong constant is a redeploy. The mapping is cached in the **script** cache keyed by address
  (the User store keys to the *effective* user under `USER_DEPLOYING`, so it would be one shared
  store for forty Teachers — [006](tickets/006-where-sessions-live.md)'s reasoning again), six
  hours, and **self-healing rather than invalidated**: a newly provisioned Teacher was never
  cached so is never stale, and a *changed* mapping is caught free by the developer-metadata check
  that has to happen anyway. Nothing has to remember to clear anything, which matters because a
  cache with a manual invalidation step is stale the one time it counts. The admin asked whether the
  app could just create the file itself; the literal answer is **no** — `SpreadsheetApp.create()`
  is within the pinned scopes but *moving the new file into the PickerWhale folder needs
  `DriveApp`*, the one call this project may never make. So self-service is **split across the
  scope boundary**: the web app appends the address to column A of the control sheet, and the
  provisioning project drains the queue on a five-minute trigger. The Teacher sees a card that
  says what is happening and a **Check again** button. A broken mapping **fails closed on every
  load, cache hits included** — an empty Class list would be the dangerous version of that card,
  because it looks like a Teacher with no Classes and a Teacher would believe it. Also settled,
  unasked: **a tab with no kind metadata and no Entries is not a Group**, so nobody opens the app
  to a Class called `Sheet1`.

- [Does the gate actually refuse a student?](tickets/014-verify-student-refusal.md): **yes,
  observed with a real student account and a control.** Two independent layers, verified
  separately because the first test only exercised one of them. The district's **Chrome URL
  allowlist policy** stops a student on a managed device before `doGet` runs at all; a student on
  a **personal device**, off that policy, reached the deployment and got the refusal card. So
  `/\d\d$/` is no longer an assumption that had never met the thing it describes — it met one
  and **failed closed**. With [013](tickets/013-verify-getactiveuser.md) that makes the whole chain
  observed rather than reasoned: a real address arrives through `getActiveUser()`, the rule reads
  it, the card renders, and no data is built for a refused visitor. **Still assumed**: the
  convention itself, that *every* district student address ends in two digits — recorded with what a
  failure would actually cost, which is one junk spreadsheet and a visible row in the control
  sheet, and **not** another Teacher's Classes, because the file lookup resolves from the caller's
  own address and refuses any file whose metadata names somebody else. **Unblocks handing teachers
  the URL.**

- [Write Classes back to the sheet](tickets/018-write-classes-back.md): **entries, names, creation
  and deletion all reach the spreadsheet**, exercised by the admin on the real file. Two firsts here:
  these are the first functions on this project **callable from the page**, so each runs the gate
  and then resolves the spreadsheet from the caller's own address — note what is absent from both
  signatures, a **file id**, because the page never says which file to write to and could not be
  believed if it did. **`save()` turned out to be the wrong seam** and wiring it as
  [005](tickets/005-port-wheel-and-pods.md) advertised would have been a quiet disaster: it is
  called from marking someone absent and from rearranging Pods, so it would have written on every
  Spin. **Deletion hides and tags rather than removes** (the admin's call): a removed tab takes every
  Entry with it, a Teacher has no Drive access and so no undo, and the button is one mis-tap from
  being pressed in front of a class — verified end to end, including the unhide. Four defects only
  a real deployment produced, all fixed; the one worth carrying is that **column A is forced to
  plain-text format**, or Sheets reads an Entry beginning with `=` as a formula and a topic called
  `007` as the number 7. The admin on the round-trip counter, now split into saves and
  lesson-time calls: *"the judge call count is perfect."*

- [Sessions and Pods in the sheet](tickets/019-sessions-in-the-sheet.md): **the Logbook is back**,
  to [006](tickets/006-where-sessions-live.md)'s layout exactly — column C the name in plain text,
  D the JSON, E the Group's current Pods, **one Session per row** because a hundred in one cell
  would pass every test and then hit the 50,000-character ceiling months later. Sessions **inline
  with the page**, because loading one is *use* and the load contract permits the round-trip floor
  on a save and nowhere else. Loading **replaces** rather than merges, behind a question: a merge
  is the only place inconsistency could enter, so there is none, and consequently nothing anywhere
  reconciles a Session against the Class it has drifted from. **Arranging Pods is saving them** —
  coalesced to one write per pause rather than one per drag. Deleting a Session clears **columns C
  and D, not the row**, because deleting the row would take an Entry out of column A with it and
  nobody would notice until a child was missing from the wheel.

- [Rounds, True Random, and what a Picked Entry looks like](tickets/011-wheel-rounds-and-true-random.md):
  **narrowed to the part that was a defect, and the fade moved from the names to the wheel.** The
  ticket asked for Picked Entries to stay on the rim, dimmed; the admin's answer was better — *"let the
  wheel go down to a single option, then 0 fades out the wheel and presents a reset button"*. **A
  shrinking wheel is honest**: with one name left there is one name left, and a rim of faded wedges
  the pointer is quietly forbidden to land on is decoration pretending to be a mechanism, bought at
  the price of three open questions about contrast, colour-blindness and what tapping one does.
  What was actually wrong needed no design at all: `liveEntries()` empties on the last pick and
  `spin()` returns on its first line, so **the Spin button silently did nothing** — a dead end a
  Teacher meets in front of a class and reads as a broken app. Now the wheel and the whale recede
  to 8% over 0.7 s and a sentence takes their place — *"Everyone has had a turn"* and **Start a new
  round** — with the Spin control withdrawn because there is nothing to spin, and Space rebound to
  the new Round because a Teacher's hand is already on it. Settles the interaction the ticket
  flagged: **an absent Entry neither blocks the Round from ending nor ends it early**, because
  `liveEntries()` already excludes absences and the two concepts stay separate as
  [004](tickets/004-teacher-spreadsheet-contract.md) insisted. **True Random needed no building** —
  it is *Remove names once picked*, unticked, and has been since the port.

- [Going to production: what the handover consists of, and what happens to
  clasp](tickets/020-going-to-production.md): **nobody who gets the link ever waits, the link is
  the whole rollout, and `clasp` becomes session-scoped.** The five-minute wait is **avoided rather
  than shortened** — the admin types a small named set of addresses into column A and runs
  `provisionTeacherFiles` once, so the pending card is on no invited Teacher's path. A one-minute
  trigger buys fifty-nine seconds for people who mostly do not exist; a synchronous `UrlFetchApp`
  call into the provisioning project would remove the wait entirely and was rejected for bridging
  — permanently, over the network — the exact scope boundary the two-project split exists to
  enforce. The self-service queue **stays**, now serving only the unanticipated arrival.
  **`clasp logout` at go-live, `clasp login` per work session**: the point is not tidiness but that
  `clasp` can push code into the provisioning project, which holds full `drive` and runs as the admin —
  so the no-real-student-data constraint stops being a promise and becomes an absent credential.
  Price: an interactive login before every future fix. Found on the way and not asked for: the
  pending card tells a first-time Teacher to reload, which is the wrong person to give that job to,
  so it must poll and must **give up at three minutes naming the admin** rather than spin forever over a
  dead trigger — [021](tickets/021-pending-card-recovers.md).

## The wiring, charted 2026-09-16

Not a section the map format calls for — a note, because the route from here is a straight line
and a reader should not have to reconstruct it from six ticket bodies. **Everything below waits
on one thing that is not code:** [012](tickets/012-provision-teacher-files.md) closed with the
provisioning script written and never run, so no Teacher spreadsheet exists anywhere.

**Done 2026-09-16.** All five are closed and deployed, in one afternoon: provisioning run, the
Teacher file found, real Classes read, written back, and Sessions in the sheet. A Teacher now
opens a bookmark, builds a Class in the app, and it is there tomorrow. With
[014](tickets/014-verify-student-refusal.md) also closed, **nothing on this map blocks handing
teachers the URL.**

What the chain cost that the charting did not predict: the decision in the middle
([016](tickets/016-find-the-teacher-file.md)) was reshaped by a question of the admin's rather than by
its own four bullet points — *can the app just make the file itself?* — and the answer, **no,
because moving it into the folder needs `DriveApp`**, is what produced the two-project
self-service design. And [018](tickets/018-write-classes-back.md) found that the seam
[005](tickets/005-port-wheel-and-pods.md) had carefully prepared was the wrong function, which is
the sort of thing a build ticket exists to discover.

[Run provisioning](tickets/015-run-provisioning.md) → [find the Teacher's
file](tickets/016-find-the-teacher-file.md) → [read real
Classes](tickets/017-read-real-classes.md) → [write them
back](tickets/018-write-classes-back.md) → [Sessions in the
sheet](tickets/019-sessions-in-the-sheet.md).

Only the second is a decision; the rest is typing against decisions
[004](tickets/004-teacher-spreadsheet-contract.md) and
[006](tickets/006-where-sessions-live.md) already made. The decision is forced by the map's own
rule that the web app must **never call DriveApp**: it cannot search Drive for a Teacher's file,
only open one by id, so how the mapping reaches it — and what happens when it is missing, stale
or wrong — has to be settled rather than typed.

## Not yet specified

- **Accessibility** — colour-blind-safe wheel segments, motion sensitivity for the spin, screen
  reader behaviour. Carried unresolved from the previous effort; still expected to graduate out of
  prototype work. **Narrowed 2026-09-16** by [011](tickets/011-wheel-rounds-and-true-random.md):
  the one place a colour-only cue was about to be introduced — a faded Picked Entry on the rim —
  was not built, so nothing new was added to this patch. Motion sensitivity is partly handled
  already: `prefers-reduced-motion` shortens the spin and turns off the flashes and the
  end-of-Round fade.
- ~~**Rollout and teacher-facing docs**~~ — **ruled out of scope 2026-09-17** by
  [020](tickets/020-going-to-production.md). There is no invitation email; the link is the rollout.
  See **Out of scope**.
- **Offline behaviour on this substrate.** A LAN-hosted box survived a WAN outage; this does not.
  **Narrowed sharply by [006](tickets/006-where-sessions-live.md)**, which splits the failure in
  two. A page **already open** barely notices: the Class inlined at load, Picked and Absence are
  in `localStorage`, so Spins and Pod edits keep working through a drop, and the only casualty is
  a write, which surfaces as the *"not saved"* marker. A page that needs **loading** during an
  outage gets nothing at all, and no amount of client storage fixes that. So what remains is
  whether the second case is worth spending anything on — still fuzzy, still waiting on
  [005](tickets/005-port-wheel-and-pods.md) to prove the load contract in practice.
- **A copy a Teacher owns.** With no Drive share, a Teacher cannot reach their own Class list if
  the app is down — they typed it and cannot see it. A CSV export matters more than it did when
  the file was theirs. Not on the route to the destination, so noted rather than ticketed.
- **Whether a teacher ever needs a class on two devices at once**, and what that means for a
  single spreadsheet as the source of truth.

## Out of scope

- **Self-hosting: the LXC, the `.deb`, systemd, backups, the secret-URL scheme, and the whole
  network question.** Superseded by this map's destination, not solved. See
  the self-hosted map, which stays intact as the record.
- **A central or district-wide roster, and autofill against it.** Ruled out 2026-09-11. The admin:
  *"no need to save the teachers a tiny bit of work once a year."* Teachers maintain their own
  class lists; nothing central holds student names.
- **Roster / CSV import, Google Classroom, and direct SIS integration.**
- **The rest of pickerwheel.com** — number picker, yes/no, letter picker, dice, coin.
- **Student-facing accounts or any student-facing feature.** Students authenticate to Workspace
  already; the app is not built for them and does not know they exist.
- **An invitation email and teacher-facing documentation.** Ruled out 2026-09-17 by
  [020](tickets/020-going-to-production.md). The admin: *"no invitation email, just give me a link to
  share."* The set is small enough to tell in person, and every uncertain path in the app already
  ends on a card that explains itself and names the admin — a document explaining an app that explains
  itself is work the product has already done. This leaves **Not yet specified** with nothing about
  rollout in it, deliberately.
- **A self-recovering pending card.** [021](tickets/021-pending-card-recovers.md), charted and
  closed unbuilt the same day. The admin: *"new staff can just do the 5 minute thing."* The card is met
  once, by a new staff member, not mid-lesson — and the one argument with a failure story behind it
  (that an endless card is where a dead provisioning trigger would hide) is answered for free by
  running `showProvisioningTrigger`. Returns if somebody is actually stranded on it.
- **Shortening the five-minute provisioning wait, by any mechanism.** Ruled out 2026-09-17 by
  [020](tickets/020-going-to-production.md): pre-provisioning removes the wait for everyone who is
  invited, so the interval is only ever paid by an unanticipated arrival, once. The trigger stays
  at five minutes and the two-project scope boundary stays un-bridged. This returns only if
  PickerWhale ever has to onboard people the admin does not know in advance.
