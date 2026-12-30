// Inject into the xterm.js console page once per page load.
// Gives text I/O on the serial terminal through the page's own `term` and `socket` globals.
// Results are arrays of short strings because browser tools truncate long strings.
window.__vt = {
  // Send raw input as if typed.
  send(data) {
    if (typeof socket === 'undefined') return term.input(data, true); // non-Proxmox xterm.js pages (untested)
    if (socket.readyState !== 1) throw new Error('console socket is closed: reload the tab');
    // Proxmox VE framing: "0:<UTF-8 byte length>:<data>"
    socket.send('0:' + unescape(encodeURIComponent(data)).length + ':' + data);
  },

  // Whole buffer as logical lines (wrapped rows joined, trailing blanks dropped).
  lines() {
    const b = term.buffer.active, out = [];
    for (let i = 0; i < b.length; i++) {
      const l = b.getLine(i);
      if (!l) continue;
      const s = l.translateToString(true);
      if (l.isWrapped && out.length) out[out.length - 1] += s; else out.push(s);
    }
    while (out.length && !out[out.length - 1]) out.pop();
    return out;
  },

  // Last n lines, for a quick look without sending anything.
  screen(n = 40) { return this.lines().slice(-n); },

  // Run one shell command line and return { exit, lines }.
  // Output is found between two printed markers, not by buffer position, because
  // row indexes shift once the scrollback is full.
  // Limit: output longer than the scrollback loses its start; then `truncated` is true.
  async run(cmd, timeoutMs = 20000) {
    const id = '__VT' + Date.now().toString(36);
    const end = new RegExp('^' + id + 'E(\\d+)$');
    this.send('echo ' + id + 'S; ' + cmd + ' ; echo ' + id + 'E$?\r');
    const t0 = Date.now();
    for (;;) {
      await new Promise(r => setTimeout(r, 250));
      const all = this.lines();
      const s = all.lastIndexOf(id + 'S');
      const e = all.findIndex(l => end.test(l));
      if (e >= 0) return { exit: Number(all[e].match(end)[1]), truncated: s < 0, lines: all.slice(s + 1, e) };
      if (Date.now() - t0 > timeoutMs) return { exit: null, timedOut: true, lines: s < 0 ? [] : all.slice(s + 1) };
    }
  },
};
'__vt ready';
