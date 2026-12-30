/**
 * Fitness app: Google Sheet backend.
 * 1. Run setup() once. It makes the Data tab and prints your sync key.
 * 2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 * 3. Paste the /exec link and the key into the app.
 * Anyone holding both the link and the key can read and change everything here. Never put either in GitHub.
 * If the key leaks, run newKey() and reconnect your devices.
 */
// The app reads this to tell whether the sheet runs the latest script.
var VERSION = 2;
var HEAD = ['Path', 'JSON', 'Rev', 'Saved'];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), p = PropertiesService.getScriptProperties();
  p.setProperty('sheet', ss.getId());
  var s = ss.getSheetByName('Data') || ss.insertSheet('Data');
  if (s.getLastRow() === 0) { s.appendRow(HEAD); s.setFrozenRows(1); }
  if (!p.getProperty('key')) newKey(); else showKey();
}
function newKey() {
  PropertiesService.getScriptProperties().setProperty('key', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  showKey();
}
function showKey() { Logger.log('Sync key: ' + PropertiesService.getScriptProperties().getProperty('key')); }

function doGet() { return out({ ok: true, app: 'fitness-app' }); }
function doPost(e) {
  var q;
  try { q = JSON.parse(e.postData.contents); } catch (x) { return out({ error: 'bad-request' }); }
  if (!q || typeof q !== 'object') return out({ error: 'bad-request' });
  var key = PropertiesService.getScriptProperties().getProperty('key');
  if (!key || typeof q.key !== 'string' || digest(q.key) !== digest(key)) { Utilities.sleep(800); return out({ error: 'bad-key' }); }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return out({ error: 'busy' });
  try {
    if (q.op === 'load') return out({ docs: load(), v: VERSION });
    if (q.op === 'health') return out(health(q.lines));
    if (q.op === 'write') return out(write(q.path, q.doc, q.rev || 0));
    return out({ error: 'bad-request' });
  } catch (x) {
    console.error(x);
    return out({ error: 'server' });
  } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function digest(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)); }
function sheet() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('sheet')).getSheetByName('Data'); }
function rows(s) { var n = s.getLastRow(); return n < 2 ? [] : s.getRange(2, 1, n - 1, HEAD.length).getValues(); }

// A deleted item keeps its row with empty JSON, so its revision keeps counting up.
function load() {
  return rows(sheet()).filter(function (r) { return r[0]; }).map(function (r) {
    return { path: String(r[0]), doc: r[1] ? JSON.parse(r[1]) : null, rev: Number(r[2]) };
  });
}
function valid(p) { return typeof p === 'string' && /^(sessions|days|weights|nights|food|config)\/[\w-]{1,60}$/.test(p); }
function write(path, doc, rev) {
  if (!valid(path) || (doc !== null && (typeof doc !== 'object' || Array.isArray(doc)))) return { error: 'bad-request' };
  var j = doc ? JSON.stringify(doc) : '';
  if (j.length > 49000) return { error: 'too-big' };
  var s = sheet(), all = rows(s), at = -1;
  for (var i = 0; i < all.length; i++) if (String(all[i][0]) === path) { at = i; break; }
  var now = at < 0 ? 0 : Number(all[at][2]);
  if (now !== rev) return { error: 'conflict' };
  var row = at < 0 ? s.getLastRow() + 1 : at + 2;
  if (row > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 100);
  s.getRange(row, 1, 1, 2).setNumberFormat('@');
  s.getRange(row, 1, 1, HEAD.length).setValues([[path, j, now + 1, new Date().toISOString()]]);
  return { ok: true, rev: now + 1 };
}

/**
 * From the iPhone shortcut: one line per Apple Health sample, "what|start|end|value|unit", dates in ISO 8601 with time.
 * what is sleep, weight, calories, protein, carbs or fat. Runs any number of times a day without doubling anything.
 */
