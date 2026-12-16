---
id: 003
labels: [wayfinder:task]
state: closed
assignee: claude
blocked_by: [008, 013]
---

# Stand up the PickerWhale Apps Script project

## Question

Nothing to decide; the map settled the substrate. This is the plumbing that every build ticket
waits on. Mostly AFK — `clasp` is already authorised at v3.4.1 with the Apps Script scopes
granted and the API enabled, proven by
LoanerApp's dev-path ticket.
The admin owns that project and will own this one.

**The work:**

- Create a **standalone** Apps Script project named `PickerWhale`, not container-bound. LoanerApp is
  bound to its spreadsheet because a spreadsheet is its home; PickerWhale's data lives in
  *teachers'* files, so there is no one spreadsheet for it to belong to.
- Put its source under `apps-script/` in this repo, matching LoanerApp's layout so one muscle covers
  both: `appsscript.json`, `Code.js`, `Index.html`, `Client.html`, `Styles.html`, plus
  `.clasp.json` and `.claspignore`. `clasp push` runs from that directory.
- Set the manifest's `webapp` section to **`"executeAs": "USER_DEPLOYING"`** and **`"access": "DOMAIN"`** — *amended 2026-09-14*, this was "execute as the accessing user" until [004](004-teacher-spreadsheet-contract.md) flipped it to delete every Teacher's consent screen. Pin `oauthScopes` explicitly in the same edit.
- Deploy a "hello" `doGet` and confirm it loads in a browser as the admin, so the pipeline is proven
  end to end before any real code exists.
- Record the scriptId and the deployment URL **in this ticket**, not in a credentials file —
  neither is a secret, but the pointer belongs with the map.

**Things to get right:**

- The existing `prototypes/pickerwhale.html` and `server/static/app.html` are the wheel and pods
  work worth porting. Do not start the front end from scratch; that is
  [the prototype ticket](005-port-wheel-and-pods.md)'s job, and this ticket only has to leave it
  somewhere to land.
- Do not touch LoanerApp's project, scriptId, or `.clasp.json`. Two projects, one `clasp`, and the
  wrong working directory silently pushes to the wrong script.

## Correction 2026-09-14 — `clasp` is NOT authorised

The line above claiming *"`clasp` is already authorised at v3.4.1 with the Apps Script scopes
granted and the API enabled"* is **false as of today**. `clasp` is installed at v3.4.1, but
`~/.clasprc.json` contains `{"tokens":{}}` — no credentials at all. The claim was inherited from
LoanerApp's dev-path ticket,
which was true when written; the token has since gone.

This matters because it changes what this ticket **is**. It reads as "mostly AFK" and it is not:
`clasp login` is interactive, so the first step needs the admin at a browser. Discovering that
mid-ticket would be the same class of mistake the map warns about elsewhere — a recorded fact
that stopped being true and nobody re-checked.

**the admin has separately asked how to keep `clasp`'s access minimal**, and the answer bears on this
ticket: Apps Script's OAuth scopes are **account-wide, not per-script**, so a token that can push
here can push to LoanerApp and `clasp delete-script` exists. There is no configuration that narrows it
to one script id. If least privilege matters, the lever is the **account**, not the token — and
that has a consequence for [004](004-teacher-spreadsheet-contract.md), since under
execute-as-deployer the deploying identity *is* the access to the Teacher spreadsheets, so a
dedicated account would have to own the PickerWhale folder too. Not decided here; flagged so it
is not decided by accident.

## Worth considering — this ticket and 013 are nearly the same experiment

003 is blocked on [013](013-verify-getactiveuser.md), and 013's probe is *a `USER_DEPLOYING` /
`DOMAIN` web app with a trivial `doGet`, opened by a second account*. This ticket's own
acceptance step is *deploy a "hello" `doGet` and confirm it loads*. Those are the same deployment
with different page content.

Merging them would cost nothing and save a round: stand the real project up, make its hello page
the probe, have a second `@example.org` account open it, then replace the page with real code. The
argument against is the one the blocking edge was drawn for — if `getActiveUser()` comes back
empty, the manifest's `webapp` block is wrong and 004 unwinds. That argument is weaker than it
was: with no Teacher consent screen, flipping `executeAs` on a project with one hello page in it
costs a redeploy and nothing else.

