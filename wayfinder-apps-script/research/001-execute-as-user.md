# Research: what "execute as the accessing user" actually costs a teacher

Ticket: [001](../tickets/001-execute-as-user-and-consent.md) · researched 2026-09-14 · all URLs fetched 2026-09-14

**Method and its limits.** Every claim below is tied to a first-party Google page
(`developers.google.com`, `support.google.com`, `knowledge.workspace.google.com`) fetched on
2026-09-14; where the page prints a "Last updated" stamp it is recorded next to the citation.
**Nothing here was tested by deploying anything** — no deployment was made, no `clasp` was run,
per the ticket's constraint. So every statement is labelled **DOCUMENTED** (a Google page says
it, in the words quoted) or **INFERRED** (a conclusion I drew from documented parts, which could
be wrong) or **UNSOURCED** (I looked and could not find a first-party statement; say so out loud
rather than guessing). The previous effort's failure mode — a probe with no control — is avoided
here by having run no probe at all; the corresponding weakness is that the empirical questions at
the end are genuinely open.

---

## Bottom line

**Execute-as-accessing-user works and gives the isolation the map wants — but it is not free, and
the bill is a consent screen, not a warning screen.**

1. The isolation property is **real and documented**. Under `USER_ACCESSING` the script opens
   Drive files with the accessing teacher's own permissions, so one teacher cannot reach another
   teacher's spreadsheet. That is a runtime property, exactly as the map assumed.
2. **`drive.file` does not suffice, and cannot be made to suffice with the ordinary Apps Script
   Sheets service.** `SpreadsheetApp.openById()` is documented to require
   `https://www.googleapis.com/auth/spreadsheets` — a **Sensitive** scope whose user-facing
   consent text is *"See, edit, create, and delete all your Google Sheets spreadsheets."* Each
   teacher will read that sentence, about **all** their spreadsheets, to open **one** file they
   already own. This is the single biggest finding, and it is a rollout problem exactly as the
   ticket predicted.
3. The **"Google hasn't verified this app" interstitial should not appear** for `example.org`
   teachers. Google states plainly that verification isn't required when owner and users are in
   the same Workspace domain, and that it is *users outside your domain* who see the screen. The
   residual risk is not verification but **admin API controls**, which are a separate lever.
4. **There is no Google Group audience.** The manifest's `access` field has exactly four values,
   and a group is not one of them. "Anyone at the district" includes every student. Narrowing to teachers
   must be done in code, and doing it with `GroupsApp` adds *another* scope to the consent screen.

**What would change the design:** if the consent string is judged unacceptable, the escape hatch
is Google Picker + the Sheets *advanced* service under `drive.file` — which requires abandoning
the default Cloud project for a standard one. That is a real fork in the road and it is described
in §2.4.

---

## 0. The fact on disk: what LoanerApp actually answers

Read-only inspection of `LoanerApp/apps-script/`
(nothing modified).

`appsscript.json`, verbatim:

```json
"webapp": {
  "executeAs": "USER_DEPLOYING",
  "access": "DOMAIN"
}
```

`.clasp.json` carries a `parentId` (`PARENT_SHEET_ID`), so the
project is **container-bound to a spreadsheet**, not standalone.

**DOCUMENTED (from the file):** LoanerApp is deployed **"Execute as: Me"**, domain-restricted. It is the
*opposite* mode from the one PickerWhale has chosen.

**Therefore: LoanerApp answers none of this ticket's questions about consent.** Under `USER_DEPLOYING`
no Operator ever authorises the script, so no librarian has ever seen a consent screen for it. The
ticket's hope that "its project is deployed with two deployments live" might settle something is
**not borne out** — the one thing it settles is that a `DOMAIN`-access Apps Script web app is a
working configuration on `example.org`, which was never in doubt.

Two further facts from the source, relevant by contrast:

- LoanerApp declares **no `oauthScopes`** in its manifest and contains **no `@OnlyCurrentDoc`** comment,
  so its scopes are auto-assigned. Its Sheets surface is `SpreadsheetApp.getActive()` (13 call
  sites) plus the `Sheets` advanced service (3) — never `openById`.
