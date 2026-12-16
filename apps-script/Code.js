/**
 * PickerWhale — server.
 *
 * doGet does the one thing the whole substrate choice rests on: it inlines the Teacher's
 * Groups into the page. After this function returns, the page is expected never to call
 * back. Nothing on this project is callable from the client, by design — there is no server
 * function for the client to reach.
 *
 * Tickets 016 and 017 replaced the fixture with the real read. The Groups now come out of the
 * Teacher's own spreadsheet, found through the control sheet that provisioning maintains.
 *
 * NEVER call DriveApp from this project. Scopes are inferred from code, so one DriveApp call
 * silently upgrades this project to the Restricted `drive` scopes with no warning. Provisioning
 * lives in its own project for exactly this reason — see provisioning/. The consequence shows
 * up in teacherFile_(): this project can open a spreadsheet by id and it cannot go looking for
 * one, which is why the mapping has to arrive from the control sheet rather than from a search.
 */

/**
 * One per load, at random, and chosen here rather than in the page.
 *
 * The naming ticket says the self-deprecation is what obliges the rest of the app to
 * look confidently made, so every one of these has to carry that alone.
 *
 * Only the app carries one. The refusal, setting-up and error cards keep the fixed
 * tagline instead: a card is the only thing a refused visitor or a Teacher mid-setup
 * ever sees, so it has one job, and a joke that changes on every reload is not it.
 *
 * Chosen here rather than in the page because the list then exists once. It was
 * briefly in Client.html, which meant the cards — which carry no script at all, on
 * purpose — could not have had one even when that was wanted.
 */
var SLOGANS = [
  'The pickerwheel we have at home.',
  'Epitomizing Ersatz Excellence',
  'Licensed to Krill',
  'Making Pods Manageable',
  'Blame the administrator for this.',
  'Thar she blows.',
  'Cetacean needed.',
  'Any port in a storm.',
  'No name left unpicked.',
  'Surfacing volunteers since 2026.',
  'Randomness, locally sourced.',
  'Overengineering volunteering.',
  'The wheel that doesn\u2019t phone home.',
  'No sign-up, no small print.',
  'Built in-house, because the other one wasn\u2019t.',
  'Free, and you\u2019re not the product.'
];

function slogan_() {
  return SLOGANS[Math.floor(Math.random() * SLOGANS.length)];
}

var STAFF_DOMAIN = '@example.org';

/** District student convention: the local part ends in two digits. Staff addresses do not. */
var STUDENT_LOCAL_PART = /\d\d$/;

/**
 * The PickerWhale Control spreadsheet, created by the provisioning project (ticket 015).
 *
 * A constant rather than a Script Property. The id is not a secret, there is exactly one of
 * these forever, and a property is invisible in git — so the failure mode of a property is a
 * wiped value nobody can restore from anywhere, which is worse than the failure mode of a
 * constant, which is a redeploy. It is recorded on ticket 015 as well, because a value that
 * lives in only one place lives nowhere.
 */
var CONTROL_ID = '';
var CONTROL_TAB = 'Teachers';
var CONTROL_COL_EMAIL = 1;
var CONTROL_COL_FILE_ID = 2;

/** Written by provisioning onto each Teacher file. See openVerified_(). */
var META_TEACHER = 'pickerwhale.teacher';

/** Written by the app onto each Group's sheet tab. Absent means `class` (ticket 004). */
var META_KIND = 'pickerwhale.kind';

/**
 * The email → file id mapping is cached so the common load pays one openById instead of two.
 *
 * Script cache, not user cache: under executeAs USER_DEPLOYING the User store keys to the
 * *effective* user, so all forty Teachers would share the admin's one store — ticket 006
 * disqualified it on exactly those grounds, and the same reasoning disqualifies it here. The
 * address goes in the key instead.
 *
 * Six hours, and self-healing rather than invalidated. A newly provisioned Teacher is never
 * stale because they were never cached — a miss reads the control sheet. The only stale entry
 * possible is a mapping that *changed*, and that is caught for free by the check that already
 * has to happen: a cached id whose file does not open, or whose developer metadata names
 * somebody else, is dropped and looked up again. So nothing has to remember to clear anything.
 */
var CACHE_PREFIX = 'pw.file.';
var CACHE_SECONDS = 21600;

