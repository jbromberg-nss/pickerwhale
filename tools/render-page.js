/*
 * Render Index.html the way doGet would, without deploying.
 *
 *   node tools/render-page.js [app|refused|pending|error] [out.html]
 *
 * A minimal stand-in for HtmlService templating — it understands `<? ?>`,
 * `<?= ?>` and `<?!= ?>` and nothing else, which is all this project uses. Point
 * a browser at the output to see the real page, or drive it headlessly:
 *
 *   "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe" --headless \
 *     --disable-gpu --window-size=1400,900 --virtual-time-budget=12000 \
 *     --screenshot="C:\path\shot.png" "file:///C:/path/out.html"
 *
 * Appending a <script> that clicks things before the screenshot is how the
 * result screen, board mode and an empty Class get looked at. This is worth
 * keeping: it is what caught the whale pointer being clipped off the top of the
 * screen in board mode, which no amount of reading the CSS had revealed.
 *
 * It is a preview, not a test — the real iframe is cross-origin, differently
 * sized and subject to the district filter, so a clean render here says the page
 * is built correctly, not that it behaves on a board.
 */
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'apps-script') + path.sep;

eval(fs.readFileSync(path.join(__dirname, 'preview-groups.js'), 'utf8'));

/* The four things doGet can return. Named the same as Code.js's `state`, so a card
   looked at here is the card a visitor in that state actually gets. */
const EMAIL = 'admin@example.org';
const CARDS = {
  refused: {
    headline: 'This app is for district staff.',
    reason: 'not a district staff account'
  },
  pending: {
    headline: 'Setting up PickerWhale for you.',
    reason: EMAIL + ' is on the list. Your spreadsheet is created within about five ' +
      'minutes — reload this page then, and it will be waiting.'
  },
  error: {
    headline: 'PickerWhale cannot open your Classes.',
    reason: 'The spreadsheet on file for you belongs to somebody else, so PickerWhale has ' +
      'stopped rather than show you their Classes. Tell your administrator: the control sheet rows ' +
      'are misaligned.'
  }
};

/* Chosen server-side since the cards have no script of their own. Fixed here so a
   screenshot diff is not dominated by the slogan changing. */
const SLOGAN = 'Epitomizing Ersatz Excellence';

const state = process.argv[2] || 'app';
if (state !== 'app' && !CARDS[state]) {
  console.error('Unknown state "' + state + '". Use app, refused, pending or error.');
  process.exit(1);
}

let entryCount = 0;
PREVIEW_GROUPS.forEach(g => entryCount += g.entries.length);

const vars = {
  state,
  slogan: SLOGAN,
  headline: state === 'app' ? '' : CARDS[state].headline,
  reason: state === 'app' ? '' : CARDS[state].reason,
  boot: JSON.stringify({
    email: EMAIL, groups: PREVIEW_GROUPS, entryCount,
    readMs: 180, cached: true, serverMs: 420
  }).replace(/</g, '\\u003c')
};

function include_(name){ return fs.readFileSync(dir + name + '.html', 'utf8'); }

let src = fs.readFileSync(dir + 'Index.html', 'utf8');

/* Translate the scriptlets into a JS template the way Apps Script does. */
let code = 'let __o = "";\n';
let i = 0;
const re = /<\?(!?=)?([\s\S]*?)\?>/g;
let m;
while ((m = re.exec(src)) !== null) {
  code += '__o += ' + JSON.stringify(src.slice(i, m.index)) + ';\n';
  let body = m[2];
  /* Apps Script tolerates a trailing semicolon in an output scriptlet; a bare
     `new Function` does not. */
  if (m[1]) body = body.replace(/\s*;\s*$/, '');
  if (m[1] === '=') code += '__o += String(' + body + ').replace(/&/g,"&amp;").replace(/</g,"&lt;");\n';
  else if (m[1] === '!=') code += '__o += (' + body + ');\n';
  else code += body + '\n';
  i = m.index + m[0].length;
}
code += '__o += ' + JSON.stringify(src.slice(i)) + ';\nreturn __o;';

const render = new Function('state', 'slogan', 'headline', 'reason', 'boot', 'include_', code);
const out = render(vars.state, vars.slogan, vars.headline, vars.reason, vars.boot, include_);

const dest = process.argv[3] || path.join(__dirname, '..', 'preview.html');
fs.writeFileSync(dest, out);
console.log('rendered', out.length, 'bytes ->', dest,
            '; leftover scriptlets:', (out.match(/<\?/g) || []).length);
