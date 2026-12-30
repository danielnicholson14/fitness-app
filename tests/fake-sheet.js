// Runs apps-script/Code.gs in Node against an in-memory stand-in for a Google Sheet.
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
module.exports = function () {
  const tabs = {}, props = {}, logs = [];
  const mk = () => { let g = []; const s = {
    getLastRow: () => { let n = g.length; while (n && g[n - 1].every(v => v === '' || v == null)) n--; return n; }, getMaxRows: () => Math.max(1000, g.length),
    appendRow: r => { g[s.getLastRow()] = r.slice(); }, setFrozenRows() {}, insertRowsAfter() {},
    getRange: (r, c, n, w) => ({
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => g[r - 1 + i]?.[c - 1 + j] ?? '')),
      setValues: v => { v.forEach((row, i) => { g[r - 1 + i] ??= []; if (row.length !== w) throw new Error('width'); row.forEach((x, j) => { if (typeof x === 'string' && x.length > 50000) throw new Error('cell limit'); g[r - 1 + i][c - 1 + j] = typeof x === 'string' && x[0] === "'" ? x.slice(1) : x; }); }); },
      setNumberFormat() {}, clearContent: () => { for (let i = 0; i < n; i++) if (g[r - 1 + i]) for (let j = 0; j < w; j++) g[r - 1 + i][c - 1 + j] = ''; }
    }) }; return s; };
  const ss = { getId: () => 'id', getSheetByName: n => tabs[n] || null, insertSheet: n => tabs[n] = mk() };
  const ctx = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    Utilities: { getUuid: () => crypto.randomUUID(), sleep() {}, DigestAlgorithm: { SHA_256: 1 }, computeDigest: (_, s) => crypto.createHash('sha256').update(s).digest(), base64Encode: b => b.toString('base64'), formatDate: d => d.toISOString().slice(0, 10) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Session: { getScriptTimeZone: () => 'UTC' },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) }, Logger: { log: m => logs.push(m) }, console
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), ctx);
  ctx.setup();
  return { key: props.key, post: body => ctx.doPost({ postData: { contents: body } }), call: o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ key: props.key, ...o }) } })), logs };
};