function doGet() {
  var t0 = Date.now();
  var who = currentTeacher_();

  var page = HtmlService.createTemplateFromFile('Index');
  page.state = 'refused';
  page.slogan = slogan_();
  page.headline = 'This app is for district staff.';
  page.reason = '';
  page.boot = 'null';

  if (!who.ok) {
    page.reason = who.reason;
    /* No address. A refusal is usually a student, and who they are is not this
       project's business — the reason is what troubleshooting needs, and a member of
       staff wrongly refused will say so while the row is still near the bottom. */
    logEvent_('', 'refused', who.reason, null, '', Date.now() - t0, '');
  } else {
    var found = teacherFile_(who.email);

    if (found.state === 'ok') {
      var readAt = Date.now();
      var groups = readGroups_(found.ss);
      var readMs = Date.now() - readAt;

      var entryCount = 0;
      for (var i = 0; i < groups.length; i++) entryCount += groups[i].entries.length;

      page.state = 'app';

      /*
       * The load contract, made literal. Everything the page needs to run a lesson travels
       * with it: escaping `<` is what keeps a Group called "Ms A < Ms B" from ending the
       * script tag. Borrowed from LoanerApp's doGet, which has been doing this with
       * the roster since it shipped.
       *
       * Built only for an allowed Teacher with a file. Everyone else gets a card and no data
       * at all — not hidden data, absent data.
       */
      var serverMs = Date.now() - t0;
      var logMs = logEvent_(who.email, 'load', 'ok', null,
        'groups=' + groups.length + ' entries=' + entryCount, serverMs,
        'read=' + readMs + 'ms ' + (found.cached ? 'file id cached' : 'control sheet read'));

      page.boot = JSON.stringify({
        email: who.email,
        groups: groups,
        entryCount: entryCount,
        readMs: readMs,
        cached: !!found.cached,
        logMs: logMs,
        serverMs: serverMs
      }).replace(/</g, '\\u003c');

    } else if (found.state === 'pending') {
      page.state = 'pending';
      logEvent_(who.email, 'load', 'pending', null, '', Date.now() - t0, 'queued for provisioning');
      page.headline = 'Setting up PickerWhale for you.';
      page.reason = who.email + ' is on the list. Your spreadsheet is created within about ' +
        'five minutes — reload this page then, and it will be waiting.';

    } else {
      /*
       * Fail closed, loudly. Showing a Teacher somebody else's Classes is the worst outcome
       * this project has, so anything the app is not certain about ends here rather than in a
       * Class list. An empty list would be the dangerous version of this card: it looks like a
       * Teacher with no Classes, and a Teacher would believe it.
       */
      page.state = 'error';
      logEvent_(who.email, 'load', 'error', null, '', Date.now() - t0, found.reason);
      page.headline = 'PickerWhale cannot open your Classes.';
      page.reason = found.reason;
    }
  }

  return page.evaluate()
    .setTitle('PickerWhale')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Find the Teacher's spreadsheet, or say why not.
 *
 * Returns { state: 'ok', ss, cached } · { state: 'pending' } · { state: 'error', reason }.
 *
 * `pending` is a real, routine state, not a failure: the gate admits every non-student
 * @example.org address, which is a larger set than the provisioned Teachers, and the app cannot
 * create the file itself because that needs Drive. What it can do is write the address into
 * column A of the control sheet, which the `spreadsheets` scope already covers, and let the
 * provisioning project's timer turn the row into a file. That is the whole of self-service
 * provisioning: split across two projects along exactly the scope boundary the map draws.
 */
function teacherFile_(email) {
  if (!CONTROL_ID) {
    return {
      state: 'error',
      reason: 'This deployment has no control spreadsheet configured, so it cannot find ' +
        'anybody’s Classes. Tell your administrator: CONTROL_ID in Code.js is empty.'
    };
  }

  var cache = CacheService.getScriptCache();
  var key = CACHE_PREFIX + email;
  var cachedId = null;
  try {
    cachedId = cache.get(key);
  } catch (err) {
    cachedId = null;
  }

  if (cachedId) {
    var quick = openVerified_(cachedId, email);
    if (quick.state === 'ok') {
      quick.cached = true;
      return quick;
    }
    // Stale or wrong. Drop it and do the full lookup, which is the authority.
    try { cache.remove(key); } catch (err2) {}
  }

  /* Shared with the Log, so a load that both looks up and logs opens this file once. */
  var control = control_();
  if (!control) {
    return {
      state: 'error',
      reason: 'The control spreadsheet did not open. Tell your administrator — nothing you did ' +
        'caused this.'
    };
  }

  var row = controlRowFor_(control, email);

  if (!row) {
    queueForProvisioning_(control, email);
    return { state: 'pending' };
  }
  if (!row.fileId) {
    // On the list, not yet built: the timer has not come round, or the last run refused it.
    return { state: 'pending' };
  }

  var opened = openVerified_(row.fileId, email);
  if (opened.state === 'ok') {
    try { cache.put(key, row.fileId, CACHE_SECONDS); } catch (err4) {}
    opened.cached = false;
  }
  return opened;
}

/**
 * Open by id and prove the file is this Teacher's before returning it.
 *
 * Provisioning writes each Teacher's address into their file's developer metadata precisely so
 * that a control sheet whose rows have been sorted or shifted is *detectable*. The admin hand-edits
 * column A beside row-aligned script data; without this check a paste that moved rows would
 * serve one Teacher another Teacher's Classes, silently, with nothing erroring anywhere.
 *
 * The check costs one call on a spreadsheet that has to be opened regardless, which is the
 * cheapest insurance in this file against the most expensive mistake it could make.
 */
function openVerified_(fileId, email) {
  var ss;
  try {
    ss = SpreadsheetApp.openById(fileId);
  } catch (err) {
    return {
      state: 'error',
      reason: 'Your PickerWhale spreadsheet did not open. Tell your administrator — the file may ' +
        'have been moved or deleted. Nothing is lost by this page refusing to load it.'
    };
  }

  var found = ss.createDeveloperMetadataFinder().withKey(META_TEACHER).find();
  if (!found.length) {
    return {
      state: 'error',
      reason: 'Your PickerWhale spreadsheet is not tagged with an owner, so this app will not ' +
        'open it. Tell your administrator: running auditTeacherFiles will say what is wrong.'
    };
  }
  if (String(found[0].getValue()).trim().toLowerCase() !== email) {
    return {
      state: 'error',
      reason: 'The spreadsheet on file for you belongs to somebody else, so PickerWhale has ' +
        'stopped rather than show you their Classes. Tell your administrator: the control sheet rows ' +
        'are misaligned.'
    };
  }

  return { state: 'ok', ss: ss };
}

/** The control sheet row for an address, or null. Column A is the admin's, B–E the script's. */
function controlRowFor_(control, email) {
  var sheet = control.getSheetByName(CONTROL_TAB);
  if (!sheet) return null;

  var last = sheet.getLastRow();
  if (last < 2) return null;

  var values = sheet.getRange(2, CONTROL_COL_EMAIL, last - 1, CONTROL_COL_FILE_ID).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim().toLowerCase() === email) {
      return {
        rowNumber: i + 2,
        fileId: String(values[i][1] || '').trim()
      };
    }
  }
  return null;
}

