// Offline check of console-helper.js against a fake terminal. Run: node scripts/selfcheck.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const COLS = 40;
let rows = [];          // { text, isWrapped }
let maxRows = Infinity; // scrollback limit
let reply = () => ({ out: ['ok'], exit: 0 });
let lastFrame = '';

const put = (text) => {
  for (let i = 0; i === 0 || i < text.length; i += COLS) rows.push({ text: text.slice(i, i + COLS), isWrapped: i > 0 });
  if (rows.length > maxRows) rows = rows.slice(-maxRows);
};

globalThis.window = globalThis;
globalThis.term = {
  buffer: { active: {
    get length() { return rows.length; },
    getLine: (i) => rows[i] && { isWrapped: rows[i].isWrapped, translateToString: () => rows[i].text },
  } },
};
globalThis.socket = {
  readyState: 1,
  send(frame) { // fake shell: echo the typed line, then print what a shell would
    lastFrame = frame;
    const typed = frame.replace(/^0:\d+:/, '').replace(/\r$/, '');
    const m = typed.match(/^echo (__VT\w+)S; (.*) ; echo \1E\$\?$/);
    if (!m) return; // raw keys, not a run() line
    const [, id, cmd] = m;
    const r = reply(cmd);
    put('root@rescue:~# ' + typed);
    put(id + 'S');
    r.out.forEach(put);
    if (r.exit !== null) { put(id + 'E' + r.exit); put('root@rescue:~# '); }
  },
};
vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'console-helper.js'), 'utf8'));

(async () => {
  // normal command: output and exit code come back, echoed command line does not
  reply = () => ({ out: ['line one', 'x'.repeat(95)], exit: 3 });
  let r = await __vt.run('some command');
  assert.deepStrictEqual(r.lines, ['line one', 'x'.repeat(95)]);
  assert.strictEqual(r.exit, 3);
  assert.strictEqual(r.truncated, false);

  // frame length counts UTF-8 bytes, not characters
  __vt.send('é');
  assert.strictEqual(lastFrame, '0:2:é');

  // scrollback full: start marker scrolled away, result is flagged
  maxRows = 5;
  reply = () => ({ out: Array.from({ length: 20 }, (_, i) => 'row ' + i), exit: 0 });
  r = await __vt.run('long output');
  assert.strictEqual(r.truncated, true);
  assert.strictEqual(r.lines.at(-1), 'row 19');
  maxRows = Infinity;

  // command that never finishes
  reply = () => ({ out: ['still running'], exit: null });
  r = await __vt.run('hangs', 600);
  assert.strictEqual(r.timedOut, true);
  assert.deepStrictEqual(r.lines, ['still running']);

  // closed socket is reported, not silently ignored
  socket.readyState = 3;
  assert.throws(() => __vt.send('x'), /closed/);

  console.log('selfcheck passed');
})().catch((e) => { console.error(e); process.exit(1); });
