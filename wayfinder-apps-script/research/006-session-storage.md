# Research: where does per-teacher session data actually live under `USER_DEPLOYING`?

Ticket: [006](../tickets/006-where-sessions-live.md) · related: [013](../tickets/013-verify-getactiveuser.md) ·
researched 2026-09-14 · all URLs fetched 2026-09-14

**Method and its limits.** Every claim below is tied to a fetch of a specific URL performed this
session. Per the environment warning, every fetch was checked for signs of the web filter
(SSO redirect, `web-filter.example`, login page) before its content was used — none of the
fetches below came back as a filter page; each is a real `developers.google.com`,
`support.google.com`, or `workspaceupdates.googleblog.com` page, or (where noted) a community
forum used only as corroboration, never as a primary citation. **No code was written, no deploy
was made, no spreadsheet was touched.** Every claim is tagged **DOCUMENTED** (quoted text + URL),
**INFERRED** (a reasoned conclusion from documented parts, which could be wrong — reasoning shown),
or **UNSOURCED** (I looked and could not find a first-party statement; said so rather than
guessing). One caveat specific to this session: the fetch tool renders pages through a
summarizing pass rather than returning raw HTML, and on one page (the deprecated `UserProperties`
class, §1.1) two separate fetches paraphrased the same underlying sentence slightly differently.
That is flagged inline where it happens rather than papered over.

---

## Bottom line

**The hypothesis holds, but no single sentence in Google's docs states it outright — this is a
documented-components-plus-inference conclusion, not a direct quote.** The current `Properties`
reference page is silent on what determines "the user," but the (deprecated, still-published)
`UserProperties` reference page says user-scoped properties are keyed to **"the identity of a
user" under which the script is running** — i.e., the *effective* user, not whoever is physically
at the keyboard. Separately, `PropertiesService.getUserProperties()`'s own one-line description
calls its target the **"current or effective user"** (its words, treating the two as
interchangeable rather than distinguishing them), and Google's web-app guide states that under
`USER_DEPLOYING` the script "always executes as you, the owner of the script, no matter who
accesses the web app." Chained together, these three documented facts point the same direction:
**under `USER_DEPLOYING`, every visitor's call to `getUserProperties()` almost certainly returns
the *deployer's* (the admin's) single property store, not a private store per teacher.** That
disqualifies `PropertiesService` as a way to give each teacher isolated storage under the current
deployment mode — the same conclusion the ticket's hypothesis anticipated. Confidence is high but
the label is **INFERRED**, not DOCUMENTED, because Google never spells out this specific
execute-as-mode interaction in one sentence.

---

## 1. The load-bearing question: what does `getUserProperties()` scope to under `USER_DEPLOYING`?

### 1.1 What the Properties reference pages say about "the user"

**DOCUMENTED.** The current, non-deprecated reference page for the object
`PropertiesService.getUserProperties()` returns:

> "Gets a property store that only the current or effective user can access, and only within this
> script."

— <https://developers.google.com/apps-script/reference/properties/properties-service> (Last
updated 2026-04-13 UTC)

That sentence is the crux, and it is genuinely ambiguous on its face: it says "current **or**
effective user," as if the two are the same thing, without stating what happens when they are
not (which is exactly the `USER_DEPLOYING` situation this ticket cares about). It is worth
noting, though, that the sentence reaches for the word **"effective"** — the same word Google
uses elsewhere specifically to mean "the identity the script executes as" (see `getEffectiveUser`
below) — rather than "active" or "accessing," which is what it would need to say to mean "whoever
is at the keyboard." That word choice is a small piece of evidence, not proof.

**DOCUMENTED, more directly, from the class actually backing the returned store.** The class-level
description for the (deprecated, but still live) `UserProperties` reference page states:

> "User Properties are key-value pairs unique to a user. User Properties are scoped per user; any
> script running under the identity of a user can access User Properties for that user only."

— <https://developers.google.com/apps-script/reference/properties/user-properties> (Last updated
2026-04-13 UTC)

A second, separate fetch of the same page paraphrased the same idea slightly differently — "scoped
per user, meaning a script can only access properties for the user running the script" — which is
consistent in substance (both versions tie the store to **the identity the script is running
under**, not to who is sitting at the browser) but is flagged here because the wording differed
between fetches, which the fetch tool's summarization pass can do. Treat the substance (store is
keyed to execution identity) as solid; treat the exact word-for-word phrasing as approximate.