/**
 * Append an address to the queue the provisioning project drains.
 *
 * The only write this project makes to the control sheet, and deliberately the smallest one
 * available: column A of a new row, with an address that came from currentTeacher_() and never
 * from anything a visitor typed. It never touches columns B–E, which are the mapping itself,
 * so the worst a bug here can do is add a row.
 *
 * Locked and re-read, because two page loads from the same Teacher a second apart would
 * otherwise both append. A duplicate is not fatal — provisioning refuses the second copy and
 * the first still produces a file — but a control sheet the admin reads by eye should not collect
 * litter that means nothing.
 *
 * Failure here is silent on purpose. The Teacher is already being shown the "setting up" card;
 * turning a failed append into an error card would replace an accurate, reassuring message
 * with an alarming one over something the next page load retries anyway.
 */
function queueForProvisioning_(control, email) {
  var lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(5000)) return;
  } catch (err) {
    return;
  }

  try {
    if (controlRowFor_(control, email)) return;
    var sheet = control.getSheetByName(CONTROL_TAB);
    if (!sheet) return;
    sheet.getRange(sheet.getLastRow() + 1, CONTROL_COL_EMAIL).setValue(email);
  } catch (err2) {
    // Nothing to do, and nothing worth alarming a Teacher about.
  } finally {
    try { lock.releaseLock(); } catch (err3) {}
  }
}

/**
 * The Teacher's Groups: one sheet tab each, column A verbatim.
 *
 * Nothing here parses, reshapes or splits anything. An Entry is a label and topics have to
 * work, so "Photosynthesis, respiration" is one Entry with a comma in it and not two Entries
 * (ticket 004). Blank cells are skipped because a blank cell is not an Entry; the value of a
 * non-blank cell is passed through exactly as Sheets holds it.
 *
 * A Group's identity is its tab's permanent getSheetId(), never its name, so renaming a Class
 * orphans nothing that points at it (ticket 006).
 *
 * Sessions live in the columns beside column A and travel with the Group (ticket 019).
 */
function readGroups_(ss) {
  var kinds = kindsByTab_(ss);
  var sheets = ss.getSheets();
  var out = [];

  for (var i = 0; i < sheets.length; i++) {
    var sheet = sheets[i];

    /* Hidden means deleted (ticket 018). The tab is kept so the admin can undo a mis-tap
       a Teacher cannot, which only works if the app itself never looks at it again. */
    if (sheet.isSheetHidden()) continue;

    var id = sheet.getSheetId();
    var entries = columnA_(sheet);
    var kind = kinds[id];

    /*
     * The one tab that is not a Group: the blank sheet Sheets puts in every new spreadsheet.
     * Provisioning leaves it exactly as it found it rather than guessing a Class name, so a
     * freshly provisioned Teacher has one empty, untagged tab that means "nothing here yet".
     *
     * Every tab the app itself creates carries the kind metadata, so "untagged and empty" is
     * unambiguous. An empty Class the Teacher made is tagged and survives; only the factory
     * sheet is skipped.
     */
    if (!kind && !entries.length) continue;

    var saved = readPods_(sheet);

    out.push({
      id: id,
      kind: kind === 'custom' ? 'custom' : 'class',
      name: sheet.getName(),
      entries: entries,
      /* Inlined rather than fetched on demand, because loading a Session is use and
         the load contract only ever permits a round trip on a save. A Session is a
         kilobyte or two; a Teacher with twenty of them costs a page a few tens of
         kilobytes once, against a second of waiting every single time. */
      sessions: readSessions_(sheet),
      pods: saved ? saved.pods : null,
      podBy: saved ? saved.podBy : null,
      podN: saved ? saved.podN : null
    });
  }

  return out;
}

