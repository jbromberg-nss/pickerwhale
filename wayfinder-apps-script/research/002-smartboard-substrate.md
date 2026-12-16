# Research: Does an Apps Script web app work on a classroom smartboard?

Ticket: [002-smartboard-substrate](../tickets/002-smartboard-substrate.md) · researched 2026-09-14

**Every claim below is tagged.** `[DOCUMENTED]` = stated in a primary source, quoted and dated.
`[INFERRED]` = a conclusion drawn from primary sources, with the reasoning shown. `[UNSOURCED]` =
could not be established; stated as such rather than reasoned into a confident answer.

---

## Verdict

**The smartboard requirement survives, but not by the route the ticket assumed.** The wheel does
not get the whole screen by calling the Fullscreen API from inside the page — that path is
blocked or at best unverified, and it is the wrong lever anyway. It gets the whole screen because
a human presses **F11**, or because the app is launched in a **window with no browser chrome**,
both of which are user-agent behaviour that iframe sandboxing provably cannot touch.

Four results change the design:

1. **Fullscreen API: assume unavailable.** It is gated by Permissions Policy, not by sandbox, and
   the default allowlist is `'self'` — which a cross-origin frame on `script.googleusercontent.com`
   does not satisfy. Google documents the sandbox tokens but **never documents whether its wrapper
   iframe carries `allowfullscreen`**, so this is formally undetermined. One 30-second test settles
   it (below). **Design so that fullscreen is a nice-to-have, never a dependency.**
2. **`<meta viewport>` written into your HTML file is silently discarded.** Google says so
   explicitly. You must call `HtmlService`'s `addMetaTag()` server-side. This is a real trap.
3. **Bookmarks are stable — if and only if you redeploy the *existing* deployment.** Google
   documents that updating a deployment "maintains the same URL." `clasp deploy` without a
   deployment ID creates a *new* one on a *new* URL, and the old deployment stays live serving old
   code. The landmine is not a broken bookmark; it is a **silently stale** one.
4. **Touch and keyboard work — but build on Pointer Events, not Touch Events.** MDN warns that many
   browsers disable the Touch Events API on desktop devices *even those with touch screens*, which
   is precisely what a smartboard is. A wheel built on `touchstart` can work perfectly under a
   mouse and do nothing under a finger on the board. Pointer Lock and orientation lock are blocked;
   neither is needed.

On cold start, **nothing has changed and nothing is coming.** Apps Script became a Workspace *core
service* on 2026-06-22 — real governance, and relevant to the MAP's privacy argument — but it is
still **absent from the Workspace SLA**, and the SLA measures *server-side error rate*, not
latency. A tenfold slowdown that still returns HTTP 200 is structurally invisible to Google's
public reporting. The words *latency*, *startup*, *cold start* and *warm* appear **zero times**
across the entire Apps Script guide set and the complete release-note history. LoanerApp's 5–15s / 60–75s
figures have not been superseded, contradicted or updated; carry them forward.

The load-contract decision in the MAP ("a page teachers open once and leave open") is the right
one and is reinforced, not undermined, by what follows.

---

## 1. The iframe sandbox, and the Fullscreen API

### 1.1 What Google actually applies `[DOCUMENTED]`