- Its sibling research ticket
  `.scratch/loaner-checkout/issues/08-research-protected-ranges-under-accessing-user.md`
  (status: resolved) reached the opposite recommendation *for LoanerApp's requirements*, because LoanerApp
  needed Operators to have **no** edit rights on the sheet. PickerWhale's requirement is inverted:
  the teacher **owns** their file, so accessing-user mode costs nothing there and buys isolation.
  The two conclusions do not conflict; they answer different questions. Treat that ticket as
  useful prior art but as a **secondary** source — its citations were re-verified independently
  below where they matter.

---

## 1. The two execution settings

### 1.1 What the modes are

**DOCUMENTED.** The manifest's `webapp` field takes exactly two `executeAs` values:

> `USER_ACCESSING`: "The web app runs as the user accessing it."
> `USER_DEPLOYING`: "The web app runs as the user who deployed it."

— <https://developers.google.com/apps-script/manifest/web-app-api-executable> (Last updated
2026-09-03 UTC)

The prose guide names the same two as UI choices, **"Execute the app as me"** and **"Execute the
app as user accessing the web app"**, and defines the latter as the script operating *"under the
identity of the active user using the web app."*

— <https://developers.google.com/apps-script/guides/web> (Last updated 2026-09-03 UTC)

### 1.2 Which Drive files the script can open

**DOCUMENTED, by construction rather than by a single sentence.** Google does not print a sentence
of the form "under USER_ACCESSING the script can open exactly the files the user can open." What
it prints is that the script runs *under the accessing user's identity*, and separately that Drive
permissions are per-file and govern access. Putting those together:

- Under **`USER_ACCESSING`**, every `SpreadsheetApp` / `DriveApp` call carries the accessing
  teacher's OAuth authority. A teacher can open the spreadsheet **they own**; they cannot open a
  colleague's file they were never shared on, because Drive will refuse the accessing identity.
- Under **`USER_DEPLOYING`**, every call carries the *deployer's* authority. The guide says the
  script "always executes as you, the owner of the script, no matter who accesses the web app."
  The spreadsheet need not be shared with users at all — and conversely, **the deployer would need
  to be shared on every teacher's file**, which is precisely what the map is trying to avoid.

**INFERRED (high confidence):** PickerWhale's stated design — each teacher's class list lives in a
spreadsheet that teacher owns, shared with the admin and nobody else — is **only** achievable under
`USER_ACCESSING`. Under `USER_DEPLOYING` the deploying account becomes a single identity holding
read access to every teacher's roster, which is the central-roster exposure the map explicitly
rejected. The map's reasoning holds.

### 1.3 Can it be deployed that way to a Workspace domain at all?

**DOCUMENTED: yes.** `executeAs` and `access` are independent manifest fields with no documented
restriction on combining `USER_ACCESSING` with `DOMAIN`
(<https://developers.google.com/apps-script/manifest/web-app-api-executable>, Last updated
2026-09-03 UTC). The only domain-related caveat on the web-app guide is about *ownership moving
between domains*:

> "Web apps deployed in one domain cease to function if their ownership changes to a shared drive
> or account in a different domain."

— <https://developers.google.com/apps-script/guides/web> (Last updated 2026-09-03 UTC)

**Practical read:** deploy from a durable `example.org` account, and do not move the script to a
shared drive in another domain. Not a live risk here.

### 1.4 A documented cost unique to this mode

**DOCUMENTED:**

> "Apps Script imposes limits on the rate at which new users can authorize a web app that executes
> as the user."

— <https://developers.google.com/apps-script/guides/web> (Last updated 2026-09-03 UTC)

**UNSOURCED:** the actual number. The quotas page
(<https://developers.google.com/apps-script/guides/services/quotas>, Last updated 2026-09-03 UTC)
documents URL Fetch and similar limits but **carries no figure for new-user web-app
authorisations**. I could not find one on any first-party page.

**Why it probably doesn't matter:** the map's rollout is "the admin invites teachers by email", a few
dozen people, arriving over days or weeks rather than in one burst. **INFERRED:** a trickle of a
few dozen authorisations is unlikely to hit an unpublished rate limit. **But** if the plan ever
becomes "email the whole staff on Monday morning and they all click at 8:05", that is the
scenario the limit exists for, and there is no documented number to plan against. Stagger the
invitations; that costs nothing and removes the unknown.

---

## 2. First-run consent: what a teacher actually sees

### 2.1 That there is a consent screen at all

**DOCUMENTED.** Authorisation is requested "when the script is run" if the user has not previously
granted the scopes, and "a dialog appears asking the user to grant permission." Where services
support it, the user sees "a granular consent screen where they can selectively grant or deny
specific scopes." The same page notes that scripts may skip the prompt entirely "when accessed as
web apps running under the script owner's identity."

— <https://developers.google.com/apps-script/guides/services/authorization> (Last updated
2026-09-03 UTC)