/** Column A of one tab, verbatim, blanks dropped. */
function columnA_(sheet) {
  var last = sheet.getLastRow();
  if (last < 1) return [];

  var values = sheet.getRange(1, 1, last, 1).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var v = values[i][0];
    if (v === '' || v === null || v === undefined) continue;
    var s = String(v);
    if (!s.trim()) continue;
    out.push(s);
  }
  return out;
}

/**
 * Every tab's kind in one call.
 *
 * The spreadsheet-level finder returns metadata attached to any of its sheets, so a Teacher
 * with a dozen Groups costs one call rather than a dozen. A per-tab finder would have landed
 * straight on the cold start, which is the number this whole design is protecting.
 *
 * Absent means `class` (ticket 004), so the map it returns is deliberately sparse and the
 * caller treats a missing entry as a Class.
 */
function kindsByTab_(ss) {
  var map = {};
  var found;
  try {
    found = ss.createDeveloperMetadataFinder().withKey(META_KIND).find();
  } catch (err) {
    return map;
  }

  for (var i = 0; i < found.length; i++) {
    var sheet;
    try {
      sheet = found[i].getLocation().getSheet();
    } catch (err2) {
      continue;
    }
    if (sheet) map[sheet.getSheetId()] = String(found[i].getValue()).trim().toLowerCase();
  }
  return map;
}

/**
 * The gate. Every server function calls this FIRST — not just doGet.
 *
 * Under executeAs USER_DEPLOYING an ungated function runs with the admin's authority against the admin's
 * files, so a gate on the page entry point alone is not a gate. The deployment is DOMAIN
 * because the access enum has no Google Group value, which means students can reach the URL;
 * this is what stops them.
 *
 * Fails closed against every shape getActiveUser can fail in — empty string, null, undefined,
 * or a thrown exception — because which one it is has never been observed (ticket 013 saw the
 * success path only, with a control) and the gate must not depend on knowing.
 */
function currentTeacher_() {
  var raw;
  try {
    raw = Session.getActiveUser().getEmail();
  } catch (err) {
    return { ok: false, reason: 'no identity' };
  }
  if (!raw) return { ok: false, reason: 'no identity' };

  var email = String(raw).trim().toLowerCase();
  if (email.slice(-STAFF_DOMAIN.length) !== STAFF_DOMAIN) {
    return { ok: false, reason: 'not a district staff account' };
  }

  var local = email.slice(0, email.length - STAFF_DOMAIN.length);
  if (!local) return { ok: false, reason: 'no identity' };
  if (STUDENT_LOCAL_PART.test(local)) {
    return { ok: false, reason: 'not a district staff account' };
  }

  return { ok: true, email: email };
}

/**
 * Template include.
 *
 * The trailing underscore is load-bearing, not a style choice: any global function without one
 * is callable from the client through google.script.run, and under execute-as-deployer that
 * means callable with the admin's authority by anyone who can reach the URL. `include` was reachable
 * that way from ticket 003 until this ran — it only ever returned this project's own HTML, so
 * nothing leaked, but the map's rule is that every server function is gated and the cheapest way
 * to gate one that has no business being called is to make it uncallable. Private functions are
 * still visible to the template engine, which runs in the script's own scope.
 */
function include_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/* ===========================================================================
 * Writing Classes back — ticket 018.
 *
 * The first and only functions on this project that are callable from the page,
 * and therefore the first that can be called by anyone who can reach the URL.
 * Under executeAs USER_DEPLOYING they would run with the admin's authority against
 * the admin's files, so each one begins with writableFile_(), which runs the gate and
 * then resolves the spreadsheet **from the caller's own address**.
 *
 * Note what is deliberately absent from every signature below: a file id. The
 * page never says which spreadsheet to write to and could not be believed if it
 * did. It names a sheet tab inside a file the server chose.
 *
 * These are also the only round trips the app makes. The load contract says the
 * ~1s google.script.run floor may be paid on save and never on use — so a Spin,
 * a Pod sort and a Class switch must not reach this code, and the client counts
 * saves separately from every other call so that stays checkable.
 * =========================================================================== */

/** Marks a tab the Teacher deleted. Hidden, kept, and recoverable by the admin. */
var META_DELETED = 'pickerwhale.deleted';

/**
 * The gate, then the file, for every write. Returns { ok, ss } or { ok:false, error }.
 *
 * The error strings are what a Teacher reads, so they say what to do rather than what
 * went wrong internally — and they are deliberately the same failures doGet already
 * knows how to explain, reached through the same teacherFile_().
 */
function writableFile_() {
  var who = currentTeacher_();
  if (!who.ok) return { ok: false, error: 'This app is for district staff.' };

  var found = teacherFile_(who.email);
  if (found.state === 'pending') {
    return { ok: false, error: 'Your spreadsheet is still being set up. Reload in a minute.' };
  }
  if (found.state !== 'ok') {
    return { ok: false, error: found.reason };
  }
  return { ok: true, ss: found.ss, email: who.email };
}