The current (non-deprecated) `Properties` class reference page — the object type actually returned
by `getUserProperties()` today — was also checked and **does not** contain any sentence explaining
what determines "the user" for a user-scoped store:

> "The properties object acts as the interface to access user, document, or script properties."

— <https://developers.google.com/apps-script/reference/properties/properties> (Last updated
2026-04-13 UTC), no further scoping language on the page.

**So: the explicit "scoped to the identity the script runs under" sentence exists, but only on the
deprecated sibling class's page, not the current one.** Google has not removed that sentence, but
it also has not restated it anywhere that discusses execute-as-mode specifically. **UNSOURCED:** no
page found (reference or guide) that says in so many words "under a web app deployed to execute as
the owner, `getUserProperties()` returns the owner's store for every visitor."

### 1.2 `Session.getActiveUser()` vs `Session.getEffectiveUser()`

**DOCUMENTED, verbatim, from the `Session` reference page:**

> **`getActiveUser()`:** "Gets information about the current user. If security policies do not
> allow access to the user's identity, `User.getEmail()` returns a blank string. The circumstances
> in which the email address is available vary: for example, the user's email address is not
> available in any context that allows a script to run without that user's authorization, like a
> simple `onOpen(e)` or `onEdit(e)` trigger, a custom function in Google Sheets, or **a web app
> deployed to "execute as me" (that is, authorized by the developer instead of the user).**
> However, these restrictions generally do not apply if the developer runs the script themselves
> or belongs to the same Google Workspace domain as the user."
>
> **`getEffectiveUser()`:** "Gets information about the user under whose authority the script is
> running. **If the script is a web app set to 'execute as me' (the developer), this returns the
> developer's user account.** If the script is running under an installable trigger, this returns
> the account of the user who created the trigger. In most other scenarios, this returns the same
> account as `getActiveUser()`."

— <https://developers.google.com/apps-script/reference/base/session> (Last updated 2026-04-13
UTC)

This directly answers, and directly matters for **both this ticket and ticket 013**:

- `getEffectiveUser()` under `USER_DEPLOYING` is **documented, in so many words**, to return the
  developer's (the admin's) account. That part of both tickets' assumptions is confirmed outright, not
  inferred.
- `getActiveUser()` is where it gets interesting, and where ticket 013's worry is directly
  addressed by the text above rather than left open. The blank-string condition is documented to
  include, by name, **"a web app deployed to 'execute as me'"** — which is PickerWhale's exact
  deployment. Read in isolation, that sentence says a visiting teacher's `getActiveUser()` should
  come back blank. **But the very next sentence carves out an exception**: "these restrictions
  generally do not apply if the developer runs the script themselves **or belongs to the same
  Google Workspace domain as the user.**" PickerWhale's deployer (the admin) and every teacher are both
  `example.org` accounts in the same Workspace domain — so on a plain reading of this sentence, the
  exception applies and `getActiveUser().getEmail()` should return the visiting teacher's real
  address, not a blank string, despite the deployment being "execute as me."

**INFERRED (moderate-high confidence, and this is ticket 013's question, not this one's — flagging
it here because the same source answers both):** for an `example.org` teacher opening a PickerWhale
URL deployed `USER_DEPLOYING`/`DOMAIN`, `getActiveUser().getEmail()` should return that teacher's
real address, because the documented same-domain exception should apply. This is still **not
proof** — the word "generally" in Google's own sentence is doing a lot of work, and the sentence
does not promise the exception fires in every same-domain case. Ticket 013's plan to verify this
empirically against LoanerApp (already deployed in the identical configuration) remains
the right next step; this research upgrades that plan from "we don't know what the docs say" to
"the docs say it should work, and here is the exact sentence that could still be wrong in
practice."

**What this means for `getUserProperties()`, tying back to §1.1:** note the asymmetry. Google
documents `getActiveUser()` and `getEffectiveUser()` explicitly diverging under `USER_DEPLOYING`
(one is the visitor, one is the deployer). It does **not** document which of those two identities
`getUserProperties()` follows. §1.1's word "effective" and the `UserProperties` page's "identity …
under which the script is running" both point at `getEffectiveUser()`'s notion of identity (the
deployer, always), not `getActiveUser()`'s (the visitor, per §1.2). That is the reasoning behind
the Bottom Line's INFERRED conclusion.