var FOOD = { calories: 'kcal', protein: 'p', carbs: 'c', fat: 'f' };
function number(v) { return Number(String(v).replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')); }
// Two apps can record the same night, so each moment counts once, and a named stage wins over plain "asleep".
function night(x) {
  var ms = { '': 0, deep: 0, rem: 0, core: 0 }, cuts = [], first = x[0], last = x[0];
  x.forEach(function (s) { cuts.push(s[0], s[1]); if (s[0] < first[0]) first = s; if (s[1] > last[1]) last = s; });
  cuts.sort(function (p, q) { return p - q; });
  for (var i = 1; i < cuts.length; i++) {
    var at = x.filter(function (s) { return s[0] <= cuts[i - 1] && s[1] >= cuts[i] && cuts[i] > cuts[i - 1]; });
    if (at.length) ms[(at.filter(function (s) { return s[2]; })[0] || at[0])[2]] += cuts[i] - cuts[i - 1];
  }
  var min = function (v) { return Math.round(v / 6e4); }, m = min(ms[''] + ms.deep + ms.rem + ms.core), deep = min(ms.deep), rem = min(ms.rem);
  return { m: m, deep: deep, rem: rem, core: ms.core ? Math.max(0, m - deep - rem - min(ms[''])) : 0, from: first[3], to: last[4] };
}
function health(lines) {
  if (Array.isArray(lines)) lines = lines.join('\n');
  if (typeof lines !== 'string' || !lines.trim()) return { error: 'nothing-sent' };
  var nights = {}, weights = {}, food = {}, starts = {}, skipped = [], saved = {};
  lines.split(/\r?\n/).forEach(function (l) {
    if (!l.trim()) return;
    var f = l.split('|').map(function (x) { return x.trim(); }), what = f[0].toLowerCase();
    var w = String(f[1]).match(/^(\d{4}-\d\d-\d\d)T(\d\d):.*?(Z|[+-]\d\d:?\d\d)$/), a = Date.parse(f[1]), n = number(f[3]), unit = String(f[4] || '').toLowerCase();
    if (!w || isNaN(a)) return skipped.push('date not ISO 8601 with time: ' + l.slice(0, 80));
    if (what === 'sleep') {
      var b = Date.parse(f[2]), h = Number(w[2]);
      if (!(b >= a) || !f[3]) return skipped.push('sleep needs start, end and value: ' + l.slice(0, 80));
      // A night runs 6 PM to noon and is filed under its evening. Afternoon naps are left out.
      if (!/asleep|core|deep|rem/i.test(f[3]) || h >= 12 && h < 18) return;
      var d = new Date(w[1] + 'T12:00:00Z');
      if (h < 12) d.setUTCDate(d.getUTCDate() - 1);
      d = d.toISOString().slice(0, 10);
      return void (nights[d] = nights[d] || []).push([a, b, (f[3].match(/deep|rem|core/i) || [''])[0].toLowerCase(), f[1].slice(11, 16), f[2].slice(11, 16)]);
    }
    if (what === 'weight') {
      if (!(n > 0) || !/kg|lb|pound|kilo/.test(unit)) return skipped.push('weight needs a value and unit: ' + l.slice(0, 80));
      if (!weights[w[1]] || a >= weights[w[1]].at) weights[w[1]] = { at: a, lb: Math.round(n * (/kg|kilo/.test(unit) ? 2.20462 : 1) * 10) / 10 };
      return;
    }
    if (FOOD[what]) {
      if (!(n >= 0)) return skipped.push('no number: ' + l.slice(0, 80));
      var k = FOOD[what], day = food[w[1]] = food[w[1]] || {};
      day[k] = (day[k] || 0) + n * (k === 'kcal' ? (/kj|kilojoule/.test(unit) ? 1 / 4.184 : 1) : (/^mg|milligram/.test(unit) ? 0.001 : 1));
      starts[w[1]] = Date.parse(w[1] + 'T00:00:00' + w[3]);
      return;
    }
    skipped.push('unknown first word: ' + l.slice(0, 80));
  });
  var have = {};
  load().forEach(function (d) { have[d.path] = d; });
  // Anything typed in the app wins over what the phone sends.
  function keep(path, doc) {
    var old = have[path], was = old && old.doc;
    if (was && was.src !== 'health') return;
    if (was && Object.keys(doc).every(function (k) { return was[k] === doc[k]; })) return;
    var next = was || {};
    Object.keys(doc).forEach(function (k) { next[k] = doc[k]; });
    next.src = 'health';
    if (write(path, next, old ? old.rev : 0).ok) saved[path] = doc;
  }
  Object.keys(nights).forEach(function (n) {
    var old = (have['nights/' + n] || {}).doc, doc = night(nights[n]);
    // The oldest night sent can be cut short, so a total never shrinks. An equal one can still add its stages.
    if (doc.m && doc.m <= 1080 && !(old && old.m > doc.m)) keep('nights/' + n, doc);
  });
  Object.keys(weights).forEach(function (d) { keep('weights/' + d, { lb: weights[d].lb }); });
  Object.keys(food).forEach(function (d) {
    var o = {}, was = (have['food/' + d] || {}).doc || {}, whole = starts[d] >= Date.now() - 48 * 36e5;
    Object.keys(food[d]).forEach(function (k) { var v = Math.round(food[d][k]); o[k] = whole ? v : Math.max(v, was[k] || 0); });
    keep('food/' + d, o);
  });
  return { ok: true, saved: saved, skipped: skipped.slice(0, 5) };
}