/**
 * Create or update one Group's sheet tab: its name, its Entries, its kind.
 *
 * One call does all three because they are one act at the desk — a Teacher presses
 * Save class, not Save name and then Save entries. `id` null means "make one"; the
 * real getSheetId() comes back in the reply, and that is what the page must key off
 * from then on.
 *
 * Only column A is touched. Sessions live in the columns beside it (ticket 019), and
 * a write that cleared the row would take them with it.
 */
function saveGroupToSheet(payload) {
  var ctx = writableFile_();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  var ss = ctx.ss;
  var name = String((payload && payload.name) || '').trim();
  var kind = (payload && payload.kind) === 'custom' ? 'custom' : 'class';
  var entries = (payload && payload.entries) || [];
  var id = (payload && payload.id !== null && payload.id !== undefined) ? Number(payload.id) : null;

  var sheet = null;
  if (id !== null && !isNaN(id)) {
    sheet = sheetById_(ss, id);
    if (!sheet) {
      return {
        ok: false,
        error: 'That group is no longer in your spreadsheet. Reload the page to see what is.'
      };
    }
  }

  var problem = nameProblem_(name, ss, sheet);
  if (problem) {
    logEvent_(ctx.email, 'save-group', 'refused', sheet ? sheet.getSheetId() : null, '', null, problem);
    return { ok: false, error: problem, field: 'name' };
  }

  if (!sheet) sheet = ss.insertSheet(name);
  else if (sheet.getName() !== name) sheet.setName(name);

  writeColumnA_(sheet, entries);
  setKind_(sheet, kind);

  logEvent_(ctx.email, 'save-group', 'ok', sheet.getSheetId(),
    'entries=' + entries.length, null, kind + (id === null ? ' · created' : ''));

  return { ok: true, id: sheet.getSheetId(), name: sheet.getName() };
}

/**
 * Delete a Group — which hides and tags its tab rather than removing it.
 *
 * The admin's decision, and the reasoning is that the two outcomes are not comparable. A
 * removed tab takes every Entry with it, a Teacher has no Drive access and therefore
 * no undo and no version history, and the action sits one mis-tap away from a button
 * pressed in front of a class. A hidden tab costs a row in a file nobody looks at.
 *
 * The tab is renamed as well as tagged, because the admin restores this by looking at a
 * spreadsheet, and developer metadata is invisible to a person reading a tab strip.
 *
 * Hiding the last visible sheet throws, so a blank one is inserted first when that
 * would happen. An untagged empty tab is exactly what a freshly provisioned file has
 * and readGroups_ already knows to skip it, so this costs nothing.
 */
function deleteGroupFromSheet(id) {
  var ctx = writableFile_();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  var ss = ctx.ss;
  var sheet = sheetById_(ss, Number(id));
  if (!sheet) return { ok: true };      // already gone; the page and the sheet agree

  if (visibleSheetCount_(ss) <= 1) ss.insertSheet();

  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var archived = sheet.getName() + ' (deleted ' + stamp + ')';
  if (archived.length > 100) archived = archived.slice(0, 100);
  if (!sheetNamed_(ss, archived)) sheet.setName(archived);

  sheet.addDeveloperMetadata(META_DELETED, stamp);
  sheet.hideSheet();

  logEvent_(ctx.email, 'delete-group', 'ok', sheet.getSheetId(), '', null, 'hidden and tagged');

  return { ok: true };
}

/**
 * Sheets' own tab rules, refused with a message rather than silently rewritten —
 * ticket 004 traded naming freedom for a tab strip the admin can scan, and a rule enforced
 * by quietly changing what a Teacher typed is a rule they can never learn.
 *
 * Hidden tabs are ignored by the duplicate check: they are deleted Groups, and a
 * Teacher rebuilding "Grade 7A" after deleting it should not be told the name is taken
 * by something they cannot see.
 */
function nameProblem_(name, ss, self) {
  if (!name) return 'Give this group a name before saving it.';
  if (name.length > 100) return 'That name is too long. Sheets allows 100 characters.';
  if (/[:\\\/?*\[\]]/.test(name)) return 'A name cannot contain : \\ / ? * [ or ].';

  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (self && sheets[i].getSheetId() === self.getSheetId()) continue;
    if (sheets[i].isSheetHidden()) continue;
    if (sheets[i].getName().toLowerCase() === name.toLowerCase()) {
      return 'You already have a group called “' + sheets[i].getName() + '”.';
    }
  }
  return '';
}

/**
 * Replace column A with the Entries, and nothing else.
 *
 * The column is forced to plain-text format first. Without it Sheets would read an
 * Entry beginning with `=` as a formula and a topic called "007" as the number 7 —
 * both of which would come back from the next load as something the Teacher did not
 * type, which is the one thing "verbatim" was supposed to rule out.
 */
function writeColumnA_(sheet, entries) {
  var rows = entries.length;
  if (rows > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());

  sheet.getRange(1, 1, sheet.getMaxRows(), 1).clearContent();
  if (!rows) return;

  var values = [];
  for (var i = 0; i < rows; i++) values.push([String(entries[i])]);

  var range = sheet.getRange(1, 1, rows, 1);
  range.setNumberFormat('@');
  range.setValues(values);
}