### 1.3 Corroboration found, explicitly marked as non-primary

A web search surfaced a paraphrased claim — "When a web app is deployed to 'execute as me,' calls
to `getUserProperties()` will store/retrieve properties for the script owner, not the accessing
user" — but this sentence traces to the search tool's own synthesis of community discussion
(Google Groups threads on `google-apps-script-community`), **not to a quoted sentence on any
`developers.google.com` page.** One of the threads checked directly
(<https://groups.google.com/g/google-apps-script-community/c/GrMiEYHzMRU>) does not itself state
the claim — it was checked and found not to address the question directly, and carries no
identifiable Google-employee reply. **This is reported for completeness and explicitly not
counted as DOCUMENTED.** It agrees with the INFERRED conclusion above; it does not upgrade it.

---

## 2. PropertiesService limits

**DOCUMENTED, from the quotas page:**

> Consumer accounts: "Properties read/write: 50,000 / day"
> Google Workspace accounts: "Properties read/write: 500,000 / day"

— <https://developers.google.com/apps-script/guides/services/quotas> (Last updated 2026-09-03
UTC)

Since `example.org` is a Workspace domain, and PickerWhale's script executes as the admin's account
under `USER_DEPLOYING`, **500,000 combined Properties reads+writes/day is the ceiling that would
apply to the whole app** (all teachers combined), not 50,000 — because every execution runs as
the same Workspace account regardless of who is visiting (§1, §3).

**UNSOURCED (max size figures):** neither the `PropertiesService` reference page, the
`Properties`/`UserProperties` reference pages, nor the dedicated Properties Service guide page
state a maximum size for a single property value or a maximum total store size anywhere in the
text returned by the fetches performed this session:

> "To view the daily quotas and storage limits for the Properties service, see [Quotas for Google
> Services]."

— <https://developers.google.com/apps-script/guides/properties> (Last updated 2026-09-03 UTC) —
but the quotas page it points to, fetched directly, contains only the read/write **count** quota
above, not a byte-size or total-store-size limit. **I could not find a first-party page stating
the commonly-cited "~9KB per value / ~500KB per store" figures.** Ticket 006's framing ("roughly
500KB") should be treated as an unverified figure — possibly right, but not confirmed against a
primary source this session. If that number matters to the decision, it needs a further,
narrower search (or an empirical probe) rather than being carried forward as fact.

---

## 3. Quotas charged to the deploying account under `USER_DEPLOYING`

**DOCUMENTED, the core execution-time and concurrency numbers, from the quotas page** (Last
updated 2026-09-03 UTC, <https://developers.google.com/apps-script/guides/services/quotas>):

| Quota | Consumer (@gmail.com) | Google Workspace |
|---|---|---|
| Script runtime | 6 min / execution (both) | 6 min / execution (both) |
| Custom function runtime | 30 sec / execution (both) | 30 sec / execution (both) |
| Simultaneous executions per user | 30 / user (both) | 30 / user (both) |
| Simultaneous executions per script | 1,000 (both) | 1,000 (both) |
| Trigger total runtime / day | 90 min/day | 6 hr/day |
| Email recipients / day | 100/day | 1,500/day |
| URL Fetch calls / day | 20,000/day | 100,000/day |
| Properties read/write / day | 50,000/day | 500,000/day |

**DOCUMENTED but not specific to execute-as-mode:** the quotas page states quotas are counted "per
user and reset 24 hours after the first request," and its text (per this session's fetch) **"does
not explicitly distinguish between quotas charged to script owners versus accessing users for web
apps."** That distinction is not spelled out on the quotas page itself.

**INFERRED (high confidence, same reasoning pattern as §1):** because `USER_DEPLOYING` makes every
execution run under the admin's identity (§1.2, §1.4, and research 001 §1.2), and because the quotas
above are scoped "per user" against whichever identity actually executes the script, **all of
these quotas — script runtime, simultaneous executions, URL Fetch calls, email sends, and
Properties reads/writes — should accumulate against the admin's single account, pooled across every
teacher who uses the app, rather than being charged individually per visitor.** This is the
practical meaning of "the app runs as the deployer": the deployer's daily allowances become a
shared budget for the whole staff. A community thread (not a primary source, reported for
context only, same caveat as §1.3) describes this same effect in plain language: "If your app runs
as the developer, everything counts against your quota (instead of each user having its own)" —
consistent with, but not a substitute for, the documented per-user quota language above plus the
documented identity behavior of `USER_DEPLOYING`.

**Consumer vs. Workspace divergence, DOCUMENTED:** every quota in the table above has a materially
higher number for Workspace accounts than consumer accounts (2x–100x depending on the row). Since
the admin's deploying account is presumed to be the `example.org` Workspace account (not a personal
Gmail), the Workspace column is what applies — but this makes the deploying account's *type* a
load-bearing fact worth confirming explicitly if it hasn't been already.