So: **`USER_ACCESSING` means every teacher sees a consent dialog once; `USER_DEPLOYING` means none
of them ever do.** That is the trade in one sentence.

The web-app guide adds a detail worth knowing for the invitation email: when executing as the
accessing user, the authorisation flow shows **the script owner's email address** to the user.
Teachers will see the admin's address on the screen, which is reassuring rather than alarming, but only
if the email told them to expect it.

— <https://developers.google.com/apps-script/guides/web> (Last updated 2026-09-03 UTC)

### 2.2 Which scopes — the decisive finding

**DOCUMENTED, from the Apps Script reference pages' own Authorization sections:**

| Call | Documented required scope(s) |
|---|---|
| `SpreadsheetApp.openById(id)` | `https://www.googleapis.com/auth/spreadsheets` |
| `SpreadsheetApp.openByUrl(url)` | `https://www.googleapis.com/auth/spreadsheets` |
| `SpreadsheetApp.getActiveSpreadsheet()` | `https://www.googleapis.com/auth/spreadsheets.currentonly` **or** `https://www.googleapis.com/auth/spreadsheets` |
| `DriveApp.getFileById(id)` | `https://www.googleapis.com/auth/drive.readonly` **or** `https://www.googleapis.com/auth/drive` |

— <https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app>
— <https://developers.google.com/apps-script/reference/drive/drive-app>
(neither reference page prints a "Last updated" stamp; fetched 2026-09-14)

**`drive.file` appears on neither page.** The Apps Script built-in Drive and Sheets services do not
offer it as an option.

**DOCUMENTED sensitivity and the exact words the teacher reads:**

| Scope | User-facing description | Classification |
|---|---|---|
| `.../auth/spreadsheets` | "See, edit, create, and delete all your Google Sheets spreadsheets." | **Sensitive** |
| `.../auth/spreadsheets.readonly` | "See all your Google Sheets spreadsheets." | **Sensitive** |
| `.../auth/drive.file` | "See, edit, create, and delete only the specific Google Drive files you use with this app." | **Non-sensitive** |
| `.../auth/drive` | "See, edit, create, and delete all of your Google Drive files." | **Restricted** |
| `.../auth/drive.readonly` | "See and download all your Google Drive files." | **Restricted** |
| `.../auth/userinfo.email` | "See your primary Google Account email address" | — |

— <https://developers.google.com/workspace/sheets/api/scopes> (Last updated 2026-09-03 UTC);
descriptions cross-checked against
<https://developers.google.com/identity/protocols/oauth2/scopes>

**So the answer to the ticket's question is: no, `drive.file` does not suffice, and the escalation
is to `spreadsheets` (Sensitive), not merely to something broader-but-bland.** A teacher opening
one spreadsheet they own will be asked to let PickerWhale *"See, edit, create, and delete **all**
your Google Sheets spreadsheets."* In a school, on a teacher's account that also holds grade
trackers and IEP data, that sentence is the rollout problem — precisely as the ticket anticipated.

**Do not reach for `DriveApp` to soften it — that is strictly worse.** `DriveApp.getFileById()`
escalates to **Restricted** Drive scopes, which are a different regulatory tier: Google states that
restricted scopes require "restricted scope OAuth App Verification" and that "if you store
restricted scope data on servers (or transmit), then you must go through a security assessment."

— <https://developers.google.com/workspace/drive/api/guides/api-specific-auth> (Last updated
2026-09-03 UTC)