From [HTML Service: Restrictions](https://developers.google.com/apps-script/guides/html/restrictions)
(page last updated **2026-09-03**), the IFRAME sandbox mode sets exactly these keywords:

```
allow-same-origin  allow-forms  allow-scripts  allow-popups
allow-downloads    allow-modals allow-popups-to-escape-sandbox
allow-top-navigation-by-user-activation   (standalone script projects only)
```

> "The `allow-top-navigation` keyword, which allows the content to navigate its top-level browsing
> context, is restricted."

Corroborated by the [Apps Script release notes](https://developers.google.com/apps-script/releases)
entry of **2021-09-01**: *"In the HTML Service iframe sandbox, `allow-top-navigation`, which allows
the content to navigate its top-level browsing context, is restricted and not set as an attribute
in the sandbox."*

`[DOCUMENTED]` There is no longer a choice about this. From
[`HtmlOutput.setSandboxMode()`](https://developers.google.com/apps-script/reference/html/html-output)
(last updated **2026-04-13**): *"This method now has no effect."* All scripts run in `IFRAME` mode.

`[DOCUMENTED]` The frame is genuinely cross-origin. The parent is `script.google.com`; the content
is served from `script.googleusercontent.com`. Google's own
[Content Service](https://developers.google.com/apps-script/guides/content) page (**2026-09-03**)
says: *"For security, content returned by the Content service is redirected to a one-time URL at
`script.googleusercontent.com`."* The
[IFRAME migration guide](https://developers.google.com/apps-script/migration/iframe)
(**2026-09-03**) confirms the origin change from the developer's side: Picker users *"need to call
`setOrigin` because content is served from a new domain."*

`[INFERRED]` The structure is a **nested** pair of iframes, not one. This is asserted consistently
by two independent third-party sources — the
[iframe-resizer Apps Script guide](https://iframe-resizer.com/guides/google_apps_script/)
(*"The Google Apps Script platform creates a nested iframe between your app and the page it is
host on"*, no date shown) and
[joshuatz, 2019-06-16 / updated 2020-10-08](https://joshuatz.com/posts/2019/google-apps-script-authorization-in-a-cross-origin-iframe/)
(*"Google Apps Script **double** iframes your content in"*). **Google does not document the wrapper
structure at all.** Treat the nesting as probable, not certain.

### 1.2 Fullscreen is gated by Permissions Policy, not by sandbox `[DOCUMENTED]`

This is the single most important correction to the ticket's framing. Adding or removing sandbox
tokens can never enable or disable fullscreen.

- **There is no `allow-fullscreen` sandbox keyword.** The complete sandboxing flag set in the
  [HTML Standard](https://html.spec.whatwg.org/multipage/browsers.html#sandboxing) (Living
  Standard, **2026-09-14**) covers navigation, origin, forms, pointer lock, scripts, automatic
  features, `document.domain`, modals, orientation lock, presentation, downloads and custom
  protocols. **Nothing fullscreen-related.** MDN's token list on
  [`<iframe>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe)
  (**2026-08-04**) likewise contains no such token.
- **The gate is the `fullscreen` permission policy, whose default allowlist is `'self'`.** From the
  [WHATWG Fullscreen Standard](https://fullscreen.spec.whatwg.org/) (**2026-07-17**): *"This
  specification defines a policy-controlled feature identified by the string 'fullscreen'. Its
  default allowlist is `'self'`."* MDN
  ([Permissions-Policy: fullscreen](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/fullscreen),
  **2026-01-27**): *"The top-level browsing context and same-origin iframes are allowed access to
  the `fullscreen` feature by default."*
- **`allowfullscreen` is a legacy alias for the policy.** Fullscreen Standard (**2026-07-17**):
  *"Unless overridden by the `allow` attribute, setting `allowfullscreen` on an iframe is
  equivalent to `<iframe allow="fullscreen *">`."* (Note: `*`, not `'src'` — some older Feature
  Policy material said `'src'`; no current primary source does.)
- **`allow-same-origin` does not help.** It only stops the frame being forced into an opaque
  origin (MDN `<iframe>`, **2026-08-04**). The frame's real origin is still
  `script.googleusercontent.com`, still cross-origin to `script.google.com`.

`[INFERRED — directly entailed]` Because the Apps Script frame is cross-origin, the `'self'`
default **does not cover it**. Fullscreen therefore works only if Google puts `allowfullscreen` or
`allow="fullscreen"` on that iframe element.

### 1.3 Does Google put `allowfullscreen` on the frame? — **UNDETERMINED** `[UNSOURCED]`

This is the one question the research could not close, and it should not be papered over.

- Google's restrictions page documents the **`sandbox` attribute's keywords**. It says nothing
  about the element's `allow` or `allowfullscreen` attributes **either way**. Absence from that
  list is *not* evidence of absence from the element.
- There is a long-standing feature request,
  [Issue 36762664 "Allow access to the Fullscreen API in HtmlService"](https://issuetracker.google.com/issues/36762664)
  (opened **2014-12-21** per search metadata). **Its status and any Google response could not be
  read** — Google Issue Tracker requires sign-in and returned only a sign-in page.
- **Empirical verification was blocked.** Attempting to fetch a live public `/exec` deployment from
  this workstation was intercepted by the district's TLS-inspecting content filter,
  which 302'd to `web-filter.example` and then to an Azure SSO login. No wrapper HTML could
  be read. *(This is itself a finding — see §6.)*

**What to do about it:** do not research this further. Deploy the app once, open it, and in the
browser console — with the frame context selected — evaluate:

```js
document.fullscreenEnabled
```

`[DOCUMENTED]` This is the correct probe.
[MDN `Document.fullscreenEnabled`](https://developer.mozilla.org/en-US/docs/Web/API/Document/fullscreenEnabled)
(**2025-04-10**): *"if an iframe containing the document lacks this attribute, `fullscreenEnabled`
will be `false`."* Fullscreen Standard (**2026-07-17**): the getter returns true only if the
document *"is allowed to use the fullscreen feature."*

`[DOCUMENTED]` If it is `false` and you call `requestFullscreen()` anyway, you get a **rejected
promise with `TypeError`** — not a thrown exception.
[MDN `Element.requestFullscreen()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen)
(**2026-09-11**) lists as a `TypeError` cause: *"The element is not permitted to use the
`fullscreen` feature, either because of Permissions Policy configuration or other access control
features."* **Feature-detect; never rely on catching.**

`[DOCUMENTED]` User activation is required regardless. Same MDN page: *"Transient user activation
is required."* Good news for a touch UI: activation flows correctly. Per the
[HTML Standard's user-activation model](https://html.spec.whatwg.org/multipage/interaction.html#tracking-user-activation)
(**2026-09-14**), a tap landing *inside* the frame activates that frame and its ancestors. So the
teacher's tap on the wheel is a valid activation source — activation is not the blocker here.

### 1.4 What actually gets the wheel the whole screen

**(a) F11 / the browser's own fullscreen — unaffected by any of this.** `[INFERRED, strongly]`
No spec says "F11 is exempt" in those words, but the conclusion is well founded: the Fullscreen
Standard's normative scope is **the API** (it governs `requestFullscreen()`/`exitFullscreen()` and
element-fullscreen only), and the HTML Standard's exhaustive sandboxing flag list contains nothing
that could affect user-agent chrome. MDN's
[Fullscreen API Guide](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API/Guide)
(**2026-03-23**) treats F11 purely as a user affordance (*"Pressing Esc or F11 exits all fullscreen
elements"*). **Sandbox and Permissions Policy constrain what the page's script may request, not
what the human at the board may do.** Caveat: in F11 state, `document.fullscreenElement` is `null`
inside the frame and no `fullscreenchange` fires — so **do not build layout logic that keys off
those events.** Key off `window.innerHeight` / a resize observer instead.

**(b) Launch it as a windowed app with no browser chrome.** `[DOCUMENTED]` the district is a managed Chrome
estate, so this is available as policy rather than as a teacher instruction.
[Automatically install web apps](https://support.google.com/chrome/a/answer/9367354)
(Chrome Enterprise Help, ©2026) documents `"url"`, `"default_launch_container"` set to `"tab"` or
`"window"`, and `"create_desktop_shortcut": true`. Admin-console-pushed, this puts a PickerWhale
icon on every teacher's desktop that opens chrome-free in its own window — which is a better
answer to "bookmark on the smartboard" than a bookmark. Chrome kiosk mode goes further
([Add web apps to Chrome kiosks](https://support.google.com/chrome/a/answer/9781496)) but is
almost certainly overkill for a machine that also runs everything else in the room.

**(c) A popup that escapes the sandbox.** `[INFERRED]` The frame has both `allow-popups` and
`allow-popups-to-escape-sandbox`, and MDN (**2026-08-04**) defines the latter as *"Allows a
sandboxed document to open a new browsing context without forcing the sandboxing flags upon it."*
A `window.open()`'d top-level document **is** covered by the `'self'` fullscreen default. This is
technically viable and **should be rejected anyway**: it means a second window, a popup-blocker
surface, and a second cold start. Recorded so nobody rediscovers it as a clever idea.

> **Design consequence.** Big-font legibility must come from CSS, not from the Fullscreen API.
> Size the wheel and names in viewport units against the frame's own box, add an optional
> "Fullscreen" button that is shown only when `document.fullscreenEnabled` is true, and put "press
> F11" in the teacher-facing note. The hard requirement is met by (a) and (b) with no dependency
> on (1.3) resolving favourably.

---

## 2. Viewport, zoom, orientation, scrollbars

### 2.1 Meta tags in your HTML file are thrown away — use `addMetaTag()` `[DOCUMENTED]`

This is the most immediately actionable finding in the whole ticket. From
[`Class HtmlOutput`](https://developers.google.com/apps-script/reference/html/html-output)
(last updated **2026-04-13**):

> "Meta tags included directly in an Apps Script HTML file are ignored."

The same page gives the **complete allowlist** for `addMetaTag(name, content)` — only these four:

> ```
> <meta name="apple-mobile-web-app-capable" content="..."/>
> <meta name="google-site-verification" content="..."/>
> <meta name="mobile-web-app-capable" content="..."/>
> <meta name="viewport" content="..."/>
> ```

So `doGet` must do, server-side:

```js
return HtmlService.createTemplateFromFile('Index').evaluate()
  .setTitle('PickerWhale')
  .addMetaTag('viewport', 'width=device-width, initial-scale=1')
  .addMetaTag('mobile-web-app-capable', 'yes');
```

`[DOCUMENTED]` There is a matching historical bug,
[Issue 36762197 "HTML Service in 'IFRAME' mode does not 'apply' viewport"](https://issuetracker.google.com/issues/36762197)
— **status unreadable**, Issue Tracker requires sign-in. `[INFERRED]` The existence of an
`addMetaTag` allowlist that specifically includes `viewport` is a strong signal that Google added
it to solve exactly this, and that the tag is emitted on the **outer** document rather than the
inner frame. That inference is not confirmed by any Google statement.

### 2.2 Zoom control from inside the frame: effectively none `[INFERRED]`

`[DOCUMENTED]` Only the top-level window has a distinct visual viewport.
[MDN Viewport concepts](https://developer.mozilla.org/en-US/docs/Web/CSS/CSSOM_view/Viewport_concepts)
(**2026-08-27**): *"Only the top-level window has a visual viewport that may be distinct from the
layout viewport. For included documents, the visual viewport and layout viewport are the same."*
And: *"Inside an `<iframe>`, the visual viewport is the size of the inner width and height of the
iframe."*

`[DOCUMENTED — as a genuine gap]` [CSS Viewport Module Level 1](https://drafts.csswg.org/css-viewport/)
(Editor's Draft, **2026-08-29**) does **not** normatively say whether the viewport meta element
applies in nested browsing contexts. Its change log records *"Apply `@viewport` to top level
document only"*, which is the at-rule, not the meta element. **This is unspecified.**

`[INFERRED]` Combining the two: the scale half of the viewport meta (`initial-scale`,
`user-scalable`, `minimum-scale`/`maximum-scale`) acts on the visual viewport, which a nested
document does not separately have — so those directives are inert inside the frame. `width=device-width`
is likewise moot because the frame's layout viewport is already the iframe element's box, set by
Google's CSS.

> **Design consequence: scale the wheel with CSS, not with the viewport.** `[DOCUMENTED]`
> [MDN `zoom`](https://developer.mozilla.org/en-US/docs/Web/CSS/zoom) (**2026-04-20**) — `zoom`
> affects layout and forces recalculation; `transform: scale()` does not. For an animated wheel
> use `transform`, which is compositor-friendly. Neither is gated by any sandbox flag or
> Permissions Policy directive. Use viewport units (`vmin`, `clamp()`) sized against the frame's
> own box for the name text.

### 2.3 Orientation lock: dead, twice over `[DOCUMENTED]`

[MDN `ScreenOrientation.lock()`](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock)
(**2025-11-03**) throws `SecurityError` if *"the document is forbidden to use the feature (e.g., by
omitting the keyword `allow-orientation-lock` from the `sandbox` attribute of an `iframe`
element)"*. Google's token list has no `allow-orientation-lock`. The same page also notes *"Orientation
locking typically requires the application to be in fullscreen mode first"* — which is §1.3.

**Irrelevant in practice.** A wall-mounted smartboard does not rotate.

### 2.4 Scrollbars: the frame's own can be suppressed; the outer one cannot be touched

`[DOCUMENTED]` [CSS Overflow Module Level 3](https://drafts.csswg.org/css-overflow-3/#overflow-propagation)
(Editor's Draft, **2026-08-13**) specifies that `overflow` on the root element propagates to *that
document's* viewport, falling through to `body` when `html` is `visible`.

`[INFERRED — directly entailed]` Since the frame's document has its own viewport (§2.2), setting
`overflow: hidden` **inside** the Apps Script page suppresses that frame's scrollbars. Set it on
**both** `html` and `body` — because of the propagation quirk, setting it on `html` alone leaves
`html`'s own used value as `visible`.

```css
html, body { height: 100%; margin: 0; overflow: hidden; }
```

`[INFERRED]` The **outer** iframe's `scrolling` attribute belongs to the embedding document on
`script.google.com` (MDN `<iframe>`, **2026-08-04**) and is **not settable from inside** — the
frame is cross-origin and cannot reach the parent DOM. `[UNSOURCED]` Whether Google's wrapper
produces a visible second scrollbar in practice, and whether it can be defeated, **could not be
verified** — the empirical probe was blocked (§6). Budget a few minutes on the first deploy to
check this; if a stray scrollbar appears at the wrapper level there is no documented fix.

---

## 3. What a bookmark points at — and whether `clasp deploy` breaks it

**This is the section that most changes the rollout plan, and the news is good with one sharp
caveat.**

### 3.1 The URL is stable across redeploys `[DOCUMENTED]`

From [Deployments](https://developers.google.com/apps-script/concepts/deployments)
(last updated **2026-09-03**), verbatim:

> "When you want to update the code used by an existing deployment (like a web app), you create a
> new **version** and then edit the deployment to point to that new version. This updates the
> application for all users while **maintaining the same URL or deployment ID**."

That is an unambiguous primary-source answer to the ticket's question. **A teacher's bookmark to
`/exec` survives redeployment.** The `/exec` URL embeds the *deployment* ID, not the version.

### 3.2 The landmine is real, but it is staleness, not breakage `[DOCUMENTED]`

Two documented facts combine badly:

- *"You can have multiple active versioned deployments at once."* (Deployments, **2026-09-03**)
- [`clasp`](https://developers.google.com/apps-script/guides/clasp) (last updated **2026-09-03**):
  `clasp deploy [version] [description]` **without** a deployment ID *"creates a new deployment
  instance"*. To update in place you must use `clasp redeploy <deploymentId> <version> <description>`
  — documented as *"update an existing deployment with a new version and description."*
  In clasp v3 the equivalents are `create-deployment` with `-i/--deploymentId` ("The deployment ID
  to redeploy") per the [google/clasp README](https://github.com/google/clasp).

`[INFERRED — directly entailed]` If you run bare `clasp deploy`, you get a **new deployment ID and
therefore a new `/exec` URL**. The teacher's bookmark still resolves, still authenticates, still
renders a wheel — **and silently serves the old code forever.** Nobody gets an error. Nobody
reports a bug. The teacher just never sees the fix.

> **Design consequence — record this as a standing rule, not a ticket.** Create the web app
> deployment **once**. Record its deployment ID in the repo. Every subsequent release is
> `clasp redeploy <thatId> <newVersion> "<desc>"` (v3: `clasp create-deployment -i <thatId>`).
> **Never run bare `clasp deploy` against this project.** Consider a `deploy.sh` that hard-codes
> the ID so the unsafe form cannot be typed by accident. If a stray deployment is ever created,
> `clasp undeploy <deploymentId>` removes it.

`[DOCUMENTED]` Two lesser operational notes:
[Quotas](https://developers.google.com/apps-script/guides/services/quotas) (**2026-09-03**) caps
**"Versions: 200 / script"** — each release burns one, so ~200 releases is the lifetime budget
before pruning. And [Web Apps](https://developers.google.com/apps-script/guides/web)
(**2026-09-03**): *"Web apps deployed in one domain cease to function if their ownership
changes... This can be corrected by having the new owner or collaborator redeploy the web app."*
**Whoever owns the script owns the URL.** Since this is the admin's script in the district's Workspace, that is
a person-dependency worth naming in the rollout ticket.

### 3.3 The "one-time URL" does not reach the address bar `[INFERRED]`

`[DOCUMENTED]` Programmatic GETs to `/exec` do 302. Google says so for ContentService (§1.1), and
the same behaviour is reported for web apps generally by
[Tanaike](https://medium.com/google-cloud/understanding-flow-of-request-to-web-apps-created-by-google-apps-script-ac49e80f7c6b):
a `curl` GET returns 302 to `https://script.googleusercontent.com/macros/echo?user_content_key=…&lib=…`,
and the redirect target must be requested with GET. Google's own guidance is consistent —
ContentService (**2026-09-03**): *"ensure the HTTP client is configured to follow redirects."*

`[INFERRED]` For a browser loading an **HtmlService** web app, the user-visible address stays at
`/exec` and the `googleusercontent` content lives *inside the frame*. The reasoning: Google
instructs developers to share the `/exec` URL with users and to paste it into Google Sites, and
documents that updating a deployment keeps "the same URL" — none of which would be coherent if the
browser ended up parked on a URL described as one-time. **This is an inference. It was not verified
empirically** (§6). It is low-risk — if it were wrong, bookmarking Apps Script web apps would be
impossible and the practice is widespread — but it is not a quote.

`[INFERRED]` Corollary for the rollout note: **teachers must bookmark `/exec`.** A bookmark made
from a URL containing `user_content_key` is a one-time URL and will not work twice.

---

## 4. Cold-start reality in 2026

**Short answer: LoanerApp's figures still stand, because nothing has replaced them and nothing has
changed. But one thing did change in June 2026, and it is not what anyone expected.**

### 4.1 Apps Script became a Workspace core service on 2026-06-22 — and it still has no SLA

`[DOCUMENTED]` [Apps Script release notes](https://developers.google.com/apps-script/releases),
entry dated **2026-06-22**:

> "Generally Available: Apps Script is generally available as a core service in Google Workspace,
> giving it the enterprise-grade data protection, robust administrative controls, and standard
> technical support that safeguard other core services."

Announced **2026-06-23** at
[workspaceupdates.googleblog.com](https://workspaceupdates.googleblog.com/2026/06/google-apps-script-workspace-core-service.html),
which cites *"Covered under the Google Cloud Terms of Service and Google Workspace for Education
Terms of Service."* `[DOCUMENTED]` Confirmed by the
[Workspace Services Summary](https://workspace.google.com/terms/user_features/) (last modified
**2026-08-31**), which now lists **Apps Script first** among "Main Core Services".

`[DOCUMENTED]` **And yet it is still absent from the SLA.** The
[Google Workspace SLA](https://workspace.google.com/terms/sla.html) (last modified **2026-08-31**,
the *same day*) defines "Google Workspace Covered Services" as Gmail, Calendar, Chat, Cloud Search,
Docs, Drive, Forms, Groups for Business, Keep, Meet, Pics, Sheets, Sites, Slides, Tasks, Vault,
Vids and Voice. **Apps Script is not in that list.**

`[DOCUMENTED]` Apps Script **is** on the
[Workspace Status Dashboard](https://www.google.com/appsstatus/dashboard/) (fetched 2026-09-14),
which offers only four states: Available / Service information / Service disruption / Service
outage. **There is no "degraded performance" state.**

> **This is the structurally important finding, and it deserves to be understood rather than
> skimmed.** `[DOCUMENTED]` The SLA's own definition: *"Downtime … means … a period of time during
> which the user web interface for the applicable Covered Services … has more than a five percent
> user error rate. Downtime is measured based on server side error rate."* `[INFERRED — directly
> entailed]` **The SLA measures errors, not latency.** So even if Apps Script were added to the SLA
> tomorrow, a platform event that made every load ten times slower while still returning HTTP 200
> would produce **zero Downtime, zero dashboard entry and zero credit.** The thing PickerWhale
> actually cares about is, by construction, outside the instrument.

### 4.2 Nothing in the runtime has changed that bears on startup latency `[DOCUMENTED]`

A term sweep of the **complete published release-note history** at
[developers.google.com/apps-script/releases](https://developers.google.com/apps-script/releases)
(fetched 2026-09-14):

| Term | Occurrences |
|---|---|
| `latency` | **0** |
| `startup` | **0** |
| `cold start` | **0** |
| `warm` / `warmup` | **0** |

The same sweep across six guide pages — `/guides/web`, `/guides/content`,
`/guides/html/best-practices`, `/guides/support/best-practices`, `/guides/services/quotas`,
`/guides/html/restrictions` — returns **zero** for every one of those terms, plus zero for
`SLA`, `uptime`, `container reuse` and `keep-alive`.

`[DOCUMENTED]` Every release-note entry from 2025–2026 in full: Gemini in the IDE (2026-08-03),
core service GA (2026-06-22), AddOnsResponseService (2026-03-12), Maps auth deprecation
(2026-03-05), Vertex AI advanced service (2026-01-12), samples gallery (2026-01-07), Analytics
advanced service deprecation (2025-06-04), an OAuth logging bug fix (2025-04-23), Forms
`setPublished` (2025-04-08), Rhino deprecation (2025-02-20), granular OAuth consent (2025-01-08).
**Not one is a runtime-performance change.**

`[DOCUMENTED]` The one substantive runtime event of the period is the forced **Rhino → V8**
migration: *"As of February 20, 2025, the Rhino runtime is deprecated. Scripts running on Rhino
will continue to function until January 31, 2026, after which they will no longer execute."*
That sunset date **has now passed**; V8 is the only runtime. Google frames it as a language and
maintenance matter and attaches **no performance claim**. The last release note claiming an
HtmlService speed improvement is the original IFRAME sandbox introduction, which predates 2015.

`[INFERRED]` Because Google has never published a startup-latency figure, **there is no baseline
against which any 2021 → 2026 change could be measured.** Any claim that Apps Script cold starts
got better or worse over that period is unsourceable in either direction.

### 4.3 Cold start as a concept: absent from the documentation entirely `[DOCUMENTED]`

This confirms and strengthens LoanerApp's finding. There is no documented notion of a cold start, a warm
instance, container reuse, instance warmup, keep-alive, provisioned concurrency or minimum
instances. Google exposes **no vocabulary, no metric, no control surface and no mitigation** for
startup latency. Unlike Cloud Run or Lambda — where cold starts are a first-class documented
concept with documented mitigations — Apps Script does not even acknowledge the phenomenon exists.

`[INFERRED]` Therefore the folk remedy of a timed trigger pinging `/exec` to "keep the app warm"
has **no documented basis whatsoever**. Since Google documents no instance model, there is nothing
in the docs to suggest it would do anything. **Do not build this** — the same conclusion LoanerApp
reached, now re-confirmed against the 2026 docs.

### 4.4 Loads are non-cacheable — confirmed, with a precision correction `[DOCUMENTED]`

The ticket (and LoanerApp) cite the "one-time URL" line. That citation needs a correction, because it is
about a different service than the one PickerWhale uses.

- `[DOCUMENTED]` The exact phrase *"For security, content returned by the Content service is
  redirected to a one-time URL at `script.googleusercontent.com`"* appears **only** on
  [Content Service](https://developers.google.com/apps-script/guides/content) (**2026-09-03**), and
  it says **Content service**. `[DOCUMENTED]`
  [TextOutput](https://developers.google.com/apps-script/reference/content/text-output)
  (**2026-04-13**) says the same for ContentService.
- `[DOCUMENTED]` For **HtmlService**, `googleusercontent` appears **zero times** across
  `/guides/web`, `/guides/html/best-practices`, `/guides/html/restrictions` and
  `/guides/html/communication`. The
  [HtmlOutput reference](https://developers.google.com/apps-script/reference/html/html-output)
  (**2026-04-13**) resolves the same *"Due to security considerations…"* opening clause to
  *"they must sanitize it"* — **sanitisation and sandboxing, not a redirect.** Google describes two
  different mitigations for the two services.
- `[DOCUMENTED]` The **302 and the cache headers** come from Google DevRel, not the reference docs:
  Justin Poehnelt, Google Workspace Developers, **2025-07-09**,
  ["You're Probably Using curl Wrong with Your Google Apps Script Web App"](https://dev.to/googleworkspace/youre-probably-using-curl-wrong-with-your-google-apps-script-web-app-1ed8)
  — *"it first hits a Google front-end server that responds with a **302 Found** status"*, the
  domain change *"is normal and expected… an important security measure to separate user generated
  content from Google applications"*, and the reproduced response headers include:

  ```
  cache-control: no-cache, no-store, max-age=0, must-revalidate
  ```

`[INFERRED]` **`no-store` settles the non-cacheability question.** No browser, CDN or intermediary
may persist the shell. Every load is a full round trip through Google's front end and a fresh
script execution, and **there is no documented mechanism to change that.** LoanerApp's "loads are
deliberately non-cacheable" is correct.

`[UNSOURCED]` That the URL issued to an **HtmlService** load is genuinely *single-use* is
documented for ContentService and **not** for HtmlService. Do not assert it without measuring.

### 4.5 Do the 5–15s / 60–75s numbers still hold?

**They have not been superseded, contradicted, or updated — and Google has published nothing that
would let anyone check.** That is the honest state of it.

`[DOCUMENTED — Google's own incident record]` The
[Status Dashboard incident history](https://www.google.com/appsstatus/dashboard/summary) (fetched
2026-09-14, trailing 365 days) contains exactly **one** Apps Script entry:

> **2026-03-13 — 2 hours 30 minutes.** *"We are experiencing intermittent errors with Google Docs,
> Apps Script, Google Slides, Google Drive, Google Calendar… A subset of customers may experience
> elevated error rates when accessing the impacted products in the US region."*

An **error-rate** event, 2.5 hours, shared across five products. **Zero Apps Script latency
incidents and zero multi-day incidents in the trailing year.** Note the dashboard *can* report
latency — it did so for AppSheet on 2025-10-09 (*"experienced increased latency"*). It simply has
never done so for Apps Script.

`[COMMUNITY-REPORTED, UNVERIFIED]` These are user anecdotes with no methodology and tiny samples.
Labelled as such rather than laundered into facts:

| Date | Reported magnitude | Duration | Thread |
|---|---|---|---|
| 2025-01-22 → 24 | qualitative *"painfully slow"* + 500s on `google.script.run` | ~2 days | [yA-7YUkarDI](https://groups.google.com/g/google-apps-script-community/c/yA-7YUkarDI) |
| 2024-11-21 → 12-10 | 800–3000 ms per `google.script.run` (steady state, not a regression) | n/a | [M0UHwkNKYUE](https://groups.google.com/g/google-apps-script-community/c/M0UHwkNKYUE) |
| 2022-03-03 → 09 | 4–5 s → 50–60 s (~12×) | ~1 week | [D9rPBvOr5L0](https://groups.google.com/g/google-apps-script-community/c/D9rPBvOr5L0) |
| 2021-07-08 → 14 | `doGet` 5–15 s → 60–75 s (~5×) | ~1 week | [7mBvElBwvnc](https://groups.google.com/g/google-apps-script-community/c/7mBvElBwvnc) |

**No 2026 multi-day latency regression report was found, from Google or from the community.**

`[DOCUMENTED]` LoanerApp was right to discount the widely-requoted *"400–1500 ms per `google.script.run`
call"*: it is a single 2024-11-30 forum post by a pseudonymous member with no methodology. **Google
has published no such number anywhere.** It should not be cited in this project either.

`[UNSOURCED]` Google Issue Tracker could not be read — every unauthenticated fetch returned a
sign-in wall. **Zero issue bodies were read.** Issue **#392042066** (the duplicate target for the
January 2025 web-app slowness report) is the one worth pulling with credentials if this ever
matters.

> **`[INFERRED]` The conclusion that matters, and it is uncomfortable:** the gap between Google's
> record (one 2.5-hour error event) and the community record (multi-day, multi-fold slowdowns) is
> **exactly what §4.1's definitions predict**. A tenfold latency regression that still returns
> HTTP 200 generates no error rate, no dashboard entry and no SLA credit. **The absence of Apps
> Script latency incidents on Google's dashboard is not evidence that they did not happen — it is
> evidence that Google's public reporting does not measure the thing.** So LoanerApp's 60–75s figure
> cannot be confirmed *or* refuted from Google, and it should be carried forward as the planning
> assumption precisely because nothing exists to replace it.

> **Design consequence — the MAP's call holds, and gets sharper.** The MAP already records a slow
> first load as *"an annoyance, not a dealbreaker"* and says the design *"must therefore favour a
> page teachers open once and leave open."* That is the correct reading and this research
> reinforces it. Two things follow. First, **the first paint must never be blank.** Google
> documents that *"The code in templates is executed once when the page is loaded, and no content
> is sent to the client until the processing is complete"*
> ([HTML Service Best Practices](https://developers.google.com/apps-script/guides/html/best-practices),
> **2026-09-03**) — so a template that does real work in front of the roster inline turns a slow
> morning into a white screen on a wall in front of thirty children. Keep `doGet` to a single
> batched `getValues()`, and ship a styled "PickerWhale is waking up" state that renders before
> the wheel. Second, **the bad-day path needs a visible answer.** On a 60-second morning the
> teacher will reload, which starts a second cold execution and makes it worse. The teacher-facing
> note should say: open it at the start of the day, leave the tab open, and do not reload.

---

---

## 5. Touch and keyboard on a touch device

### 5.1 Touch and pointer events: unrestricted `[INFERRED, from two documented absences]`

- No sandboxing flag covers touch, pointer, or generic input.
  [HTML Standard](https://html.spec.whatwg.org/multipage/browsers.html#sandboxing) (**2026-09-14**)
  — full flag list, nothing input-related.
- No Permissions-Policy directive exists for touch, pointer or keyboard events.
  [MDN Permissions-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy)
  (**2026-08-04**) — 50 directives, none of them these.
- [MDN Touch events](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events) (**2025-10-21**)
  makes no mention of iframes, sandbox or Permissions Policy at all.

With `allow-scripts` present, `touchstart`/`touchmove`/`touchend` and all Pointer Events work
normally in the Apps Script frame. **Nothing gates them.**

> **Design consequence `[DOCUMENTED]`: use Pointer Events, not Touch Events.** MDN (**2025-10-21**)
> flags Touch Events as *"Limited availability"* and warns: *"Many browsers disable touch events API
> on desktop devices (even those with touch screens)… **Recommendation:** Use Pointer Events API
> instead for cross-device support."* A classroom smartboard is precisely the "desktop device with a
> touch screen" this warns about. A wheel built on `touchstart` may not respond to a finger on the
> board while working perfectly under a mouse. `pointerdown`/`pointermove`/`pointerup` plus
> `touch-action: none` is the correct foundation, and it unifies finger, stylus and mouse in one
> code path.

### 5.2 Keyboard: works, but the frame must be focused first `[INFERRED]`

`[DOCUMENTED]` [HTML Standard, focus](https://html.spec.whatwg.org/multipage/interaction.html#focus)
(**2026-09-14**): *"key events routed to a navigable container get immediately routed to its content
navigable's active document"*, and *"Keyboard events are always targeted at this focused element"*,
resolved along a focus chain running up through nested navigables.

`[INFERRED — entailed]` The iframe (or something in it) must hold focus before keystrokes arrive.
A cross-origin parent cannot call `focus()` into the frame, so the practical mechanism is a click
or tap inside it, or Tab reaching it.

> **Design consequence.** A keyboard shortcut for "spin" (spacebar is the obvious one) will appear
> not to work if the teacher loads the page and immediately presses it, because focus is still in
> the wrapper. Either make the first interaction a tap on a large target — which a smartboard user
> does anyway — or call `focus()` on a wrapper element on load *and* accept that it may not take
> until the first click. **Do not ship keyboard as the only way to spin.** Tap on the wheel itself
> must be the primary gesture.

### 5.3 Pointer Lock: blocked. Irrelevant. `[DOCUMENTED]`

[MDN Pointer Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API)
(**2025-09-18**): *"While `<iframe>` work by default, 'sandboxed' `<iframe>`s block Pointer lock.
To avoid this limitation, use `<iframe sandbox="allow-pointer-lock">`."* Google's token list has no
`allow-pointer-lock`. Ordinary drag/flick gestures are unaffected — they are pointer events, not
pointer lock.

### 5.4 A tick sound will work, if you create the AudioContext in the tap handler `[DOCUMENTED]`

`[DOCUMENTED]` The `autoplay` permission policy also defaults to `self`
([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/autoplay),
**2025-07-04**), so the cross-origin frame is outside it. **But the user-interaction escape hatch
applies independently.** [MDN Autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
(**2026-09-10**) lists *"The user has interacted with the site (by clicking, tapping, pressing keys,
etc.)"* as sufficient, and says of Web Audio specifically: *"audio contexts are only able to play on
pages once there has been Sticky activation (user interaction)."*

`[INFERRED]` The teacher's tap that starts the spin **is** that activation, and sticky activation
never expires. **Create or `resume()` the `AudioContext` inside the tap handler, never at page
load** — an `AudioContext` constructed on load starts `suspended`, and resuming it later without a
gesture is subject to autoplay rules.

### 5.5 `alert`/`confirm`/`prompt` work — use `<dialog>` anyway `[DOCUMENTED]`

`allow-modals` is present, and MDN `<iframe>` (**2026-08-04**) defines it as permitting
`Window.alert()`, `confirm()`, `print()` and `prompt()`. The same entry notes *"opening a `<dialog>`
is allowed regardless of this keyword"* — so `<dialog>` is both styleable and immune to the token,
which matters for a big-font display where a native alert is unstyleable browser chrome.

---

## 6. A finding nobody asked for: the district filter is in the path

While attempting to fetch a live public `/exec` deployment for empirical verification, the request
from this workstation was intercepted by the district's TLS-inspecting content filter. The
observed chain (2026-09-14):

```
GET script.google.com/macros/s/…/exec
  → 302  web-filter.example/broker/dns?…&categoryid=NNNN
  → 302  web-filter.example/loginssoAzure.php…
  → 302  accounts.google.com/o/oauth2/v2/auth…
```

`[INFERRED]` This is why every empirical probe in this report failed, and it is a genuine rollout
risk that no amount of Google documentation covers: **the app depends on two hosts**,
`script.google.com` **and** `script.googleusercontent.com`. If the filter's category rules allow
the first but not the second, the page loads and the wheel never appears — a failure mode that
looks like a broken app, not like a blocked site. **Before rollout, confirm with district IT that
both hosts are allowed for the teacher role on the wired classroom network, and verify on an actual
smartboard rather than a laptop.** `[UNSOURCED]` Whether they currently are was not established.

---

## What could not be established

Stated plainly rather than reasoned around:

1. **Whether Google's wrapper iframe carries `allowfullscreen` / `allow="fullscreen"`.** Not
   documented either way; Issue Tracker inaccessible; empirical probe blocked. **Settled in 30
   seconds after the first deploy by reading `document.fullscreenEnabled`.**
2. **The status of Issue 36762664 (Fullscreen in HtmlService, opened 2014-12-21)** and
   **Issue 36762197 (viewport not applied in IFRAME mode)** — both require sign-in.
3. **Whether Google's wrapper produces a second, un-suppressible scrollbar** at the outer level.
4. **Whether the browser address bar stays at `/exec`** for an HtmlService web app. Strongly implied
   by Google's own instructions (§3.3) but never stated, and not verified here.
5. **Whether `addMetaTag('viewport', …)` lands on the outer document or the inner frame** — and
   therefore whether it has any effect at all. Inferred from the existence of the allowlist.
6. **Whether the two hosts pass the district filter** on the classroom network (§6).
7. **Any Google Issue Tracker content at all.** Every unauthenticated fetch returned a sign-in
   wall; **zero issue bodies were read**, here or by the latency sweep. Issue numbers in this
   report come from search-result titles only and are **not** characterised on that basis.
8. **Any Google-published latency figure for Apps Script**, of any kind, anywhere. The commonly
   requoted "400–1500 ms per `google.script.run` call" is a 2024 forum estimate, not a Google
   number (§4.5).
9. **Whether the `script.googleusercontent.com` URL for an *HtmlService* load is single-use.**
   Documented for ContentService; not for HtmlService (§4.4).
10. **Genuine per-page edit dates for the Apps Script guides.** Every `/guides/*` page carries an
    identical `2026-09-03 UTC` stamp and every `/reference/*` page an identical `2026-04-13 UTC`
    stamp — almost certainly site build timestamps, not content-edit dates. Read every "last
    updated" date in this report as *"as of that date the page said this"*, not as *"Google edited
    it then."*

Items 1, 3, 4 and 5 are all answered by a single ten-minute session with the first deployment open
and devtools on a real smartboard. **That session is worth more than any further desk research.**

---

## Checklist for the first deployment

Ten minutes on a real smartboard, in this order, closes six of the ten open items above:

- [ ] In the console, frame context selected: `document.fullscreenEnabled` → settles §1.3.
- [ ] Check the address bar reads `…/exec` → settles §3.3.
- [ ] Look for a second scrollbar at the wrapper level → settles §2.4.
- [ ] View source on the outer document; is there a `<meta name="viewport">`? → settles §2.1's
      inference about where `addMetaTag` lands.
- [ ] Record the deployment ID into the repo, and write `deploy.sh` around
      `clasp redeploy <thatId>` so bare `clasp deploy` can never be typed → §3.2.
- [ ] With a teacher account on the wired classroom network, confirm both `script.google.com` and
      `script.googleusercontent.com` pass the filter → §6.
- [ ] Time the first load of the morning with a stopwatch, three days running. This is the only
      number about this deployment that will ever exist.