---

## 4. Google Sheets storage limits

**DOCUMENTED, cell/column ceiling, from Google's own Drive Help page** (title: "Files you can store
in Google Drive"):

> "Up to 10 million cells or 18,278 columns (column ZZZ) for spreadsheets that are created in or
> converted to Google Sheets."

— <https://support.google.com/drive/answer/37603> (fetched 2026-09-14; page shows no visible "Last
updated" stamp)

**DOCUMENTED, an in-flight change as of this month:** Google's own Workspace Updates blog, dated
September 10, 2026 — four days before this research — announces:

> "we've increased the cell limit in Google Sheets from up to 10 million cells to **up to 20
> million cells**."

— <https://workspaceupdates.googleblog.com/2026/09/doubled-cell-limits-in-google-sheets-now-generally-available.html>
(published 2026-09-10)

**So there are two different first-party numbers current as of this research**, because the Drive
Help page (§ above) had apparently not yet been updated to reflect the September 10 rollout at
fetch time. **Take 20 million cells as the current figure** per the more recent, dated
announcement, but note the discrepancy rather than silently picking one. Either number is
irrelevant at PickerWhale's scale regardless.

**DOCUMENTED, cell character limit** — stated on the same Drive Help page in the context of
importing from Excel:

> "any cell with more than 50,000 characters will be removed in Sheets" [when converting from
> Excel]

— <https://support.google.com/drive/answer/37603> (fetched 2026-09-14)

This is stated in the context of *import/conversion*, not as a general "you cannot type/paste more
than 50,000 characters into any cell" statement. Multiple `support.google.com/docs` community
threads (e.g. "Your input contains more than the maximum of 50000 characters in a single cell")
corroborate that the same 50,000-character ceiling applies generally, to typed/pasted/scripted
values, not just imports — **but those are community forum threads, not a Help Center article
stating the general rule outright, so the general (non-import) case is UNSOURCED against a
primary page**, even though 50,000 characters/cell is very likely the right number to design
around either way.

**UNSOURCED: maximum number of sheet tabs per spreadsheet.** No `developers.google.com` or
`support.google.com` Help Center page was found this session stating a tab-count ceiling. A figure
of 200 tabs is widely repeated across third-party blogs and community threads, but no primary
Google source for it turned up in this session's searches. If the tab count matters to the
decision (e.g., "one tab per teacher" schemes), this number should be re-verified against a
canonical source or tested empirically before being relied on.

---

## 5. Round-trip cost

### 5.1 `google.script.run`

**DOCUMENTED, from the HTML Service communication guide:**

> "Client-side calls to server-side functions are asynchronous: after the browser requests that
> the server run the function `doSomething`, the browser continues immediately to the next line of
> code without waiting for a response." … "server function calls may not execute in the order you
> expect."
>
> "The `google.script.run` API allows 10 concurrent calls to server functions. If you make an 11th
> call while 10 are still running, the server function is delayed until one of the 10 spots is
> freed."

— <https://developers.google.com/apps-script/guides/html/communication> (Last updated 2026-09-03
UTC)

**UNSOURCED: any numeric latency or round-trip-time figure.** The guide documents the async
contract and the 10-concurrent-call ceiling, but states no millisecond/second figure for typical
or worst-case round-trip time. Ticket 006's "~1s `google.script.run` floor" (referenced in prior
research 001) is not sourced to a first-party page found this session — treat it as an empirical
observation from elsewhere in the project, not a documented Google figure.

