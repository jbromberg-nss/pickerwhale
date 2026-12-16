/*
 * Turn the supplied whale artwork into the pointer image the page embeds.
 *
 *   node tools/build-whale-icon.js
 *
 * Why this exists rather than a one-off: the source the admin supplied is a **JPEG**, so the
 * checkerboard behind the whale is not transparency — it is real grey-and-white pixels baked
 * into the file. Dropping it into the page as-is would put the whale on a chequered tile.
 * So the background is keyed out by colour (the checker is neutral and bright; the whale is
 * saturated cyan and dark navy, so a neutral-and-bright test separates them cleanly), the
 * result is cropped to the whale and scaled down to pointer size, and written out as a PNG
 * with a real alpha channel.
 *
 * It is then inlined into apps-script/Whale.html as a data: URI, because Apps Script has
 * nowhere to serve a binary file from — a web app is HTML and script, and that is all.
 * Keeping the icon small is therefore not tidiness: every byte lands in the page that ticket
 * 005 is trying to measure the load time of.
 *
 * Needs Chrome for the pixel work (no image libraries in this environment), which is also
 * what tools/render-page.js uses.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const CHROME = '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe';
const repo = path.join(__dirname, '..');
const SRC = path.join(repo, 'assets', 'whale-selector.jpg');
const OUT_PNG = path.join(repo, 'assets', 'whale-pointer.png');
const OUT_HTML = path.join(repo, 'apps-script', 'Whale.html');

/* Wide enough to stay sharp on a high-DPI board: the pointer renders around 80 CSS px at
   its largest, so this is comfortably past 2x without paying for a full-size photo. */
const TARGET_W = 180;

/* The scratch page has to sit on the Windows filesystem: Chrome here is the Windows
   binary and cannot open a WSL /tmp path. */
const work = fs.mkdtempSync(path.join(repo, '.iconbuild-'));
const page = path.join(work, 'key.html');
const win = p => 'file:///' + p.replace('/mnt/c/', 'C:/');

fs.writeFileSync(page, `<!doctype html><body><div id="out"></div><script>
var img = new Image();
img.onload = function(){
  var c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  var x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  var d = x.getImageData(0, 0, c.width, c.height), p = d.data;

  /* Key: the checker (and the soft white smudge in the corner) is neutral and bright;
     the whale is saturated or dark. Pixels between the two get partial alpha so the
     outline does not come away with a hard jagged edge. */
  for (var i = 0; i < p.length; i += 4) {
    var r = p[i], g = p[i+1], b = p[i+2];
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx - mn <= 30) {
      if (mn >= 150) p[i+3] = 0;
      else if (mn >= 110) p[i+3] = Math.round(255 * (150 - mn) / 40);
    }
  }
  x.putImageData(d, 0, 0);

  /* Crop to what is left, so the pointer's own box is the whale and nothing else —
     the page positions the snout by percentage and any margin would shift it. */
  var minX = c.width, minY = c.height, maxX = -1, maxY = -1;
  for (var y = 0; y < c.height; y++) for (var xx = 0; xx < c.width; xx++) {
    if (p[(y * c.width + xx) * 4 + 3] > 8) {
      if (xx < minX) minX = xx; if (xx > maxX) maxX = xx;
      if (y < minY) minY = y;  if (y > maxY) maxY = y;
    }
  }
  var w = maxX - minX + 1, h = maxY - minY + 1;

  var o = document.createElement('canvas');
  o.width = ${TARGET_W};
  o.height = Math.round(${TARGET_W} * h / w);
  var ox = o.getContext('2d');
  ox.imageSmoothingQuality = 'high';
  ox.drawImage(c, minX, minY, w, h, 0, 0, o.width, o.height);

  /* Both formats, so the smaller one wins on measurement rather than on assumption.
     The artwork is a gradient mascot, which is close to the worst case for PNG. */
  document.getElementById('out').textContent = JSON.stringify({
    w: o.width, h: o.height, srcW: w, srcH: h,
    png: o.toDataURL('image/png'),
    webp: o.toDataURL('image/webp', 0.92)
  });
};
img.src = ${JSON.stringify(win(SRC))};
</script>`);

const dom = execFileSync(CHROME, [
  '--headless', '--disable-gpu', '--allow-file-access-from-files',
  '--virtual-time-budget=8000', '--dump-dom',
  win(page)
], { maxBuffer: 1 << 28, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

const m = dom.match(/<div id="out">(\{.*?\})<\/div>/s);
if (!m) throw new Error('Chrome returned no image — check the source path and the flags.');

const r = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
const { w, h, srcW, srcH } = r;

/* WebP carries alpha and is a fraction of the PNG on artwork like this; every browser
   that can open an Apps Script web app can decode it. PNG stays the fallback in case a
   future export ever comes out smaller. */
const uri = r.webp.length < r.png.length ? r.webp : r.png;
const kind = uri === r.webp ? 'webp' : 'png';
const bytes = Buffer.from(uri.split(',')[1], 'base64');
fs.mkdirSync(path.dirname(OUT_PNG), { recursive: true });
fs.writeFileSync(OUT_PNG.replace(/\.png$/, '.' + kind), bytes);
if (kind !== 'png') fs.rmSync(OUT_PNG, { force: true });
const png = bytes;

fs.writeFileSync(OUT_HTML,
`<!--
  The whale, inlined.

  Generated by tools/build-whale-icon.js from assets/whale-selector.jpg — do not hand-edit,
  regenerate. It lives in its own file so Index.html stays readable, and as a data: URI
  because an Apps Script web app has nowhere to serve a binary from.

  ${w}x${h} ${kind}, ${(png.length / 1024).toFixed(1)} KB, cropped from ${srcW}x${srcH} of the
  original and keyed off the JPEG's baked-in checkerboard.

  It is a custom property rather than an <img> so that the two places that draw a
  whale — the needle over the wheel and the wordmark in the rail — share one copy
  of the bytes. Inlining it twice would put the same ${(uri.length / 1024).toFixed(0)} KB
  in the page twice, on a page whose load time is the thing being measured.
-->
<style>
  :root{ --whale: url("${uri}"); }
  .whale{
    background-image: var(--whale);
    background-size: contain;
    background-repeat: no-repeat;
    background-position: center;
  }
</style>
`);

fs.rmSync(work, { recursive: true, force: true });
console.log(`whale ${w}x${h}, ${(png.length / 1024).toFixed(1)} KB ${kind}, ` +
            `${(uri.length / 1024).toFixed(1)} KB as a data URI -> ${path.relative(repo, OUT_HTML)}`);