**Design rule that follows:** PickerWhale must open the teacher's spreadsheet **by ID through
`SpreadsheetApp`, never through `DriveApp`**, and must not call `DriveApp` at all — a single stray
`DriveApp` call would silently upgrade every teacher's consent screen to the Restricted Drive tier.
Auto-assignment makes this easy to do by accident; Google says so itself: *"Apps Script sometimes
automatically assigns permissive scopes. This can mean your script asks users for more access than
it needs."*
(<https://developers.google.com/apps-script/concepts/scopes>, Last updated 2026-09-03 UTC)

### 2.3 Can the scope be narrowed in the manifest?

**Partly, and the ceiling is `spreadsheets`.**

**DOCUMENTED:** scopes can be pinned explicitly rather than auto-detected —

> "You can explicitly set the scopes your script project uses by editing its manifest file. The
> `oauthScopes` manifest field is an array of scopes used by the project."

and the governing principle —

> "Always use the least permissive scope set possible."

— <https://developers.google.com/apps-script/concepts/scopes> (Last updated 2026-09-03 UTC)

**But `spreadsheets.currentonly` is not available to PickerWhale.** The `currentonly` narrowing is
driven by the `@OnlyCurrentDoc` comment and applies to an add-on that "only ever reads or writes
to the open editor file"; further, "The `currentonly` scope is only available within Apps Script
Services. This does not include Apps Script Advanced Services or direct calls to Google Workspace
APIs."
(<https://developers.google.com/workspace/add-ons/concepts/editor-scopes>, Last updated
2026-09-03 UTC)

**INFERRED (high confidence):** PickerWhale is a standalone web app opening an arbitrary
spreadsheet **by ID** — there is no "current document" — so `currentonly` cannot apply, and the
`openById` reference confirms `spreadsheets` is the sole documented scope for that call. A
read-only variant, `spreadsheets.readonly` ("See all your Google Sheets spreadsheets"), is
available and is still Sensitive; it is a marginally better sentence and **it is worth taking if
PickerWhale only ever reads the class list.** Whether it only reads is a design decision the map
has not settled — the map says sessions may be saved, and *"the ~1s `google.script.run` floor may
be paid on save"*, which implies writing. If sessions are written back to the teacher's
spreadsheet, `spreadsheets.readonly` is unavailable and the full `spreadsheets` scope is forced.

**This is a live design lever: where sessions live (ticket 006) now also determines the wording of
every teacher's consent screen.** Storing sessions anywhere other than the teacher's spreadsheet —
`PropertiesService`, or client-side — keeps the app read-only against Sheets and buys the milder
consent string.

**Also note `userinfo.email`:** if PickerWhale calls `Session.getActiveUser()`, that adds
"See your primary Google Account email address" to the screen. Benign, but it is another line.
The map already observes that accessing-user mode "removes any dependence on
`Session.getActiveUser()`" — keeping that promise keeps the consent screen one line shorter.

### 2.4 The escape hatch, and what it costs

**There is exactly one documented route to a non-sensitive `drive.file` consent screen**, and it
changes the project's shape:

**DOCUMENTED:** `drive.file` grants the ability to "Create new Drive files, or modify existing
files, that you open with an app or that the user shares with an app while using the Google Picker
API or the app's file picker"
(<https://developers.google.com/workspace/drive/api/guides/api-specific-auth>, Last updated
2026-09-03 UTC). `drive.file` **is** a valid Sheets API scope
(<https://developers.google.com/workspace/sheets/api/scopes>, Last updated 2026-09-03 UTC). And
the Picker doc notes "to use the `drive.file` scope the user must be signed in while accessing the
Google Picker"
(<https://developers.google.com/workspace/drive/picker/guides/overview>, Last updated
2026-09-03 UTC).

So the shape would be: the teacher picks their spreadsheet once through a Google Picker dialog,
which grants this app per-file access to that one file; PickerWhale then reads it through the
**Sheets advanced service / REST API** (not `SpreadsheetApp`, which has no `drive.file` path).
Consent reads *"…only the specific Google Drive files you use with this app"* — exactly the
sentence a teacher should be shown.

**The cost, DOCUMENTED:** creating file-open dialogs is on the list of things that **require a
standard Cloud project** rather than the default one
(<https://developers.google.com/apps-script/guides/cloud-platform-projects>, Last updated
2026-09-03 UTC). Moving to a standard project has a documented one-way cost:

> "All users who have previously authorized the script must re-authorize. In most cases, all users
> who have previously authorized apps associated with the new project must also re-authorize."

— same page

**INFERRED:** if this route is ever going to be taken, it should be taken **before** teachers are
onboarded, not after — switching later re-prompts everyone, which is the one thing a rollout
cannot afford twice. **UNSOURCED / UNTESTED:** I have not verified end-to-end that an Apps Script
HTML Service web app running as the accessing user can drive the Picker and then read the picked
file via the Sheets advanced service under `drive.file` alone. Every individual piece is
documented; the composition is not, and I ran no probe. **Treat §2.4 as a candidate, not a
finding.** It deserves its own ticket and a throwaway prototype on synthetic data before anyone
commits to it.

---

## 3. The unverified-app interstitial

### 3.1 It should not fire for district teachers

**DOCUMENTED, and this is about as direct as Google gets:**

> "Verification isn't required for Google Apps Script projects whose owner and users belong to the
> same Google Workspace domain or customer."

and

> "If you don't verify your script project's OAuth client, **users outside your domain** see an
> unverified app screen when they try to authorize your script."

— <https://developers.google.com/apps-script/guides/client-verification> (Last updated
2026-09-03 UTC), emphasis added

Corroborated from the Cloud side, which lists internal apps among the exemptions:

> "if your app is an internal web app for users in the same G Suite domain and the app is
> associated with a Cloud Organization that all of your users belong to, you don't need to go
> through verification"

— <https://support.google.com/cloud/answer/7454865> (no "Last updated" stamp visible; fetched
2026-09-14)

