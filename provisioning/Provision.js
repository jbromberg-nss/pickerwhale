/**
 * PickerWhale — Teacher file provisioning.
 *
 * Run by the admin, from the script editor, as himself. This is NOT part of the Teacher-facing
 * web app and must never be pasted into it: it calls DriveApp, and scopes are inferred from
 * the code, so one DriveApp call in the web app's project silently upgrades that project to
 * the Restricted `drive` scopes. Keeping provisioning in its own project is what makes the
 * map's "never call DriveApp" rule mechanical rather than a thing to remember (ticket 012).
 *
 * The job: one spreadsheet per Teacher, in one folder, all owned by the admin, and a control sheet
 * recording which file belongs to which address (ticket 004).
 *
 * Nothing here ever shares anything. There is no setSharing, no addEditor, no addViewer, by
 * design — Teachers get no Drive access at all, and a shared folder would expose every
 * Teacher's file to every Teacher, which is the failure the one-file-per-Teacher structure
 * exists to prevent.
 */

var FOLDER_NAME = 'PickerWhale';
var CONTROL_NAME = 'PickerWhale Control';
var CONTROL_TAB = 'Teachers';

var PROP_FOLDER_ID = 'pickerwhale.folderId';
var PROP_CONTROL_ID = 'pickerwhale.controlId';

/** Developer metadata key. Makes each Teacher file self-identifying — see verifyMapping(). */
var META_TEACHER = 'pickerwhale.teacher';

var STAFF_DOMAIN = '@example.org';

/** district student convention: the local part ends in two digits. Staff addresses do not. */
var STUDENT_LOCAL_PART = /\d\d$/;

var COL_EMAIL = 1;
var COL_FILE_ID = 2;
var COL_FILE_NAME = 3;
var COL_PROVISIONED = 4;
var COL_STATUS = 5;

var HEADERS = ['Teacher email', 'File ID', 'File name', 'Provisioned', 'Status'];

/**
 * The entry point. Idempotent: creates a file for every address that does not have one and
 * touches nothing else, so re-running it is the normal way to add the Teacher who joined in
 * March rather than a recovery path.
 *
 * That idempotence is what the lock protects, and it was missing until 2026-09-17, when it
 * produced two files for every Teacher on the list. "Has this address got a file?" is answered
 * by reading column B, and the answer is only written after the file is made — so two runs
 * overlapping both read every row as unprovisioned and both create the lot. The five-minute
 * trigger fires on a wall clock that knows nothing about the admin pressing Run, so the overlap is
 * not an edge case, it is the ordinary consequence of doing both within five minutes.
 *
 * The damage is survivable and worth stating, because it shapes how hard the lock has to try:
 * the duplicate is tagged with the right address, so nobody is ever shown another Teacher's
 * Classes, and the loser of the race is simply an empty orphan in the folder. auditTeacherFiles
 * is what finds it.
 */
function provisionTeacherFiles() {
  /*
   * Thirty seconds, not zero. A run that cannot get the lock is one of two things: the trigger
   * firing under a manual run, where returning is exactly right because the manual run is
   * already doing the work; or the admin running it while a previous long run finishes, where a short
   * wait gets the admin what was asked for. Neither wants a retry loop. A trigger that gives up loses
   * nothing — the next one is five minutes away and the work is still queued.
   */
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    Logger.log(
      'Another provisioning run is already in progress — this one did nothing, on purpose. ' +
      'Nothing is lost: run it again in a minute, or let the five-minute trigger pick it up.'
    );
    return;
  }

  try {
    provisionTeacherFilesLocked_();
  } finally {
    lock.releaseLock();
  }
}

/* The body, which now only ever runs one at a time. Split out rather than wrapped in place so
   the early returns below stay early returns instead of becoming nested conditions. */