/** One kind per tab, replaced rather than accumulated. Absent means `class`. */
function setKind_(sheet, kind) {
  var found = sheet.createDeveloperMetadataFinder().withKey(META_KIND).find();
  for (var i = 1; i < found.length; i++) found[i].remove();
  if (found.length) found[0].setValue(kind);
  else sheet.addDeveloperMetadata(META_KIND, kind);
}

function sheetById_(ss, id) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === id) return sheets[i];
  }
  return null;
}

function sheetNamed_(ss, name) {
  return !!ss.getSheetByName(name);
}

function visibleSheetCount_(ss) {
  var sheets = ss.getSheets();
  var n = 0;
  for (var i = 0; i < sheets.length; i++) if (!sheets[i].isSheetHidden()) n++;
  return n;
}

/* ===========================================================================
 * Sessions and Pods — ticket 019.
 *
 * The layout is ticket 006's, not a fresh decision:
 *
 *   A   Entries, verbatim, no header (ticket 004)
 *   B   deliberately empty — a gutter, so a hand-edit of column A cannot run
 *       into script data and so the tab reads as two things rather than one
 *   C   the Session's name, in plain text, so the admin can read "Lab pairs, Reading
 *       groups, Field trip" off the tab without running anything
 *   D   that Session's Entries and Pods as JSON
 *   E   the Group's *current* Pods, one cell, row 2
 *
 * **One Session per row**, which is the part that matters. A hundred Sessions in
 * a single cell would pass every test anybody would run and then hit Sheets'
 * 50,000-character ceiling months later, in front of a class, having worked
 * perfectly until then. Rows make the ceiling boring.
 *
 * Row 1 of C, D and E is a header. Column A has no header and does not get one:
 * its first row is an Entry, and the two columns are simply independent.
 * =========================================================================== */

var COL_GUTTER = 2;
var COL_SESSION_NAME = 3;
var COL_SESSION_DATA = 4;
var COL_PODS = 5;

var SESSION_HEADERS = [
  'Session',
  'Session data — written by PickerWhale',
  'Current pods'
];

/** Sheets refuses a cell over 50,000 characters. Refuse first, with a sentence. */
var CELL_LIMIT = 45000;

/**
 * Save a Session under a name, replacing any Session already using it.
 *
 * A Session is a frozen snapshot: the Entries *as they are now*, together with the
 * Pods *as they are now*. It is allowed to drift from the Class — a Session saved in
 * September can hold a child who left in November, and nothing here reconciles the
 * two, because a snapshot that quietly updates itself is not a snapshot.
 */
function saveSessionToSheet(payload) {
  var ctx = writableFile_();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  var sheet = sheetById_(ctx.ss, Number(payload && payload.groupId));
  if (!sheet) return { ok: false, error: 'That group is not in your spreadsheet. Reload the page.' };

  var name = String((payload && payload.name) || '').trim();
  if (!name) return { ok: false, error: 'Give the session a name.', field: 'session' };
  if (name.length > 120) return { ok: false, error: 'That session name is too long.', field: 'session' };

  var record = {
    entries: (payload && payload.entries) || [],
    pods: (payload && payload.pods) || [],
    podBy: (payload && payload.podBy) || 'size',
    podN: (payload && payload.podN) || 4,
    savedAt: new Date().toISOString()
  };
  var json = JSON.stringify(record);
  if (json.length > CELL_LIMIT) {
    return {
      ok: false,
      error: 'That session is too big for one spreadsheet cell. Save fewer pods, or split the group.',
      field: 'session'
    };
  }

  ensureSessionHeaders_(sheet);

  var row = sessionRowFor_(sheet, name);
  if (!row) row = nextSessionRow_(sheet);

  sheet.getRange(row, COL_SESSION_NAME).setNumberFormat('@').setValue(name);
  sheet.getRange(row, COL_SESSION_DATA).setNumberFormat('@').setValue(json);

  /* Counts and bytes, never the Session's name — a Teacher may well have named it
     after a child, and the troubleshooting question is size and success anyway. */
  logEvent_(ctx.email, 'save-session', 'ok', sheet.getSheetId(),
    'entries=' + record.entries.length + ' pods=' + record.pods.length, null,
    json.length + ' chars');

  return { ok: true, session: sessionFromRow_(name, json) };
}

/** Remove a Session. The row goes, so nothing accumulates blank names. */
function deleteSessionFromSheet(payload) {
  var ctx = writableFile_();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  var sheet = sheetById_(ctx.ss, Number(payload && payload.groupId));
  if (!sheet) return { ok: true };

  var name = String((payload && payload.name) || '').trim();
  var row = sessionRowFor_(sheet, name);
  if (!row) return { ok: true };

  /* Only the two Session columns are cleared, never the row — deleting the row would
     take an Entry out of column A with it, which is the kind of bug that is invisible
     until somebody notices a child missing from the wheel. */
  sheet.getRange(row, COL_SESSION_NAME, 1, 2).clearContent();
  compactSessions_(sheet);

  logEvent_(ctx.email, 'delete-session', 'ok', sheet.getSheetId(), '', null, '');

  return { ok: true };
}