**Conclusion, INFERRED but from an unusually clean pair of statements:** a script owned by an
`example.org` account and authorised only by `example.org` teachers should **not** show the
interstitial. The `DOMAIN` access setting mechanically guarantees the "same domain" precondition,
because no one outside `example.org` can reach the app to authorise it in the first place.

**Note the tension between the two sources.** The Apps Script page conditions the exemption on
*owner and users in the same Workspace domain*, full stop. The Cloud page adds *"and the app is
associated with a Cloud Organization that all of your users belong to"* — which a **default** Apps
Script Cloud project is not, since default projects are owned by
`appsdev-apps-dev-script-auth@system.gserviceaccount.com` and are not in the district's Cloud organisation
(<https://developers.google.com/apps-script/guides/cloud-platform-projects>, Last updated
2026-09-03 UTC). The Apps Script page is the more specific authority for Apps Script projects and
is the one I would rely on; but **flag this as the place where the documentation is not airtight**,
and see §3.3.

For context on what triggers the screen at all: "If the OAuth consent screen displays the warning
'This app isn't verified,' your app is requesting scopes that provide access to sensitive user
data"
(<https://developers.google.com/workspace/sheets/api/troubleshoot-authentication-authorization>,
Last updated 2026-09-03 UTC) — and PickerWhale *does* request a Sensitive scope (§2.2), so the
domain exemption is the only thing standing between teachers and the screen. It is load-bearing.