function provisionTeacherFilesLocked_() {
  var folder = getOrCreateFolder_();
  var control = getOrCreateControl_(folder);
  var sheet = control.getSheetByName(CONTROL_TAB);

  var rows = readRows_(sheet);
  if (!rows.length) {
    Logger.log(
      'No addresses found. Paste Teacher addresses into column A of "' + CONTROL_TAB +
      '" in ' + control.getUrl() + ' and run this again.'
    );
    return;
  }

  /*
   * Which addresses already have a file, worked out across the WHOLE sheet before a single file
   * is created. Doing this in the loop instead would make the answer depend on row order: an
   * unprovisioned row for an address whose provisioned row sits further down would be read as a
   * new Teacher and get a second file. The web app appends at the bottom so that ordering is
   * unlikely, but "unlikely" is not the standard for a function that creates Drive files, and a
   * hand-sorted column A makes it likely immediately.
   */
  var alreadyHasFile = {};
  for (var p = 0; p < rows.length; p++) {
    if (rows[p].fileId && !alreadyHasFile[rows[p].email]) {
      alreadyHasFile[rows[p].email] = rows[p].rowNumber;
    }
  }

  var created = 0;
  var skipped = 0;
  var refused = 0;
  var seen = {};

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var email = row.email;

    if (seen[email]) {
      writeStatus_(sheet, row.rowNumber, 'Refused: duplicate of row ' + seen[email]);
      refused++;
      continue;
    }
    seen[email] = row.rowNumber;

    var problem = addressProblem_(email);
    if (problem) {
      writeStatus_(sheet, row.rowNumber, 'Refused: ' + problem);
      refused++;
      continue;
    }

    if (row.fileId) {
      writeStatus_(sheet, row.rowNumber, checkExisting_(row.fileId, email));
      skipped++;
      continue;
    }

    /* This row has no file id, but the address does have a file on another row. Never create a
       second one: whatever the sheet has got into, another file is not the way out of it. */
    if (alreadyHasFile[email]) {
      writeStatus_(
        sheet, row.rowNumber,
        'Refused: ' + email + ' is already provisioned on row ' + alreadyHasFile[email] +
        '. No second file made. Delete this row once you have checked that one.'
      );
      refused++;
      continue;
    }

    var file = createTeacherFile_(folder, email);
    sheet.getRange(row.rowNumber, COL_FILE_ID).setValue(file.id);
    sheet.getRange(row.rowNumber, COL_FILE_NAME).setValue(file.name);
    sheet.getRange(row.rowNumber, COL_PROVISIONED).setValue(new Date());
    writeStatus_(sheet, row.rowNumber, 'OK');
    created++;
  }

  Logger.log(
    'Provisioning complete. Created ' + created + ', already present ' + skipped +
    ', refused ' + refused + '. Control sheet: ' + control.getUrl()
  );
}

/**
 * Reports without changing anything. Two things worth seeing before a school year starts:
 * rows whose file has gone or been reassigned, and files in the folder that no row claims —
 * which is how a departed Teacher's file surfaces. Removing one is a deliberate act and this
 * never does it; the ticket asked to make them easy to find, not to tidy them away.
 */
function auditTeacherFiles() {
  var folder = getOrCreateFolder_();
  var control = getOrCreateControl_(folder);
  var sheet = control.getSheetByName(CONTROL_TAB);
  var rows = readRows_(sheet);

  var claimed = {};
  var problems = [];

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row.fileId) {
      problems.push('Row ' + row.rowNumber + ' (' + row.email + '): no file yet.');
      continue;
    }
    claimed[row.fileId] = true;
    var state = checkExisting_(row.fileId, row.email);
    if (state.indexOf('OK') !== 0) {
      problems.push('Row ' + row.rowNumber + ' (' + row.email + '): ' + state);
    }
  }

  var orphans = [];
  var files = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (files.hasNext()) {
    var file = files.next();
    if (file.getId() === control.getId()) continue;
    if (!claimed[file.getId()]) {
      orphans.push(file.getName() + '  ' + file.getId());
    }
  }

  Logger.log('Audit of ' + folder.getName() + ' (' + folder.getUrl() + ')');
  Logger.log(problems.length ? 'Problems:\n  ' + problems.join('\n  ') : 'Problems: none.');
  Logger.log(
    orphans.length
      ? 'Unclaimed files — a departed Teacher, or a duplicate from before provisioning took a\n' +
        'lock. Deleting one is a deliberate act and this never does it; trashUnclaimedEmptyFiles\n' +
        'will trash the provably empty ones:\n  ' + orphans.join('\n  ')
      : 'Unclaimed files: none.'
  );
}

