// Saves to the Google Sheet through its Apps Script link.
// Gyms have bad signal, so everything is also kept on this device: a save shows at once and is sent when it can be.
const Store = (() => {
  const PREFS = 'fitness.prefs', CACHE = 'fitness.cache';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  let prefs = read(PREFS, {}), { docs = {}, revs = {}, pending = {} } = read(CACHE, {});
  let onChange = () => {}, status = '', queue = Promise.resolve();
  const keep = () => { try { localStorage.setItem(CACHE, JSON.stringify({ docs, revs, pending })); } catch { /* stays for this visit */ } };
  const enqueue = f => { const p = queue.then(f); queue = p.catch(() => {}); return p; };

  async function call(body, p = prefs) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(p.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: p.key, ...body }), redirect: 'follow', referrerPolicy: 'no-referrer', signal: stop.signal });
      if (!r.ok) throw new Error('network');
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      return j;
    } finally { clearTimeout(t); }
  }
  // Unsent changes on this device win over what the sheet holds.
  function accept(j) {
    docs = {}; revs = {};
    for (const d of j.docs) { revs[d.path] = d.rev; if (d.doc) docs[d.path] = d.doc; }
    for (const [p, v] of Object.entries(pending)) if (v.doc) docs[p] = v.doc; else delete docs[p];
    keep();
  }
  async function send(path) {
    const v = pending[path];
    const go = () => call({ op: 'write', path, doc: v.doc, rev: revs[path] || 0 });
    let j;
    try { j = await go(); } catch (e) { if (e.message !== 'conflict') throw e; accept(await call({ op: 'load' })); j = await go(); }
    revs[path] = j.rev;
    if (pending[path] === v) delete pending[path];   // it may have changed again while this was sending
    keep();
  }
  const sync = reload => enqueue(async () => {
    if (!prefs.url) return;
    try {
      if (reload) accept(await call({ op: 'load' }));
      let p; while ((p = Object.keys(pending)[0])) await send(p);
      status = '';
    } catch (e) { status = e.message === 'bad-key' ? 'bad-key' : 'waiting'; }
    onChange();
  });
  return {
    get on() { return !!(prefs.url && prefs.key); },
    get status() { return status; },
    get unsent() { return Object.keys(pending).length; },
    listen(f) { onChange = f; }, sync,
    get: path => docs[path] && JSON.parse(JSON.stringify(docs[path])),
    all: col => Object.entries(docs).filter(([p]) => p.startsWith(col + '/')).map(([p, d]) => ({ ...JSON.parse(JSON.stringify(d)), id: p.slice(col.length + 1) })),
    set(path, doc) {
      const v = doc ? JSON.parse(JSON.stringify(doc)) : null;
      if (v) docs[path] = v; else delete docs[path];
      pending[path] = { doc: v }; keep(); sync();
    },
    async connect(url, key) {
      const p = { url, key }, j = await call({ op: 'load' }, p);
      prefs = p; try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch { /* stays for this visit */ }
      accept(j); status = '';
    },
    forget() { prefs = {}; docs = {}; revs = {}; pending = {}; try { localStorage.removeItem(PREFS); localStorage.removeItem(CACHE); } catch { /* nothing stored */ } }
  };
})();