**UNSOURCED:** I could not find the interstitial's exact wording or its "Advanced → Go to *(name)*
(unsafe)" bypass on a first-party page I fetched directly; that phrasing is widely reported and
appears in Google search summaries of its own support pages, but I am not going to quote it as
documented. The **100-new-user cap** for unverified apps *is* stated first-party
(<https://support.google.com/cloud/answer/7454865>). It is moot if the domain exemption holds —
and a useful alarm if it doesn't, since a few dozen teachers sits under 100 either way.

### 3.2 What a Workspace admin can do

**DOCUMENTED.** Admin console API controls manage "3 types of apps: Google-owned, Internal, and
Third-party", with these access levels:

- **Trusted** — "Can access all Google services (both restricted and unrestricted)"
- **Limited** — "Can only access unrestricted Google services"
- **Specific Google data** — "Can request data access only to scopes that you specify"
- **Blocked** — "Can't access any Google service"

Apps are configured by searching "the app's name or client ID". There is a dedicated
**"Trust internal apps"** setting that lets internal apps "access restricted Google Workspace
APIs". Internal apps are defined simply as "Apps that your organization develops". The
**"Unconfigured third-party apps"** setting has three options: "Allow users to access any
third-party apps" (default), "Allow users to access third-party apps that only request basic
info", and "Don't allow users to access any third-party apps". Blocked apps show users a custom
message if the admin set one, "or a default message instead."

— <https://knowledge.workspace.google.com/admin/apps/control-which-apps-access-google-workspace-data>
(Last updated 2026-09-10 UTC)

**DOCUMENTED gap:** that page "does not address whether Google Apps Script projects fall under
these app access controls", and it does not state whether marking an app Trusted suppresses the
unverified-app screen or the consent screen.

### 3.3 The real risk is not verification — it is API controls

**This is the finding most likely to sink the rollout, and it is the one I can least resolve from
documentation.**

**INFERRED, and flagged as the top open question:** K-12 Workspace for Education domains commonly
run "Unconfigured third-party apps" locked down. If `example.org` has it set to *"Don't allow users
to access any third-party apps"*, then whether PickerWhale works at all depends on whether Google
classifies it as **Internal** (organisation-developed) or **Third-party** — and that classification
plausibly turns on whether the OAuth client lives in a Cloud project inside the district's Cloud
organisation, which a **default** Apps Script project does not (§3.1).

If it is classified third-party and unconfigured apps are blocked, teachers get a blocked message
rather than a consent screen, and no amount of code fixes it.

**This is a five-minute question for whoever holds district Admin console access — and it is a
*question*, not a probe.** Look at Admin console → Security → Access and data control → API
controls, and read the "Unconfigured third-party apps" setting and whether "Trust internal apps"
is on. Do this **before** writing more of the app, because if the answer is "blocked", the fix is
an admin action (add the app's OAuth client ID as Trusted) that has a lead time, and possibly a
move to a standard Cloud project owned by the district — which, per §2.4, is far cheaper to do before
teachers authorise than after.

I am explicitly **not** claiming to know what the district's setting is. No first-party document can tell me
a given domain's configuration.

---

## 4. Access audiences — and why "Anyone at the district" is the wrong shape

### 4.1 The complete list

**DOCUMENTED.** The manifest `access` field takes exactly four values, and this enumeration is
authoritative because the deployment UI writes this field:

> `MYSELF`: "Only the deploying user can run the app."
> `DOMAIN`: "Only users in the same domain as the deployer can run it."
> `ANYONE`: "Any logged-in user."
> `ANYONE_ANONYMOUS`: "Any user, even if not logged in."

— <https://developers.google.com/apps-script/manifest/web-app-api-executable> (Last updated
2026-09-03 UTC)

**A Google Group is not among them. There is no group audience for an Apps Script web app.**
The prose guide "makes no mention of a Google Group option for web app deployment"
(<https://developers.google.com/apps-script/guides/web>, Last updated 2026-09-03 UTC), and no
first-party page I fetched offers one.

**UNSOURCED:** the exact UI labels in the Deploy dialog. The web-app guide gives the deployment
steps ("click **Deploy** > **New deployment**" … "Enter the information about your web app in the
fields under 'Deployment configuration'") but **does not enumerate the labelled options under
"Who has access"**. Commonly reported labels are "Only myself" / "Anyone with Google account" /
"Anyone within *domain*" / "Anyone", but I am not citing a first-party page for those strings. The
manifest enum above is the fact; the labels are cosmetics over it.

### 4.2 The consequence the map already suspected

`DOMAIN` means *"users in the same domain as the deployer"*. **Students are in that domain.** The
map's open item — *"a student who somehow reached the app URL would authenticate successfully as
themselves"* — is confirmed as a documented property, not a worry.

**But under `USER_ACCESSING` it is worse than the map assumed, and this is new information.** A
student who reaches the URL does not just "see an empty space of their own" — they are first
presented with a **consent screen asking a student account to grant an app
"See, edit, create, and delete all your Google Sheets spreadsheets."** That is a materially
different event from a blank page: it is a prompt for a minor's account to grant a Sensitive scope,
and in many Education domains admins restrict exactly that. Under `USER_DEPLOYING` no such prompt
exists. **This is a genuine cost of accessing-user mode that the map had not accounted for.**

**INFERRED:** the mitigation is not a deployment setting, because none exists. It is either
(a) keeping the URL un-advertised and accepting that a student who found it gets a prompt they
should decline, or (b) the code-level gate in §4.3, or (c) §2.4's `drive.file` route, which at
least makes the student-facing prompt an innocuous one.

### 4.3 Narrowing to teachers, in code

Since no deployment setting can express "teachers", the audience gate must live in `doGet`.

**DOCUMENTED:** `GroupsApp` "provides access to Google Groups information", `Group.hasUser(email)`
determines whether a given user is a member, and the methods require the scope
`https://www.googleapis.com/auth/groups`. `getGroups()` returns only groups where the user is a
**direct** member, and `getGroupByEmail()` throws if the group doesn't exist "or if you do not have
permission to see it".

— <https://developers.google.com/apps-script/reference/groups/groups-app> (no "Last updated" stamp
visible; fetched 2026-09-14)

**The catch, and it is not small:** adding `GroupsApp` adds `auth/groups` to **every teacher's
consent screen**, on top of the Sheets scope. Gating out students makes the teachers' first-run
experience worse. The direct-membership-only caveat also means a nested group (e.g. "all-staff"
containing "grade-3-teachers") will not resolve as expected.

**INFERRED alternative, cheaper:** under `USER_ACCESSING` the app is already self-gating in the way
that matters — a student authenticates as themselves, PickerWhale looks for *their* class
spreadsheet, finds none, and shows an empty state. **No student can see any teacher's data, by the
runtime property established in §1.2.** If the only objection to a student reaching the URL is the
consent prompt (§4.2), a group check does not fix that either, because the consent screen is shown
*before* `doGet` ever runs. **A `GroupsApp` gate therefore buys less than it looks like it buys,
and costs a visible scope.** My recommendation is to skip it unless something else demands it.

---

## 5. Verdict, and what changes

**Keep `executeAs: USER_ACCESSING`.** The isolation property the map bet on is documented and real,
and no alternative delivers it without creating a single account that can read every teacher's
roster. The map's reasoning survives contact with the documentation.

**Set `access: DOMAIN`.** It is the narrowest audience that exists. Never `ANYONE` or
`ANYONE_ANONYMOUS`.

**The bill is the consent screen, and it is bigger than the ticket feared.** `drive.file` does not
suffice; `openById` forces the Sensitive `spreadsheets` scope, whose consent text says *all* the
teacher's spreadsheets. There is no manifest trick that narrows it for a standalone web app
opening a file by ID.

**The interstitial is probably a non-issue; admin API controls are the real risk.** In-domain
users are documented as exempt from verification. Whether the district's Admin console blocks unconfigured
third-party apps is an unanswered question that should be checked before more code is written.

### Concrete changes this suggests to the project

1. **Ban `DriveApp` from the codebase.** A single `DriveApp` call escalates every teacher to
   Restricted Drive scopes. Consider pinning `oauthScopes` explicitly in `appsscript.json` so the
   scope set cannot drift as code is added — auto-assignment is documented to over-grant.
2. **Ticket 006 ("where sessions live") is now also a consent-screen decision.** If sessions never
   write to the teacher's spreadsheet, the app can pin `spreadsheets.readonly` and the teacher
   reads "See all your Google Sheets spreadsheets" instead of "See, edit, create, and delete all…".
   That is a meaningfully better sentence for free.
3. **Check district Admin console API controls before building further** (§3.3). Question for the admin, not
   a probe.
4. **Decide the `drive.file` + Picker question early or never** (§2.4). It is the only route to a
   genuinely reassuring consent screen, it requires a standard Cloud project, and switching
   projects after rollout forces every teacher to re-authorise.
5. **The invitation email must pre-empt the consent screen.** Teachers should be told, before they
   click, what the screen will say, that it names the admin's address, and why the app asks for Sheets
   access. A scary screen with no warning is the rollout failure mode; the same screen, expected,
   is a non-event.
6. **Stagger invitations** rather than emailing all staff at once (§1.4) — there is a documented
   authorisation rate limit with no documented number.
7. **Drop the idea of a Google Group audience.** It does not exist, and the `GroupsApp` substitute
   costs a visible scope while not preventing the thing it appears to prevent (§4.3).

### What remains genuinely unknown

- The district's actual Admin console API-controls configuration. **Ask the admin.**
- Whether a default-Cloud-project Apps Script app is classified Internal or Third-party by those
  controls. Documentation conflicts (§3.1); not resolvable from docs.
- Whether the Picker + Sheets-advanced-service + `drive.file` composition actually works from an
  HTML Service web app running as the accessing user (§2.4). Needs a prototype on synthetic data.
- The numeric new-user authorisation rate limit (§1.4). Not published.
- The exact "Who has access" UI labels (§4.1) and the exact interstitial wording (§3.1). Cosmetic;
  the manifest enum is the substance.

**None of the above was verified by deployment.** Where this document says something is documented,
the quote and URL are above and can be re-checked. Where it says something is inferred, it can be
wrong.