/**
 * Trashes the empty orphans, and nothing else.
 *
 * Written 2026-09-17 to clear up after the missing lock in provisionTeacherFiles, which made two
 * files for every Teacher on the list. Run auditTeacherFiles first: it prints the same set
 * without touching anything.
 *
 * This does not contradict the rule that provisioning never deletes a Teacher's file. That rule
 * exists because a Teacher file holds Entries somebody typed and nobody can regenerate — so the
 * rule is honoured by refusing, loudly, anything that might hold any. A file has to clear all
 * four of these to be trashed, and the first failure stops it:
 *
 *   1. No control-sheet row claims its id. A claimed file is a live Teacher's, full stop.
 *   2. It carries the pickerwhale.teacher tag, so it was made by createTeacherFile_ and is not
 *      something a human dropped into the folder.
 *   3. It has exactly one sheet — the one Sheets makes. A Teacher who has built anything has a
 *      tab the app created.
 *   4. That sheet is completely empty: no last row, no last column, not one typed space.
 *
 * Trash, never delete: Drive keeps it for thirty days, so the worst case of a mistake here is an
 * afternoon of restoring rather than an unrecoverable loss.
 */
function trashUnclaimedEmptyFiles() {
  var folder = getOrCreateFolder_();
  var control = getOrCreateControl_(folder);
  var rows = readRows_(control.getSheetByName(CONTROL_TAB));

  var claimed = {};
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].fileId) claimed[rows[i].fileId] = rows[i].email;
  }

  var trashed = [];
  var kept = [];

  var files = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (files.hasNext()) {
    var file = files.next();
    var id = file.getId();
    var name = file.getName();

    if (id === control.getId()) continue;
    if (claimed[id]) continue;

    var why = trashableProblem_(id);
    if (why) {
      kept.push(name + '  ' + id + '\n      kept: ' + why);
      continue;
    }

    file.setTrashed(true);
    trashed.push(name + '  ' + id);
  }

  Logger.log('Folder: ' + folder.getUrl());
  Logger.log(
    trashed.length
      ? 'Trashed ' + trashed.length + ' empty unclaimed file(s) — recoverable from Drive trash\n' +
        'for thirty days:\n  ' + trashed.join('\n  ')
      : 'Trashed nothing: no unclaimed file was provably empty.'
  );
  if (kept.length) {
    Logger.log(
      'Left alone ' + kept.length + ' unclaimed file(s), because each might hold somebody\'s\n' +
      'Entries. Look at these by hand:\n  ' + kept.join('\n  ')
    );
  }
}

/** Empty string means safe to trash. Any other string is the reason it was spared. */
function trashableProblem_(fileId) {
  var ss;
  try {
    ss = SpreadsheetApp.openById(fileId);
  } catch (err) {
    return 'it does not open (' + err.message + ')';
  }

  if (!ss.createDeveloperMetadataFinder().withKey(META_TEACHER).find().length) {
    return 'it carries no ' + META_TEACHER + ' tag, so provisioning did not make it';
  }

  var sheets = ss.getSheets();
  if (sheets.length !== 1) {
    return 'it has ' + sheets.length + ' tabs, so somebody has built something in it';
  }
  if (sheets[0].getLastRow() > 0 || sheets[0].getLastColumn() > 0) {
    return 'its one tab is not empty';
  }

  return '';
}

/**
 * Why a Teacher file carries its own address in developer metadata rather than trusting the
 * control sheet's row alignment: the admin hand-edits column A, and a paste that sorts or shifts
 * rows would desynchronise addresses from file ids. Row-aligned data alone would then serve
 * one Teacher another Teacher's Classes, silently and with no error anywhere. Developer
 * metadata makes each file self-identifying, so the mismatch is detectable instead.
 *
 * Metadata rather than a marker tab, because a tab would show up in the tab strip that
 * ticket 004 bought specifically so it reads as one tab per Class, and the app would have to
 * know to skip it.
 *
 * **Read-only, and that is the whole point.** It used to take an `allowTag` flag, and
 * provisionTeacherFiles passed it as true — so a run over a list of already-provisioned Teachers
 * could write developer metadata into a live Teacher's file, silently, as a side effect of a
 * function called "check". Re-running provisioning is meant to be the safe, ordinary act; it
 * cannot be that while it also writes into files belonging to people who were never in question.
 * An untagged file is now reported and left alone. Repairing one is a deliberate act, by hand.
 */