### 5.2 Does `CacheService.getUserCache()` face the same scoping question as `PropertiesService`?

**DOCUMENTED, and the wording tracks `PropertiesService` closely:**

> `getUserCache()`: "Gets the cache instance scoped to the current user and script. User caches
> are specific to the current user of the script."
> `getScriptCache()`: "Gets the cache instance scoped to the script. Script caches are common to
> all users of the script."
> `getDocumentCache()`: "Gets the cache instance scoped to the current document and script.
> Document caches are specific to the current document which contains the script."

— <https://developers.google.com/apps-script/reference/cache/cache-service> (Last updated
2026-04-13 UTC)

**INFERRED, same reasoning as §1, same confidence level:** `getUserCache()`'s "current user"
language is exactly as ambiguous, in exactly the same way, as `getUserProperties()`'s "current or
effective user" language — and neither the `CacheService` reference page nor the `Cache` reference
page was found to state which identity governs this under `USER_DEPLOYING`. **Yes, this appears to
be the identical open question, unresolved by documentation for the identical reason.** There is
no basis in anything fetched this session to expect `CacheService` to behave any differently from
`PropertiesService` on this axis — if `getUserProperties()` is keyed to the effective user
(deployer) under `USER_DEPLOYING`, `getUserCache()` should be too, by the same word choice and the
same lack of an execute-as-mode carve-out anywhere in its docs.

**DOCUMENTED, size and expiration ceilings, from the `Cache` class reference page** (methods
`put()` / `putAll()`):

> "The maximum amount of data that can be stored per key is 100KB."
> "The minimum [expiration] is 1 second and the maximum is 21600 seconds (6 hours)."

— <https://developers.google.com/apps-script/reference/cache/cache> (Last updated 2026-04-13 UTC)

Both figures were independently corroborated by third-party sources found via search (not cited
as primary, since the reference page itself already gives them directly): 100KB per key, 6-hour
(21,600s) maximum expiration, a 250-character key-length limit, and a roughly 1,000-item cache
cap with FIFO-style eviction — the key-length and item-cap figures were **not** independently
confirmed against the primary reference page this session and are reported here only as
third-party corroboration, not as DOCUMENTED.

**Practical bottom line for CacheService, given both the 6-hour expiration ceiling and the
scoping question:** `CacheService` cannot outlast a school day reliably (6 hours is close to a
school day, not longer than one) and — per the inference above — offers no more per-teacher
isolation than `PropertiesService` does under the current deployment mode. Nothing here changes the
candidate set the ticket is choosing among; it only confirms `CacheService` was never a serious
fourth option, for the same structural reason `PropertiesService` is in question.

---

## What remains genuinely unknown after this research

- **Whether `getUserProperties()` under `USER_DEPLOYING` truly does key to the deployer for every
  visitor** — this is INFERRED at high confidence from documented components (§1.1, §1.2), not
  itself a single documented sentence. It could be empirically tested cheaply: have a second real
  `example.org` account write a distinct value via `getUserProperties()` on a `USER_DEPLOYING` web
  app (LoanerApp, already deployed in this exact configuration per ticket 013, is the
  obvious test bed) and see whether the admin's own script instance can read it back. That is the same
  empirical step ticket 013 already wants for `getActiveUser()`, and could confirm or refute this
  ticket's bottom line in the same sitting.
- **The exact maximum size of a single Properties value and of a whole property store** — not
  found on any primary page fetched this session (§2).
- **The maximum number of sheet tabs per spreadsheet** — not found on any primary page fetched
  this session (§4).
- **Any numeric `google.script.run` round-trip latency figure** — not documented; the guide
  describes the async contract and a concurrency cap only, no timing (§5.1).
- **Whether `example.org`'s Workspace status (vs. a consumer account) applies to the admin's specific
  deploying account** — assumed, not independently re-confirmed this session, and it changes which
  column of the §3 table applies.

**None of the above was verified by deployment.** Where this document says something is
DOCUMENTED, the quote and URL are above and can be re-checked directly. Where it says INFERRED,
the reasoning chain is shown and could be wrong. No fetch performed this session came back as a
web filter page, SSO redirect, or login page — every citation above reflects content that was
checked and looked like genuine Google documentation.
