// Saves to the Google Sheet through its Apps Script link.
// Gyms have bad signal, so everything is also kept on this device: a save shows at once and is sent when it can be.
const Store = (() => {
  const PREFS = 'fitness.prefs', CACHE = 'fitness.cache';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  let prefs = read(PREFS, {}), { docs = {}, revs = {}, pending = {}, ver = 0 } = read(CACHE, {});
  let onChange = () => {}, status = '', queue = Promise.resolve();
  const keep = () => { try { localStorage.setItem(CACHE, JSON.stringify({ docs, revs, pending, ver })); } catch { /* stays for this visit */ } };
  const enqueue = f => { const p = queue.then(f); queue = p.catch(() => {}); return p; };

  async function call(body, p = prefs) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(p.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: p.key, ...body }), redirect: 'follow', referrerPolicy: 'no-referrer', signal: stop.signal });
      const text = await r.text(), at = `${r.status} from ${new URL(r.url || p.url).hostname}`;
      if (!r.ok) throw Object.assign(new Error('network'), { info: at });
      let j; try { j = JSON.parse(text); } catch { throw Object.assign(new Error('page'), { info: `${at}, ${text.length} characters${/<title>([^<]{1,60})/i.test(text) ? `, “${RegExp.$1.trim()}”` : ', not data'}` }); }
      if (j.error) throw new Error(j.error);
      return j;
    } finally { clearTimeout(t); }
  }
  // Links and keys pick up spaces, line breaks and hidden characters when they are sent between devices.
  const tidy = s => s.replace(/[\s\u200b-\u200f\u2028-\u202e\u2060\ufeff\u00ad"'“”‘’<>]/g, '').replace(/—/g, '--');
  // setup() prints "Sync key: " and 64 letters and numbers. People often copy the whole line.
  const cleanKey = s => { s = tidy(s); return s.match(/(?:^|:)([0-9a-f]{64})(?![0-9a-z])/i)?.[1].toLowerCase() || s; };
  function link(s) {
    s = tidy(s);
    const all = [...new Set([...s.matchAll(/https:\/\/script\.google\.com\/(?:a\/)?macros\/(?:u\/\d+\/)?((?:[\w.-]+\/)?s\/[\w-]+\/exec)/gi)].map(m => m[0].replace(/\/macros\/u\/\d+\//i, '/macros/')))];
    if (all.length === 1) return { url: all[0] };
    if (all.length) return { error: 'There are two different links in that box. Clear it and paste one.' };
    if (/\/dev\b/.test(s)) return { error: 'That link ends in /dev, which is the test link. Copy the one ending in /exec.' };
    if (/script\.google\.com\/macros\//i.test(s)) return { error: 'Part of that link is missing. Copy all of it, from https:// to /exec.' };
    return { error: 'The link should start with https://script.google.com and end in /exec.' };
  }
  const mark = url => { const id = (url || '').match(/\/s\/([\w-]+)\/exec/)?.[1] || ''; return `${id.length} characters, ending ${id.slice(-6)}`; };
  // Works out why a first connection failed. The probe can't read Google's answer, only tell that one came.
  async function why(e, url) {
    if (['bad-key', 'busy', 'server', 'bad-request', 'page'].includes(e.message)) return e.message;
    if (e.message === 'network') return 'link';
    if (e.name === 'AbortError') return 'slow';
    if (!navigator.onLine) return 'offline';
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
    // Opening the link plainly returns a short "ok" that this page can read.
    try { if ((await (await fetch(url, { cache: 'no-store', referrerPolicy: 'no-referrer', credentials: 'omit', signal: stop.signal })).json()).ok) return 'post'; } catch { /* try Google itself */ }
    try { await fetch('https://script.google.com/macros/s/none/exec', { mode: 'no-cors', cache: 'no-store', referrerPolicy: 'no-referrer', credentials: 'omit', signal: stop.signal }); return 'link'; } catch { return 'blocked'; } finally { clearTimeout(t); }
  }
  // Unsent changes on this device win over what the sheet holds.
  function accept(j) {
    docs = {}; revs = {}; ver = j.v || 1;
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
    get ver() { return ver; },   // 0 until the sheet has answered once
    get url() { return prefs.url || ''; },
    listen(f) { onChange = f; }, sync, link, cleanKey, mark, get key() { return prefs.key || ''; },
    get: path => docs[path] && JSON.parse(JSON.stringify(docs[path])),
    all: col => Object.entries(docs).filter(([p]) => p.startsWith(col + '/')).map(([p, d]) => ({ ...JSON.parse(JSON.stringify(d)), id: p.slice(col.length + 1) })),
    set(path, doc) {
      const v = doc ? JSON.parse(JSON.stringify(doc)) : null;
      if (v) docs[path] = v; else delete docs[path];
      pending[path] = { doc: v }; keep(); sync();
    },
    async connect(url, key) {
      const p = { url, key }; let j;
      
      try { j = await call({ op: 'load' }, p).catch(e => { if (e.name !== 'TypeError') throw e; return call({ op: 'load' }, p); }); } catch (e) { throw Object.assign(new Error(await why(e, url)), { info: e.info || `${e.name}: ${e.message}` }); }
      prefs = p; try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch { /* stays for this visit */ }
      accept(j); status = '';
    },
    forget() { prefs = {}; docs = {}; revs = {}; pending = {}; ver = 0; try { localStorage.removeItem(PREFS); localStorage.removeItem(CACHE); } catch { /* nothing stored */ } }
  };
})();