/**
 * The Group's current Pods.
 *
 * Not a Session: this is the arrangement on screen, saved because a Teacher who drags
 * four names into place and walks to the board has already said what they meant. It
 * is one cell rather than one row each, because there is only ever one of it.
 */
function savePodsToSheet(payload) {
  var ctx = writableFile_();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  var sheet = sheetById_(ctx.ss, Number(payload && payload.groupId));
  if (!sheet) return { ok: false, error: 'That group is not in your spreadsheet. Reload the page.' };

  ensureSessionHeaders_(sheet);

  var pods = (payload && payload.pods) || [];
  var cell = sheet.getRange(2, COL_PODS);

  if (!pods.length) {
    cell.clearContent();
    return { ok: true };
  }

  var json = JSON.stringify({
    pods: pods,
    podBy: (payload && payload.podBy) || 'size',
    podN: (payload && payload.podN) || 4
  });
  if (json.length > CELL_LIMIT) return { ok: false, error: 'Those pods are too big to save.' };

  cell.setNumberFormat('@').setValue(json);
  logEvent_(ctx.email, 'save-pods', 'ok', sheet.getSheetId(),
    'pods=' + pods.length, null, (payload && payload.podBy) || '');
  return { ok: true };
}

/** Every Session on a tab, in sheet order, so the drawer lists them as the admin sees them. */
function readSessions_(sheet) {
  var rows = sheet.getMaxRows();
  if (rows < 2) return [];

  var values = sheet.getRange(1, COL_SESSION_NAME, rows, 2).getValues();
  var out = [];
  for (var i = 1; i < values.length; i++) {          /* row 1 is the header */
    var name = String(values[i][0] || '').trim();
    if (!name) continue;
    var s = sessionFromRow_(name, values[i][1]);
    if (s) out.push(s);
  }
  return out;
}

/** The Group's current Pods, or null. A cell somebody has mangled reads as null. */
function readPods_(sheet) {
  if (sheet.getMaxRows() < 2) return null;
  var raw = String(sheet.getRange(2, COL_PODS).getValue() || '').trim();
  if (!raw) return null;
  try {
    var p = JSON.parse(raw);
    if (!p || !p.pods || !p.pods.length) return null;
    return p;
  } catch (err) {
    return null;
  }
}

/**
 * A row becomes a Session, or nothing.
 *
 * Unparseable JSON is dropped rather than thrown, because one corrupted cell must not
 * cost a Teacher their whole Class at eight in the morning. The name survives in
 * column C either way, which is what lets the admin see that something was there.
 */
function sessionFromRow_(name, raw) {
  var data;
  try {
    data = JSON.parse(String(raw || ''));
  } catch (err) {
    return { name: name, entries: [], pods: [], broken: true };
  }
  if (!data) return { name: name, entries: [], pods: [], broken: true };

  return {
    name: name,
    entries: data.entries || [],
    pods: data.pods || [],
    podBy: data.podBy || 'size',
    podN: data.podN || 4,
    savedAt: data.savedAt || ''
  };
}

function sessionRowFor_(sheet, name) {
  var rows = sheet.getMaxRows();
  if (rows < 2) return 0;
  var values = sheet.getRange(1, COL_SESSION_NAME, rows, 1).getValues();
  var want = String(name || '').trim().toLowerCase();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim().toLowerCase() === want) return i + 1;
  }
  return 0;
}

function nextSessionRow_(sheet) {
  var rows = sheet.getMaxRows();
  var values = rows >= 2 ? sheet.getRange(1, COL_SESSION_NAME, rows, 1).getValues() : [];
  var last = 1;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim()) last = i + 1;
  }
  var row = last + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
  return row;
}

/**
 * Close the gap a deletion leaves.
 *
 * Purely so the tab reads as a list rather than as a list with holes in it — the admin is
 * the only person who ever sees this, and ticket 004 bought readability on purpose.
 * Only columns C and D move; column A is not touched.
 */
function compactSessions_(sheet) {
  var rows = sheet.getMaxRows();
  if (rows < 2) return;

  var values = sheet.getRange(2, COL_SESSION_NAME, rows - 1, 2).getValues();
  var kept = [];
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim()) kept.push(values[i]);
  }
  while (kept.length < values.length) kept.push(['', '']);

  sheet.getRange(2, COL_SESSION_NAME, kept.length, 2).setValues(kept);
}

/** Written once, so the tab explains itself to the one person who ever opens it. */
function ensureSessionHeaders_(sheet) {
  if (String(sheet.getRange(1, COL_SESSION_NAME).getValue() || '').trim()) return;
  sheet.getRange(1, COL_SESSION_NAME, 1, SESSION_HEADERS.length)
    .setValues([SESSION_HEADERS])
    .setFontWeight('bold');
}

