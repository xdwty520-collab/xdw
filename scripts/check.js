// CCD LAB static checks (no dependencies)
const fs = require('node:fs');

const required = [
  'index.html', 'README.md', 'LICENSE',
  'assets/style.css', 'assets/app.js',
  'assets/config.js', 'assets/analytics.js',
  'assets/sample-street.jpg', 'assets/screenshot.jpg',
];

let failed = 0;
function ok(msg) { console.log('  ✓ ' + msg); }
function bad(msg) { console.error('  ✗ ' + msg); failed++; }

console.log('Required files');
for (const f of required) {
  if (fs.existsSync(f)) ok(f); else bad('missing ' + f);
}

console.log('HTML structure');
const html = fs.readFileSync('index.html', 'utf8');
const markers = [
  ['beforeCanvas', 'id="beforeCanvas"'],
  ['afterCanvas', 'id="afterCanvas"'],
  ['presets', 'id="presets"'],
  ['downloadBtn', 'id="downloadBtn"'],
  ['analytics script', 'assets/analytics.js'],
  ['config script', 'assets/config.js'],
];
for (const [name, m] of markers) {
  if (html.includes(m)) ok(name); else bad(name + ' marker not found');
}

console.log('App logic');
const app = fs.readFileSync('assets/app.js', 'utf8');
for (const m of ['PRESETS', 'download', 'sample-street.jpg', 'requestRender', 'pointerdown']) {
  if (app.includes(m)) ok('contains ' + m); else bad('missing ' + m);
}
if (/MAX_SIDE\s*=/.test(app)) ok('MAX_SIDE'); else bad('MAX_SIDE missing');

console.log('Analytics safety');
const cfg = fs.readFileSync('assets/config.js', 'utf8');
if (/goatcounter:\s*""/.test(cfg)) ok('GoatCounter disabled by default'); else bad('expected empty goatcounter by default');
const ana = fs.readFileSync('assets/analytics.js', 'utf8');
if (ana.includes("if (!cfg.goatcounter) return;")) ok('no-op when unconfigured'); else bad('missing early return');

if (failed) {
  console.error('\n' + failed + ' check(s) failed');
  process.exit(1);
}
console.log('\nAll checks passed');