function checkExisting_(fileId, email) {
  var ss;
  try {
    ss = SpreadsheetApp.openById(fileId);
  } catch (err) {
    return 'PROBLEM: file id does not open (deleted, or not yours). ' + err.message;
  }

  var found = ss.createDeveloperMetadataFinder().withKey(META_TEACHER).find();
  if (!found.length) {
    return 'PROBLEM: file carries no Teacher tag, so the app will refuse to open it. ' +
      'Nothing here will add one — tag it by hand, deliberately, after checking whose it is.';
  }

  var tagged = found[0].getValue();
  if (tagged !== email) {
    return 'PROBLEM: file belongs to ' + tagged + ', not ' + email +
      '. Do not use it. The control sheet rows are likely misaligned.';
  }
  return 'OK';
}

function createTeacherFile_(folder, email) {
  var name = FOLDER_NAME + ' — ' + email;
  var ss = SpreadsheetApp.create(name);
  var file = DriveApp.getFileById(ss.getId());
  file.moveTo(folder);

  ss.addDeveloperMetadata(META_TEACHER, email);

  // A new spreadsheet arrives with one empty sheet. It is left exactly as it is: a Class tab
  // is created by the app when a Teacher builds their first Class (ticket 004), and guessing
  // a name here would put a Class in the strip that no Teacher asked for.
  return { id: ss.getId(), name: name };
}

function addressProblem_(email) {
  if (email.indexOf(' ') !== -1) return 'contains a space';
  if (email.indexOf('@') === -1) return 'not an email address';
  if (email.slice(-STAFF_DOMAIN.length) !== STAFF_DOMAIN) return 'not a ' + STAFF_DOMAIN + ' address';

  var local = email.slice(0, email.length - STAFF_DOMAIN.length);
  if (!local) return 'empty local part';

  // Refusing student addresses here matters more than it looks. The app's gate already
  // excludes them, so a student file would never be reachable — it would just sit in the
  // folder looking provisioned, and the mistake would surface as "PickerWhale is broken for
  // this person" rather than as a bad address.
  if (STUDENT_LOCAL_PART.test(local)) return 'looks like a student address (ends in two digits)';

  return '';
}

function getOrCreateFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_FOLDER_ID);

  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (err) {
      Logger.log('Stored folder id no longer opens; looking the folder up by name instead.');
    }
  }

  var matches = DriveApp.getFoldersByName(FOLDER_NAME);
  var folder = matches.hasNext() ? matches.next() : DriveApp.createFolder(FOLDER_NAME);
  if (matches.hasNext()) {
    throw new Error(
      'More than one Drive folder is named "' + FOLDER_NAME + '". Refusing to guess which one ' +
      'holds the Teacher files — set ' + PROP_FOLDER_ID + ' in Script Properties to the right id.'
    );
  }

  props.setProperty(PROP_FOLDER_ID, folder.getId());
  return folder;
}

function getOrCreateControl_(folder) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_CONTROL_ID);

  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (err) {
      Logger.log('Stored control sheet id no longer opens; creating a new control sheet.');
    }
  }

  var existing = folder.getFilesByName(CONTROL_NAME);
  var ss;
  if (existing.hasNext()) {
    ss = SpreadsheetApp.openById(existing.next().getId());
  } else {
    ss = SpreadsheetApp.create(CONTROL_NAME);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
  }

  var sheet = ss.getSheetByName(CONTROL_TAB);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName(CONTROL_TAB);
  }
  if (!sheet.getRange(1, COL_EMAIL).getValue()) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange(1, COL_FILE_ID, 1, HEADERS.length - 1)
      .setNote('Written by the provisioning script. Do not edit or re-sort these by hand.');
  }

  props.setProperty(PROP_CONTROL_ID, ss.getId());
  return ss;
}

function readRows_(sheet) {
  var last = sheet.getLastRow();
  if (last < 2) return [];

  var values = sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    var email = String(values[i][COL_EMAIL - 1] || '').trim().toLowerCase();
    if (!email) continue;
    rows.push({
      rowNumber: i + 2,
      email: email,
      fileId: String(values[i][COL_FILE_ID - 1] || '').trim()
    });
  }
  return rows;
}

function writeStatus_(sheet, rowNumber, status) {
  sheet.getRange(rowNumber, COL_STATUS).setValue(status);
}