/* ===========================================================================
 * The Log.
 *
 * A tab on the control spreadsheet — the admin's file, which no Teacher can reach —
 * recording what happened, so that "PickerWhale is broken" can be answered by
 * looking rather than by asking a Teacher to remember what they clicked.
 *
 * WHAT IS DELIBERATELY NOT IN IT
 *
 * No Entry labels. No Group names. No Session names. Nothing a child is called
 * ever reaches this tab, and neither does anything a Teacher typed — a Group is
 * identified by its sheet id and its size, which is what a troubleshooting
 * question actually turns on ("did the save go through", "how big is it", "how
 * slow was it") and never by what is written in it.
 *
 * The one place a name could slip through is a client-side error message, since
 * a JavaScript exception can in principle quote a value. Those are truncated,
 * and it is worth knowing that the gap exists rather than pretending it does not.
 *
 * COST
 *
 * A row is written inside doGet, which means the load pays for it. That is the
 * deliberate choice: the alternative is the page reporting itself after it
 * renders, which would put a round trip on every load and destroy the one
 * property this whole design is built to keep. The cost is measured instead of
 * assumed — doGet returns it to the page as BOOT.logMs — and LOGGING below
 * turns the whole thing off in one line if it ever stops being worth it.
 *
 * Nothing here is allowed to break a page. Every call is wrapped; a log that
 * fails is a log that fails.
 * =========================================================================== */

var LOGGING = true;
var LOG_TAB = 'Log';
var LOG_HEADERS = [
  'When', 'Teacher', 'Event', 'Outcome', 'Group id', 'Counts', 'Server ms', 'Notes'
];

/* Sheets will hold far more than this; the limit is how much a person can scan.
   Trimming happens rarely and in one block rather than a row at a time. */
var LOG_MAX_ROWS = 5000;
var LOG_KEEP_ROWS = 4000;

/** Opened at most once per execution, and shared with the file lookup. */
var controlSheet_ = null;

function control_() {
  if (controlSheet_) return controlSheet_;
  if (!CONTROL_ID) return null;
  try {
    controlSheet_ = SpreadsheetApp.openById(CONTROL_ID);
  } catch (err) {
    controlSheet_ = null;
  }
  return controlSheet_;
}

/**
 * One row. Returns how long it took, so the caller can report it honestly rather
 * than letting it hide inside a number labelled something else.
 *
 * `who` is an address for a Teacher and **empty for a refused visitor** — a refusal
 * is usually a student, and a student's identity is not something this project
 * collects. The reason is logged instead, which is what troubleshooting needs: if
 * a member of staff is wrongly refused they will say so, and the row will be there
 * at the right time with the reason on it.
 */
function logEvent_(who, event, outcome, groupId, counts, ms, notes) {
  if (!LOGGING) return 0;
  var t0 = Date.now();
  try {
    var ss = control_();
    if (!ss) return 0;

    var sheet = ss.getSheetByName(LOG_TAB);
    if (!sheet) sheet = makeLogTab_(ss);

    sheet.appendRow([
      new Date(),
      who || '',
      event,
      String(outcome == null ? '' : outcome).slice(0, 300),
      groupId == null ? '' : groupId,
      counts || '',
      ms == null ? '' : ms,
      String(notes || '').slice(0, 300)
    ]);

    trimLog_(sheet);
  } catch (err) {
    /* A log that cannot be written is a log that cannot be written. It is never
       allowed to become a Teacher's problem. */
  }
  return Date.now() - t0;
}

function makeLogTab_(ss) {
  var sheet = ss.insertSheet(LOG_TAB);
  sheet.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1).setNote(
    'Written by the PickerWhale web app.\n\n' +
    'Deliberately contains no student names, no group names and no session names — ' +
    'a group is identified by its sheet id and its size. The oldest rows are trimmed ' +
    'automatically once there are more than ' + LOG_MAX_ROWS + '.'
  );
  return sheet;
}

function trimLog_(sheet) {
  var last = sheet.getLastRow();
  if (last <= LOG_MAX_ROWS) return;
  sheet.deleteRows(2, last - LOG_KEEP_ROWS);
}

/**
 * The page reporting a problem it met on its own side.
 *
 * Gated like everything else, and it is the one callable here that exists purely for
 * troubleshooting: a JavaScript error inside the frame is otherwise completely
 * invisible to the admin, and it is exactly the failure a Teacher describes as "it stopped
 * working" with no other detail. The page fires this at most once per load.
 *
 * It costs a round trip, which is allowed because something has already gone wrong —
 * and it increments the client's PROBLEMS counter, which is correct rather than
 * unfortunate: the count moving is itself the signal.
 */
function reportProblem(payload) {
  var who = currentTeacher_();
  if (!who.ok) return { ok: false };

  logEvent_(
    who.email,
    'client-error',
    String((payload && payload.message) || 'unknown').slice(0, 300),
    (payload && payload.groupId) || null,
    '',
    null,
    String((payload && payload.where) || '').slice(0, 140) + ' · ' +
      String((payload && payload.agent) || '').slice(0, 140)
  );
  return { ok: true };
}
