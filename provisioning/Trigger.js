/**
 * PickerWhale — self-service provisioning, the half that owns Drive.
 *
 * The web app cannot create a Teacher's file. It can create a spreadsheet — SpreadsheetApp
 * needs only the Sensitive `spreadsheets` scope for that — but the new file lands in the root
 * of My Drive, and moving it into the PickerWhale folder needs DriveApp. One DriveApp call in
 * the web app's project silently upgrades it to the Restricted `drive` scopes with no warning,
 * which is the rule the whole two-project split exists to make mechanical.
 *
 * So the work is split along exactly that scope boundary. A Teacher the gate admits with no
 * file yet has their address appended to column A of the control sheet by the web app, which
 * is a write the `spreadsheets` scope already covers. This project, which is allowed Drive,
 * runs on a timer and turns queued rows into files in the right folder.
 *
 * The result is self-service provisioning nobody has to remember: the Teacher opens the URL,
 * sees a card saying they are being set up, and reloads a few minutes later into a working app.
 * The admin can also just run provisionTeacherFiles by hand and skip the wait.
 */

var TRIGGER_FN = 'provisionTeacherFiles';
var TRIGGER_MINUTES = 5;

/**
 * Run this once, from the editor, after the first manual provisionTeacherFiles has worked.
 * Idempotent: it removes any trigger it previously installed before installing one, so
 * running it twice does not end up running provisioning twice as often.
 *
 * Five minutes rather than one. A Teacher meeting this path is opening PickerWhale for the
 * first time, not mid-lesson, and the card tells them what is happening — so the wait costs
 * nothing, while a once-a-minute trigger spends about twenty-five minutes of the account's
 * daily script runtime doing nothing on almost every run.
 */
function installProvisioningTrigger() {
  removeProvisioningTrigger();
  ScriptApp.newTrigger(TRIGGER_FN).timeBased().everyMinutes(TRIGGER_MINUTES).create();
  Logger.log(
    'Installed: ' + TRIGGER_FN + ' now runs every ' + TRIGGER_MINUTES + ' minutes. ' +
    'Queued addresses become Teacher files without anyone clicking anything.'
  );
}

/** The undo. Provisioning still works by hand; it just stops happening on its own. */
function removeProvisioningTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  var removed = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === TRIGGER_FN) {
      ScriptApp.deleteTrigger(triggers[i]);
      removed++;
    }
  }
  Logger.log(removed ? 'Removed ' + removed + ' trigger(s).' : 'No trigger was installed.');
}

/**
 * What is installed right now. Worth having because a time-driven trigger is invisible from
 * the code — nothing in this file proves one exists, and the failure mode of a missing trigger
 * is that self-service quietly stops working while everything still looks correct.
 */
function showProvisioningTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  if (!triggers.length) {
    Logger.log('No triggers. Run installProvisioningTrigger to turn self-service on.');
    return;
  }
  for (var i = 0; i < triggers.length; i++) {
    Logger.log(triggers[i].getHandlerFunction() + '  ' + triggers[i].getEventType());
  }
}