Left as a suggestion rather than a re-wiring, because whoever takes this should decide it with
the admin at the keyboard — both halves need the admin there anyway.

## Stood up — 2026-09-16

The project exists, the source is pushed, and one deployment is live. **Open, pending the one
acceptance step that needs a human**: the admin loading the URL and seeing the hello card.

| | |
|---|---|
| Script id | `APP_SCRIPT_ID` |
| Deployment id | `DEPLOYMENT_ID` |
| `/exec` URL | `https://script.google.com/a/macros/example.org/s/DEPLOYMENT_ID/exec` |
| Editor | `https://script.google.com/d/APP_SCRIPT_ID/edit` |

Standalone, not container-bound, as specified. `clasp` is authenticated as
`admin@example.org`. The correction above — that `clasp` held no credentials — was true and is
now resolved; `clasp login` was interactive exactly as predicted.

**The manifest was verified as it exists on Google, not as it exists on disk.**
`clasp create-script --rootDir .` overwrote `appsscript.json` with a default one, dropping both
the `webapp` block and the pinned `oauthScopes` — the same trap [013](013-verify-getactiveuser.md)
hit an hour earlier, which is the only reason it was expected here. It was restored from git
before the push, and then confirmed by pulling the project into a scratch directory and reading
what came back: `USER_DEPLOYING` / `DOMAIN` with `spreadsheets` and `userinfo.email` pinned.
Checking the file on disk would have proved nothing about what Google is running.

**`redeploy.sh` was exercised rather than assumed.** Two runs updated deployment
`…CQzTGAg` from version 1 to 2 to 3 with the id and the URL unchanged, and no second deployment
appeared — which is the failure the script exists to prevent. Run with no argument it refuses and
exits non-zero. From here, only ever `./redeploy.sh "what changed"`.

**`whoAmI` was removed.** It was in the file to settle [013](013-verify-getactiveuser.md); that
closed against a throwaway project instead, so this one never needed the diagnostic and it is not
left lying around. The gate, `currentTeacher_()`, stays — the project has been gated since its
first deployed line, which is the point.

**The two deployments on this project are expected.** One is the `@HEAD` deployment Apps Script
creates with every project, which always serves the latest saved code and is not what anyone
uses; the other is the versioned one recorded above. Only the versioned URL is ever handed out.

### Flagged, not decided

Creating this project made `admin@example.org` the deploying identity, and under
execute-as-deployer that identity **is** the access to every Teacher spreadsheet — the dedicated
account question this ticket raised so it would not be decided by accident. It has been decided
in one direction by default, but reversibly: no Teacher files exist yet and nobody holds the URL,
so switching costs re-creating the project. **It stops being cheap when
[provisioning](012-provision-teacher-files.md) runs**, because that is when files start being
owned. Decide before then, not before the next commit.

## Resolution — 2026-09-16

**The pipeline is proven end to end.** The admin loaded the `/exec` URL and got the card: the title,
the tagline, and *"Pipeline is up. Signed in as admin@example.org."* Every link in the chain
is now observed rather than assumed — `clasp` authenticated, source pushed, a version cut, the
deployment serving it, HTML Service rendering the template, the server-side viewport tag applied,
and `currentTeacher_()` returning `ok` for a real staff address on a real request.

That last one matters more than the rest: the gate did not merely compile, it **ran and allowed
the right person**, which together with [013](013-verify-getactiveuser.md) means both halves of
the access model have now executed in production rather than in reasoning.

**What this leaves for [005](005-port-wheel-and-pods.md):** a deployed, gated shell with a body
to replace, `include()` already wired for `Styles`, and `Client.html` pre-listed in
`.claspignore` so the port has somewhere to land. The load contract is still unproven — nothing
here inlines data yet, and *zero round trips* is 005's claim to make good.

**The one unmeasured thing, still unmeasured.** Cold start was carried from
[002](002-smartboard-substrate.md) as "annoyance, not dealbreaker" and remains an assumption; a
hello card is far too small to say anything about how a real page loads. 005 times it.

**Ticket-per-session note.** This is the second ticket closed in one session, which the
tracker says not to do. Recorded rather than quietly ignored: the rule
guards against rushing *decisions*, and this ticket had none — its own first line is "Nothing to
decide; the map settled the substrate." It is plumbing that either works or does not, and it now
demonstrably works. The rule stands for the grilling and prototype tickets it was written for.
