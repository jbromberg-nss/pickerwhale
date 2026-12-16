---
id: 001
labels: [wayfinder:research]
state: closed
assignee: claude
blocked_by: []
---

# What does "execute as the accessing user" actually cost a teacher?

## Question

The map decided the script **executes as the accessing user**, because that makes "a teacher
cannot read another teacher's classes" a property of the runtime rather than of correct code.
Everything downstream rests on that working. Nobody has verified it, and LoanerApp deliberately
never did — its `getActiveUser` ticket
was closed unresolved when attribution got dropped.

Find out, from primary sources:

- **The two execution settings.** What "Execute as: User accessing the web app" versus
  "Execute as: Me" actually changes about which Drive files the script can open, and whether a
  web app can be deployed that way to a Workspace domain at all.
- **First-run consent.** What a teacher sees the first time. Which OAuth scopes are requested
  to open *one* spreadsheet they already own — specifically whether `drive.file` suffices or
  whether it escalates to full `spreadsheets` / `drive` scope, because a scary consent screen
  is a rollout problem, not a technical one.
- **The unverified-app warning.** Whether an internal Workspace-owned script triggers the
  "Google hasn't verified this app" interstitial, and what an admin can do about it. This has
  sunk more internal tools than any technical limit.
- **Access scoping options.** "Anyone with the link", "Anyone at the district", and whether a narrower
  audience (a Google Group) is available on a Workspace web app deployment. Students are in
  the same domain, so "Anyone at the district" is not the same as "teachers".
- **Whether LoanerApp's live deployment already answers any of this.** Its project is deployed with
  two deployments live; what its access setting is, is a fact on disk and in the Apps Script
  console, not a thing to guess.

Record what is documented versus what is inferred, and cite sources with dates — the previous
effort was burned by a probe with no control.

## Answer

Full findings, with every claim cited and labelled DOCUMENTED / INFERRED / UNSOURCED:
**[research/001-execute-as-user.md](../research/001-execute-as-user.md)** (researched 2026-09-14).
Nothing was deployed and `clasp` was never run, so the empirical questions listed at the end of
that file are genuinely open — this is a documentation answer, not a probe.

**Verdict: keep execute-as-accessing-user. The isolation is real. The bill is the consent screen,
and it is bigger than this ticket feared.**

- **The two settings.** `USER_ACCESSING` = "The web app runs as the user accessing it";
  `USER_DEPLOYING` = "…as the user who deployed it"
  ([manifest ref](https://developers.google.com/apps-script/manifest/web-app-api-executable),
  updated 2026-09-03). Under accessing-user every Drive call carries the teacher's own authority,
  so a teacher structurally cannot open a colleague's spreadsheet. The map's bet holds, and
  `USER_ACCESSING` + `DOMAIN` is a valid combination on Workspace. Cost unique to this mode:
  a documented but **unnumbered** rate limit on new users authorising the app — stagger invites.

- **First-run consent — the decisive finding. `drive.file` does NOT suffice.**
  `SpreadsheetApp.openById()` is documented to require `.../auth/spreadsheets`, a **Sensitive**
  scope reading *"See, edit, create, and delete all your Google Sheets spreadsheets."*
  ([SpreadsheetApp ref](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app);
  [Sheets scopes](https://developers.google.com/workspace/sheets/api/scopes), updated 2026-09-03).
  `drive.file` is not offered by the built-in Sheets or Drive services at all, and `DriveApp` is
  strictly worse — `getFileById()` escalates to **Restricted** `drive`/`drive.readonly`.
  `@OnlyCurrentDoc` / `currentonly` cannot apply to a standalone app opening a file by ID.
  The only route to a reassuring consent string is Google Picker + the Sheets advanced service
  under `drive.file`, which requires abandoning the default Cloud project for a standard one —
  documented in pieces, **never verified as a whole**, and far cheaper to decide before any
  teacher authorises than after.

- **Unverified-app interstitial: should not fire.** *"Verification isn't required for Google Apps
  Script projects whose owner and users belong to the same Google Workspace domain or customer"*,
  and it is *"users outside your domain"* who see the screen
  ([client verification](https://developers.google.com/apps-script/guides/client-verification),
  updated 2026-09-03). `access: DOMAIN` mechanically guarantees the precondition.
  **The real risk is elsewhere:** Admin console API controls can block unconfigured third-party
  apps outright, and whether a default-Cloud-project Apps Script counts as "Internal" is where
  Google's own docs stop agreeing. **Unresolved, and not resolvable from documentation — someone
  with district Admin console access must read the setting.**

- **Access audiences: exactly four, and no group.** `MYSELF` / `DOMAIN` / `ANYONE` /
  `ANYONE_ANONYMOUS`. There is **no Google Group audience** for an Apps Script web app.
  `DOMAIN` = every `example.org` account, students included — confirmed as documented behaviour.
  Worse than the map assumed: under accessing-user a student who reaches the URL is shown a
  **consent screen asking a student account for the Sensitive Sheets scope**, before `doGet` runs.
  A `GroupsApp.hasUser()` gate cannot prevent that (consent precedes execution) and adds
  `auth/groups` to every teacher's screen — recommend skipping it.

- **Does LoanerApp's live deployment answer any of this? No.** Fact on disk at
  `LoanerApp/apps-script/appsscript.json`: `"executeAs": "USER_DEPLOYING"`,
  `"access": "DOMAIN"` — the **opposite** mode, container-bound (`.clasp.json` carries a
  `parentId`), no `oauthScopes` declared, no `@OnlyCurrentDoc`, and `SpreadsheetApp.getActive()`
  throughout rather than `openById`. Because it executes as the deployer, **no librarian has ever
  seen a consent screen for it.** LoanerApp settles only that a `DOMAIN` web app works on `example.org`,
  which was never in doubt. Its ticket 08
  reached the opposite recommendation for LoanerApp's inverted requirement (Operators must *not* hold
  edit rights); the two conclusions answer different questions and do not conflict.

**What this changes downstream:** ban `DriveApp` from the codebase and pin `oauthScopes`
explicitly so auto-assignment cannot drift; **ticket 006 (where sessions live) is now also a
consent-screen decision** — a read-only app can pin `spreadsheets.readonly` and get a milder
sentence for free; the invitation email must pre-empt the consent screen (including that it shows
the admin's address); and the Picker/`drive.file` fork wants its own ticket and a synthetic-data
prototype, decided early or not at all.
