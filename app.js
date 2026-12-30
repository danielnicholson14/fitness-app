const $ = q => document.querySelector(q), h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// ---- dates: local, and a day runs until 4 AM so a tick at 12:20 AM counts for the evening before ----
const p2 = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, at = s => new Date(s + 'T12:00');
const add = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => { const d = new Date(); d.setHours(d.getHours() - 4); return iso(d); }, monday = s => add(s, -((at(s).getDay() + 6) % 7));
const wd = (s, f) => at(s).toLocaleDateString('en-CA', { weekday: f }).replace('.', ''), short = s => at(s).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }).replace('.', '');
const day = s => { const n = Math.round((at(s) - at(today())) / 864e5); return n == 0 ? 'Today' : n == 1 ? 'Tomorrow' : n > 1 && n < 7 ? wd(s, 'long') : `${wd(s, 'short')} ${short(s)}`; };
const clock = t => { const [a, b] = t.split(':').map(Number); return `${a % 12 || 12}:${p2(b)} ${a < 12 ? 'AM' : 'PM'}`; }, hm = m => `${Math.floor(m / 60)}h ${p2(m % 60)}m`;
// ---- state: the workout in progress and the open screen live on this device only ----
let S = { v: 'today', plan: 'full', run: null }, tm;
try { S = { ...S, ...JSON.parse(localStorage.getItem('fitness.ui')) }; } catch { /* first visit */ }
if (S.run && !PLANS[S.run.plan]) S.run = null;
const keepUI = () => { try { localStorage.setItem('fitness.ui', JSON.stringify(S)); } catch { /* stays for this visit */ } };
const cfg = () => ({ goal: 2, bed: '00:00', place: 'gym', eat: 'Home cooking, protein at every meal', ...Store.get('config/main') });
const sessions = () => Store.all('sessions'), order = (a, b) => (a.d + (a.t || '') < b.d + (b.t || '') ? -1 : 1);
const doneIn = w => sessions().filter(x => x.done && monday(x.d) == w).length;
const week = () => {
  const w = monday(today()), x = sessions().filter(x => x.done && monday(x.d) == w);
  return levels(cfg().goal, x.filter(x => !x.kind).length, x.filter(x => LEGS.includes(x.kind)).length, Array.from({ length: 7 }, (_, i) => Store.get('days/' + add(w, i)) || {}));
};
const upcoming = () => sessions().filter(x => !x.done).sort(order), next = () => upcoming().find(x => x.d >= today());
const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const lastWeight = k => history(k).at(-1)?.w || MOVES[k][4];
// Every finished time an exercise was done, oldest first.
const history = k => sessions().filter(x => x.done && x.log?.[k]?.n).sort(order).map(x => ({ d: x.d, ...x.log[k] }));
const did = (k, l) => `${l.w ? `${l.w} lb × ${MOVES[k][3]}` : `${MOVES[k][3]} reps`}, ${l.n} set${l.n > 1 ? 's' : ''}`;
const nm = k => MOVES[k][cfg().place == 'gym' ? 0 : 1];
// Saves one or more items together, with an Undo that puts each one back.
function change(list, msg, more) {
  const was = list.map(([p]) => [p, Store.get(p) || null]), ui = JSON.parse(JSON.stringify(S));
  list.forEach(([p, d]) => Store.set(p, d)); more?.(); keepUI();
  if (msg) toast(msg, () => { was.forEach(([p, d]) => Store.set(p, d)); S = ui; keepUI(); render(1); });
}
const moved = () => ['days/' + today(), { ...Store.get('days/' + today()), move: true }];
const strip = ({ id, ...o }) => o;
// ---- pieces ----
function barbell(n, g) {
  const R = [52, 46, 40, 34, 28, 24, 20]; let o = '';
  for (let i = 0; i < Math.min(Math.max(g, n), 7); i++) { const r = R[i], on = i < n; for (const s of [-1, 1]) { const x = 180 + s * (88 + i * 17) - 7; o += `<rect x="${x}" y="${60 - r}" width="14" height="${r * 2}" rx="4" fill="${on ? '#e23a2e' : 'none'}" stroke="${on ? '#e23a2e' : '#9fb6d1'}" stroke-width="2" ${on ? '' : 'stroke-dasharray="4 4"'}/>` + (on ? `<rect x="${x + 2}" y="${64 - r}" width="3" height="${r * 2 - 8}" rx="1.5" fill="#ff8d83"/>` : ''); } }
  return `<svg class="bb" viewBox="0 0 360 120" role="img" aria-label="${n} of ${g} sessions done this week"><rect x="4" y="56" width="352" height="8" rx="4" fill="#c9d3de"/><rect x="4" y="56" width="352" height="3" rx="1.5" fill="#fff"/><rect x="98" y="59" width="164" height="5" fill="#8798ab"/><rect x="70" y="50" width="8" height="20" rx="2" fill="#dfe6ee"/><rect x="282" y="50" width="8" height="20" rx="2" fill="#dfe6ee"/>${o}</svg>`;
}
const seg = (k, v, o) => `<div class="seg" role="group">${o.map(([a, l]) => `<button data-set="${k}" data-v="${a}" aria-pressed="${v == a}">${l}</button>`).join('')}</div>`;
const placeSeg = () => seg('place', cfg().place, [['gym', 'Gym'], ['home', 'Home']]);
const chk = (k, a, b) => `<button class="check" data-h="${k}" aria-pressed="${!!Store.get('days/' + today())?.[k]}"><i><svg viewBox="0 0 20 20"><path d="M4 11l4 4 8-10"/></svg></i><span><b>${a}</b><br><span class="s">${b}</span></span></button>`;
const bars = (a, lab, val, mx) => `<div class="bars">${a.map((v, i) => `<div${i == a.length - 1 ? ' class="now"' : ''}>${v == null ? '<span>–</span>' : val(v)}<i style="height:${(v || 0) / mx * 98}px"></i><span>${lab(i)}</span></div>`).join('')}</div>`;
const syncLine = () => Store.status == 'bad-key' ? 'The sheet refused the key. Reconnect on the Plan screen.' : Store.unsent ? 'Saved on this phone. It will reach your sheet when there’s signal.' : Store.status ? 'Can’t reach your sheet right now. Showing what’s on this phone.' : '';
const sleepForm = () => `<details><summary>Type a night in</summary><form id="sf" class="form"><label>Hours<input id="sh" inputmode="numeric" placeholder="6"></label><label>Minutes<input id="sm" inputmode="numeric" placeholder="30"></label><button class="btn i" style="grid-column:1/-1">Save last night</button></form></details>`;
function spark(v) {
  const a = Math.min(...v), b = Math.max(...v), n = v.length - 1, x = i => 6 + 88 * i / n, y = i => b == a ? 18 : 30 - 24 * (v[i] - a) / (b - a);
  return `<svg viewBox="0 0 100 36" width="100" height="36" aria-hidden="true" style="flex:none">${n > 0 ? `<path d="${v.map((_, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(i)).join('')}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>` : ''}<circle cx="${n > 0 ? x(n) : 94}" cy="${n > 0 ? y(n) : 18}" r="5" fill="var(--red)"/></svg>`;
}
function lifts() {
  return Object.keys(MOVES).filter(k => MOVES[k][2]).map(k => {
    const H = history(k).slice(-12); if (!H.length) return '';
    const l = H.at(-1), up = l.w - H[0].w;
    return `<div class="item" style="align-items:center"><span><b>${MOVES[k][0]}</b><br><span class="s">${did(k, l)}<br>${H.length == 1 ? `First logged ${short(l.d)}` : l.w ? `${up > 0 ? `Up ${up} lb` : up < 0 ? `Down ${-up} lb` : 'Same weight'} since ${short(H[0].d)}` : `${H.length} times since ${short(H[0].d)}`}</span></span>${spark(H.map(x => l.w ? x.w : x.n))}</div>`;
  }).join('') || '<p class="none">Each exercise gets its own trend after your first workout.</p>';
}
const WHY = {
  'bad-key': 'The link works, but the sheet refused that key.',
  busy: 'The link and key work, but the sheet is busy. Try again in a minute.',
  'bad-request': 'The link works, but the script couldn’t read what the app sent.',
  page: 'Google sent back a web page instead of your data.',
  server: 'The link and key work, but the script hit an error. Run setup again in Apps Script, then try again.',
  slow: 'Google took too long to answer. Try again.',
  offline: 'This device is offline. Connect to the internet and try again.',
  blocked: 'This device couldn’t open script.google.com. Turn off any VPN or content blocker, or switch between Wi-Fi and mobile data, then try again.',
  post: 'The link opens on this device, but asking it for your data failed.',
  link: u => `This device can reach Google, but this link isn’t answering. Open the link in a private window. If you see a sign-in or error page instead of “ok”, fix it in Apps Script: Deploy, Manage deployments, Edit, New version, access Anyone. If it says “ok” elsewhere, compare the link: this one’s ID has ${Store.mark(u)}.`
};
// Carbs and fat share the calories left after protein evenly. A gram is 4 kcal of protein or carbs, or 9 of fat. Rounded down to stay within the calories.
function macros(c = cfg()) {
  const left = c.kcal - 4 * c.protein, r5 = n => Math.floor(n / 5) * 5;
  return c.kcal && c.protein && left > 0 ? { carbs: r5(left / 2 / 4), fat: r5(left / 2 / 9) } : {};
}
function eaten() {
  const f = Store.get('food/' + today()), c = cfg(), m = macros();
  const line = (n, v, t, u) => `<div class="fd"><div class="row"><b>${n}</b><span>${v ?? 0}${t ? ` of ${t}` : ''} ${u}</span></div>${t ? `<div class="trk"><i style="width:${Math.min(100, (v || 0) / t * 100)}%"></i></div>` : ''}</div>`;
  return f ? line('Calories', f.kcal, c.kcal, 'kcal') + line('Protein', f.p, c.protein, 'g') + line('Carbs', f.c, m.carbs, 'g') + line('Fat', f.f, m.fat, 'g') : '';
}
function macroLine() {
  const c = cfg(), m = macros();
  if (!c.kcal || !c.protein) return 'Set both, and your carb and fat targets fill in by themselves.';
  if (!m.carbs || !m.fat) return 'That much protein leaves no calories for carbs and fat. Raise the calories or lower the protein.';
  return `<b>Carbs ${m.carbs} g, fat ${m.fat} g.</b> The calories left after protein, split evenly.`;
}
// ---- screens ----
const V = {
  today() {
    const x = next(), c = cfg(), n = doneIn(monday(today())), nt = Store.get('nights/' + add(today(), -1)), fd = Store.get('food/' + today()), all = Array.from({ length: 7 }, (_, i) => Store.get('nights/' + add(today(), i - 7))?.m).filter(Boolean);
    return `<div class="hero"><div class="in"><p class="note" id="sync">${syncLine()}</p><div><h1>${x ? `${day(x.d)}, ${clock(x.t)}` : 'Nothing booked'}</h1><p>${x ? `Full body, 30 minutes, ${c.place == 'gym' ? 'at the gym' : 'at home'}` : 'Add a session on the Plan screen, or just start one now.'}</p></div>
    <div class="row">${S.run ? '<button class="btn p" data-go="workout">Back to your workout</button>' : '<button class="btn p" data-start="full">Start workout</button><button class="btn" data-start="quick">Only have 10 min</button>'}</div>
    ${figure(week())}<p>${n >= c.goal ? `<b>${n} session${n > 1 ? 's' : ''} this week.</b> That’s your target met.` : `<b>${n} of ${c.goal} sessions this week.</b> An empty patch shows what’s missing.`}</p></div></div>
    <section class="in"><h2>Three small things</h2><div>${chk('food', 'Ate well', h(c.eat) + (fd?.p != null ? `<br>${fd.p}${c.protein ? ` of ${c.protein}` : ''} g protein so far` : ''))}${chk('move', 'Moved', 'A walk counts. A workout ticks this for you.')}${chk('bed', `In bed by ${clock(c.bed)}`, 'Tick it as you put your phone down')}</div></section>
    <section class="in">${nt ? `<h2>Last night: ${hm(nt.m)}</h2><p class="s">${all.length > 1 ? `Average of the ${all.length} nights logged this week: ${hm(Math.round(all.reduce((a, b) => a + b) / all.length))}.` : 'Logged.'}</p>` : `<h2>Last night</h2><p class="s">Your sleep shows up here once your iPhone sends it.</p>${sleepForm()}`}</section>`;
  },
  workout() {
    if (S.run) return run();
    const P = PLANS[S.plan];
    return `<div class="hero"><div class="in"><h1>${P.n}</h1><p>About ${P.m} minutes. Go light and stop with 3 or 4 reps left in the tank.</p>${seg('plan', S.plan, [['full', '30 minutes'], ['quick', '10 minutes']])}${placeSeg()}<button class="btn p" data-start="${S.plan}">Start workout</button></div></div>
    <section class="in"><div>${P.x.map(k => `<div class="item"><b>${nm(k)}</b><span class="s" style="white-space:nowrap">${MOVES[k][2] ? `${MOVES[k][2]} × ${MOVES[k][3]}` : '5 min'}</span></div>`).join('')}</div></section>
    <section class="in"><h2>Did something else?</h2><div class="row wrap">${OTHER.map(o => `<button class="btn" style="flex:1 1 30%" data-other="${o}">${o}</button>`).join('')}</div></section>`;
  },
  food() {
    const T = today(), c = cfg(), f = Store.get('food/' + T), y = Store.get('food/' + add(T, -1)), days = Array.from({ length: 7 }, (_, i) => Store.get('food/' + add(T, i - 6))), ps = days.map(x => x?.p ?? null);
    const full = days.slice(0, 6).filter(x => x?.kcal), kc = full.length && Math.round(full.reduce((a, x) => a + x.kcal, 0) / full.length);
    return `<div class="hero"><div class="in"><h1>${f?.p != null ? `${f.p} g protein today` : f ? `${f.kcal ?? 0} calories today` : 'Nothing in yet today'}</h1><p>${f ? (c.protein ? (f.p >= c.protein ? 'Protein target reached.' : `${c.protein - (f.p || 0)} g to go.`) : 'Set a protein target below if you want one.') : 'Keep logging in MyFitnessPal. Your totals show up here once your iPhone sends them.'}</p></div></div>
    ${f ? `<section class="in" id="now">${eaten()}</section>` : ''}
    ${y ? `<section class="in"><h2>Yesterday</h2><p>${[y.kcal != null && `${y.kcal} kcal`, y.p != null && `${y.p} g protein`, y.c != null && `${y.c} g carbs`, y.f != null && `${y.f} g fat`].filter(Boolean).join(', ')}</p></section>` : ''}
    ${ps.some(Boolean) ? `<section class="in"><h2>Protein, last 7 days</h2>${bars(ps, i => i == 6 ? 'Today' : wd(add(T, i - 6), 'short'), v => v, Math.max(c.protein || 0, ...ps, 1))}${kc ? `<p class="s">Average on the ${full.length} full day${full.length > 1 ? 's' : ''} logged: ${kc} kcal.</p>` : ''}</section>` : ''}
    <section class="in"><h2>Daily targets</h2><div class="form"><label>Protein, g<input id="protein" inputmode="numeric" placeholder="None" value="${h(c.protein || '')}"></label><label>Calories<input id="kcal" inputmode="numeric" placeholder="None" value="${h(c.kcal || '')}"></label></div><p class="s" id="mac">${macroLine()}</p></section>`;
  },
  sleep() {
    const STAGE = [['deep', 'Deep'], ['core', 'Light'], ['rem', 'REM']];
    // Nights and bedtime ticks are both filed under the evening they belong to.
    const T = today(), c = cfg(), N = Array.from({ length: 28 }, (_, i) => { const d = add(T, i - 28), n = Store.get('nights/' + d) || {}; return { ...n, d, m: n.m ?? null, bed: !!Store.get('days/' + d)?.bed }; });
    const mean = a => { const v = a.map(x => x.m).filter(Boolean); return v.length ? Math.round(v.reduce((x, y) => x + y) / v.length) : null; };
    // Typed nights have no stages. Times count from noon, so 1 AM comes after 11 PM.
    const staged = x => x.m && x.deep + x.rem + x.core > 0, L = N[27], late = N.slice(-7).filter(x => x.m && x.from).map(x => { const [a, b] = x.from.split(':').map(Number); return (a * 60 + b + 720) % 1440; }), mid = late.length && (Math.round(late.reduce((a, b) => a + b) / late.length) + 720) % 1440;
    const last = L.m, wk = N.slice(-7), avg = mean(wk), any = mean(N), W = [0, 1, 2, 3].map(i => mean(N.slice(i * 7, i * 7 + 7)));
    const logged = N.filter(x => x.m), on = logged.filter(x => x.bed), off = logged.filter(x => !x.bed), dots = wk.filter(x => x.bed).length, gap = mean(on) - mean(off);
    return `<div class="hero"><div class="in"><h1>${last ? `${hm(last)} last night` : any ? 'Last night isn’t in yet' : 'No nights in yet'}</h1>${last && L.from && L.to ? `<p>Asleep at ${clock(L.from)}, up at ${clock(L.to)}.</p>` : ''}<p>${avg ? `Average over the last 7 nights: ${hm(avg)}${wk.filter(x => x.m).length < 7 ? `, from ${wk.filter(x => x.m).length} logged` : ''}.` : any ? 'Nothing logged in the last 7 nights.' : 'Your sleep shows up here once the sleep shortcut on your iPhone sends it. Until then, you can type a night in below.'}</p></div></div>
    ${staged(L) ? `<section class="in"><h2>Your stages last night</h2><div class="mix">${STAGE.map(([k]) => `<i class="z-${k}" style="flex:${L[k]}"></i>`).join('')}</div><div>${STAGE.map(([k, n]) => `<div class="item"><span class="key"><i class="z-${k}"></i><b>${n}</b></span><span>${hm(L[k])}, ${Math.round(L[k] / L.m * 100)}%</span></div>`).join('')}</div></section>` : any && Store.ver == 1 ? '<section class="in"><h2>Deep, REM and light</h2><p>Your sheet’s script needs a one-time update to save these. The steps are under “Updating the script” in the app’s README on GitHub.</p></section>' : ''}
    ${any ? `<section class="in"><h2>Last 7 nights</h2><div class="bars">${wk.map((x, i) => { const px = v => v / Math.max(540, ...wk.map(y => y.m || 0)) * 98; return `<div>${x.m ? (x.m / 60).toFixed(1) : '<span>–</span>'}${staged(x) ? `<div class="stack">${['rem', 'core', 'deep'].map(k => `<i class="z-${k}" style="height:${px(x[k])}px"></i>`).join('')}</div>` : `<i class="z-any" style="height:${px(x.m || 0)}px"></i>`}<span>${wd(x.d, 'short')}</span></div>`; }).join('')}</div>${wk.some(staged) ? `<p class="keys">${STAGE.map(([k, n]) => `<span class="key"><i class="z-${k}"></i>${n}</span>`).join('')}</p>` : ''}<p class="s">Hours asleep, by the evening each night began.${wk.some(staged) && wk.some(x => x.m && !staged(x)) ? ' Grey nights have no stages.' : ''}</p></section>` : ''}
    ${W.filter(Boolean).length > 1 ? `<section class="in"><h2>Average, week by week</h2>${bars(W, i => i == 3 ? 'Last 7' : short(N[i * 7].d), v => (v / 60).toFixed(1), Math.max(540, ...W))}<p class="s">Hours a night, by the day each week starts.</p></section>` : ''}
    <section class="in"><h2>In bed by ${clock(c.bed)}</h2><p>${dots ? `Ticked on <b>${dots} of the last 7 evenings</b>.` : 'Not ticked in the last 7 evenings.'} You tick it on Today, and set the time on Plan.</p>${late.length ? `<p>You fell asleep around <b>${clock(`${Math.floor(mid / 60)}:${p2(mid % 60)}`)}</b> on average in the last 7 nights.</p>` : ''}${on.length > 2 && off.length > 2 ? `<p>${Math.abs(gap) < 10 ? 'You’ve slept about the same on nights you ticked it and nights you didn’t.' : `On nights you ticked it, you slept <b>${hm(Math.abs(gap))} ${gap > 0 ? 'longer' : 'less'}</b> on average.`}</p>` : ''}</section>
    <section class="in">${sleepForm()}</section>`;
  },
  progress() {
    const T = today(), wk = Array.from({ length: 8 }, (_, i) => doneIn(add(monday(T), (i - 7) * 7))), tot = wk.reduce((a, b) => a + b);
    const w = Store.all('weights').sort((a, b) => a.id < b.id ? -1 : 1).slice(-30);
    const log = sessions().filter(x => x.done).sort(order).reverse().slice(0, 10);
    return `<div class="hero"><div class="in"><h1>${tot ? `${tot} session${tot > 1 ? 's' : ''} in 8 weeks` : 'Your first session starts this'}</h1></div></div>
    <section class="in"><h2>Sessions each week</h2>${bars(wk, i => i == 7 ? 'Now' : short(add(monday(T), (i - 7) * 7)), v => v, Math.max(3, ...wk))}</section>
    <section class="in"><h2>Your lifts</h2><div>${lifts()}</div></section>
    <section class="in"><h2>${w.length ? `Weight: ${w.at(-1).lb} lb` : 'Weight'}</h2>${w.length > 1 ? '<svg id="wt" height="130" style="width:100%" role="img" aria-label="Weight trend"></svg>' : ''}<form id="wf" class="row"><input id="w" inputmode="decimal" placeholder="Today’s weight in lb" aria-label="Today’s weight in lb"><button class="btn i">Save</button></form></section>
    <section class="in"><h2>Recent sessions</h2><div>${log.map(x => `<div class="item"><span><b>${h(x.kind || PLANS[x.plan]?.n || 'Workout')}</b><br><span class="s">${short(x.d)}${x.feel ? ', ' + h(x.feel.toLowerCase()) : ''}${x.log ? `<br>${Object.entries(x.log).filter(([k]) => MOVES[k]).map(([k, l]) => `${MOVES[k][0]} ${l.w ? l.w + ' lb, ' : ''}${l.n} set${l.n > 1 ? 's' : ''}`).join('<br>')}` : ''}</span></span><button class="link" data-del="${h(x.id)}">Remove</button></div>`).join('') || '<p class="none">Finished sessions show up here.</p>'}</div></section>`;
  },
  plan() {
    const c = cfg();
    return `<div class="hero"><div class="in"><h1>What’s coming up</h1><p>Life happens. Move a session and carry on.</p></div></div>
    <section class="in"><div>${upcoming().map(x => { const late = x.d < today(); return `<div style="border-bottom:1px solid var(--line);padding:10px 0"><h3>${late ? 'Missed: ' : ''}${day(x.d)}, ${clock(x.t)}</h3><p class="s">Full body, 30 minutes</p><div class="gap"><button class="link" data-move="${h(x.id)}">${late ? 'Move to today' : 'Move a day later'}</button><button class="link" data-del="${h(x.id)}">Remove</button></div></div>`; }).join('') || '<p>Nothing booked. Add one below.</p>'}</div></section>
    <section class="in"><h2>Add a session</h2><form id="af" class="form"><label>Day<input type="date" id="ad" value="${add(today(), 1)}"></label><label>Time<input type="time" id="att" value="10:00"></label><button class="btn i" style="grid-column:1/-1">Add session</button></form><p class="s">This doesn’t change your calendar.</p></section>
    <section class="in"><h2>Your targets</h2><div class="form"><label>Sessions a week<select id="goal">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option${n == c.goal ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>In bed by<input type="time" id="bed" value="${h(c.bed)}"></label><label style="grid-column:1/-1">What “ate well” means to you<input id="eat" maxlength="80" value="${h(c.eat)}"></label></div></section>
    <section class="in"><h2>Your sheet</h2><p class="s">${syncLine() || 'Everything is saved to your Google Sheet.'}</p><p class="s">Link ID: ${Store.mark(Store.url)}</p><div class="gap"><button class="link" data-sync>Sync now</button><button class="link" data-copy>Copy link for another device</button><button class="link" data-ckey>Copy key</button><button class="link" data-off>${S.off ? `Tap again to disconnect${Store.unsent ? ` and lose ${Store.unsent} unsent change${Store.unsent > 1 ? 's' : ''}` : ''}` : 'Disconnect this phone'}</button></div></section>`;
  },
  connect: () => `<div class="hero"><div class="in"><h1>Connect your sheet</h1><p>Paste the link and key from your Google Sheet’s script. You only do this once on each device.</p></div></div>
    <section class="in"><form id="cf" style="display:grid;gap:14px"><label>Link ending in /exec<input id="cu" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><label>Sync key<input id="ck" type="password" autocomplete="new-password"></label><p class="err" id="ce" role="alert"></p><button class="btn p" id="cb">Connect</button></form></section>`
};
// What changed since last time, for the finish screen.
function gains(r) {
  const g = Object.keys(r.log).filter(k => r.log[k].some(Boolean) && r.w[k] && history(k).length).map(k => [k, r.w[k] - history(k).at(-1).w]).filter(x => x[1] > 0);
  return g.length ? `<p><b>Heavier than last time:</b> ${g.map(([k, n]) => `${MOVES[k][0].toLowerCase()} +${n} lb`).join(', ')}.</p>` : '';
}
function run() {
  const r = S.run, P = PLANS[r.plan], k = P.x[r.i];
  if (!k) return `<div class="hero"><div class="in"><h1>That’s a session done</h1>${barbell(doneIn(monday(today())) + 1, cfg().goal)}${gains(r)}<p>Sets ticked off: ${Object.values(r.log).flat().filter(Boolean).length}. How did it feel?</p><div class="row">${['Easy', 'Just right', 'Hard'].map(f => `<button class="btn" data-fin="${f}">${f}</button>`).join('')}</div><button class="link" data-bk>Back</button></div></div>`;
  const m = MOVES[k], L = r.log[k] || [], w = r.w[k] ?? lastWeight(k), nk = P.x[r.i + 1], all = !m[2] || L.filter(Boolean).length >= m[2], last = history(k).at(-1);
  const sets = P.x.reduce((a, x) => a + MOVES[x][2], 0), hit = Object.values(r.log).flat().filter(Boolean).length;
  return `<div class="hero"><div class="in"><div class="row"><span class="s">Exercise ${r.i + 1} of ${P.x.length}, ${hit} of ${sets} sets done</span><button class="link" data-quit>End workout</button></div><div class="steps">${P.x.map((x, i) => { const n = MOVES[x][2]; return `<i class="${i == r.i ? 'at' : ''}"><u style="width:${n ? (r.log[x] || []).filter(Boolean).length / n * 100 : i < r.i ? 100 : 0}%"></u></i>`; }).join('')}</div><h1>${nm(k)}</h1><p>${m[5]}</p>${placeSeg()}</div></div>
  <section class="in">${m[2] ? `<p class="s">${last ? `Last time, ${short(last.d)}: <b>${did(k, last)}</b>` : 'First time logging this one.'}</p>${m[4] ? `<div class="step"><button class="btn" data-w="-5" aria-label="5 lb lighter">−</button><div class="big">${w} lb</div><button class="btn" data-w="5" aria-label="5 lb heavier">+</button></div>` : ''}<div class="sets">${Array.from({ length: m[2] }, (_, i) => `<button class="btn ${L[i] ? 'on' : ''}" data-s="${i}" aria-pressed="${!!L[i]}">${L[i] ? `Set ${i + 1} done` : `Set ${i + 1}: ${m[3]} reps`}</button>`).join('')}</div>` : r.end ? '' : '<button class="btn i" data-warm>Start 5 minute timer</button>'}
  <div id="rest"></div><button class="btn ${all ? 'p' : ''}" data-nx>${nk ? 'Next: ' + nm(nk) : 'Finish'}</button>${r.i ? '<button class="link" data-bk>Back</button>' : ''}</section>`;
}
function rest() {
  const e = $('#rest'), r = S.run; if (!e) return; if (!r?.end) { e.innerHTML = ''; return; }
  const l = Math.ceil((r.end - Date.now()) / 1000);
  if (l <= 0) { r.end = 0; keepUI(); render(1); toast(r.warm ? 'Warm-up done' : 'Rest over. Go when ready.'); return; }
  if (!e.firstChild) e.innerHTML = `<div class="rest"><div class="row"><div><span>${r.warm ? 'Warm-up' : 'Rest'}</span><div class="big" id="rt"></div></div><div class="row"><button class="btn" data-plus>+15 s</button><button class="btn" data-skip>Skip</button></div></div><div class="trk"><i id="rb"></i></div></div>`;
  $('#rt').textContent = `${Math.floor(l / 60)}:${p2(l % 60)}`; $('#rb').style.width = Math.min(100, l / r.len * 100) + '%';
}
function chart() {
  const e = $('#wt'); if (!e) return;
  const w = Store.all('weights').sort((a, b) => a.id < b.id ? -1 : 1).slice(-30), v = w.map(x => x.lb), t = w.map(x => +at(x.id)), W = e.clientWidth, a = Math.min(...v) - .5, b = Math.max(...v) + .5, n = v.length - 1;
  const x = i => 10 + (W - 66) * (t[i] - t[0]) / (t[n] - t[0]), y = i => 12 + 100 * (b - v[i]) / (b - a);
  e.innerHTML = `<path d="${v.map((_, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(i)).join('')}" fill="none" stroke="var(--ink)" stroke-width="3"/>${v.map((_, i) => `<circle cx="${x(i)}" cy="${y(i)}" r="${i == n ? 6 : 3}" fill="${i == n ? 'var(--red)' : 'var(--ink)'}"/>`).join('')}<text x="${x(n) + 12}" y="${y(n) + 5}">${h(v[n])}</text>`;
}
function toast(t, undo) {
  const e = $('#toast'); e.textContent = t;
  if (undo) { const b = document.createElement('button'); b.className = 'link'; b.textContent = 'Undo'; b.onclick = () => { e.textContent = ''; undo(); }; e.append(b); }
  clearTimeout(tm); tm = setTimeout(() => { e.textContent = ''; }, 6000);
}
function render(keep) {
  const typed = [...document.querySelectorAll('#m input')].filter(e => e.value != e.defaultValue).map(e => [e.id, e.value]);
  $('#nav').hidden = !Store.on;
  $('#n').innerHTML = [['today', 'Today'], ['workout', 'Workout'], ['food', 'Food'], ['sleep', 'Sleep'], ['progress', 'Progress'], ['plan', 'Plan']].map(([a, b]) => `<button data-go="${a}"${S.v == a ? ' aria-current="page"' : ''}>${b}</button>`).join('');
  $('#m').innerHTML = (Store.on ? V[S.v] || V.today : V.connect)();
  if (keep) for (const [id, v] of typed) { const e = document.getElementById(id); if (e) e.value = v; } else scrollTo(0, 0);
  chart(); rest(); if (S.v == 'today' && Store.on) fill(week());
}
// A sync finishing in the background never redraws under someone who is typing.
Store.listen(() => { if (document.activeElement?.matches('input,select')) { const e = $('#sync'); if (e) e.textContent = syncLine(); } else render(1); });
// ---- events ----
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.type == 'submit' && b.form) return;
  const d = b.dataset, r = S.run, k = r && PLANS[r.plan].x[r.i]; let keep = 1;
  if (!('off' in d)) S.off = false;
  if (d.go) { S.v = d.go; keep = 0; }
  else if (d.set == 'place') Store.set('config/main', { ...cfg(), place: d.v });
  else if (d.set == 'plan') S.plan = d.v;
  else if (d.start) { if (!r) { S.plan = d.start; S.run = { plan: d.start, i: 0, log: {}, w: {}, end: 0, len: 60, from: Date.now() }; } S.v = 'workout'; keep = 0; }
  else if (d.h) { const p = 'days/' + today(), o = Store.get(p) || {}; Store.set(p, { ...o, [d.h]: !o[d.h] }); }
  else if (d.w) r.w[k] = Math.max(0, (r.w[k] ?? lastWeight(k)) + +d.w);
  else if (d.s) { const L = r.log[k] ??= Array(MOVES[k][2]).fill(0); L[d.s] = L[d.s] ? 0 : 1; r.w[k] ??= lastWeight(k); r.warm = 0; r.len = 60; r.end = L[d.s] ? Date.now() + 6e4 : 0; }
  else if ('warm' in d) { r.warm = 1; r.len = 300; r.end = Date.now() + 3e5; }
  else if ('plus' in d) { r.end += 15e3; r.len = Math.max(r.len, (r.end - Date.now()) / 1000); }
  else if ('skip' in d) r.end = 0;
  else if ('nx' in d) { r.i++; if (r.warm || !PLANS[r.plan].x[r.i]) r.end = 0; keep = 0; }
  else if ('bk' in d) { r.i--; keep = 0; }
  else if ('quit' in d) { const was = JSON.parse(JSON.stringify(r)); S.run = null; toast('Workout ended, nothing logged', () => { S.run = was; S.v = 'workout'; keepUI(); render(); }); keep = 0; }
  else if (d.fin) {
    const x = upcoming().find(x => x.d == today()), log = {};
    for (const [m, L] of Object.entries(r.log)) { const n = L.filter(Boolean).length; if (n) log[m] = { w: r.w[m] || 0, n }; }
    change([['sessions/' + (x?.id || newId()), { ...(x ? strip(x) : {}), d: today(), t: x?.t || '', done: true, plan: r.plan, place: cfg().place, feel: d.fin, mins: Math.round((Date.now() - r.from) / 6e4), log }], moved()], 'Session logged', () => { S.run = null; S.v = 'today'; }); keep = 0;
  }
  else if (d.other) { change([['sessions/' + newId(), { d: today(), t: '', done: true, kind: d.other }], moved()], d.other + ' logged', () => { S.v = 'today'; }); keep = 0; }
  else if (d.move) { const x = sessions().find(x => x.id == d.move), to = x.d < today() ? today() : add(x.d, 1); change([['sessions/' + x.id, { ...strip(x), d: to }]], 'Moved to ' + day(to)); }
  else if (d.del) change([['sessions/' + d.del, null]], 'Session removed');
  else if ('sync' in d) { toast('Syncing'); Store.sync(true).then(() => toast(syncLine() || 'Up to date')); }
  else if ('copy' in d) { navigator.clipboard.writeText(Store.url).then(() => toast('Link copied. You’ll need the key too.'), () => toast('Couldn’t copy here')); return; }
  else if ('ckey' in d) { navigator.clipboard.writeText(Store.key).then(() => toast('Key copied. Keep it private.'), () => toast('Couldn’t copy here')); return; }
  else if ('off' in d) { if (S.off) { Store.forget(); S = { v: 'today', plan: 'full', run: null }; keep = 0; } else S.off = true; }
  else return;
  keepUI(); render(keep);
});
const num = s => { s = String(s).trim().replace(',', '.'); return s === '' ? NaN : Number(s); };
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target.id;
  if (f == 'cf') {
    const l = Store.link($('#cu').value), k = Store.cleanKey($('#ck').value), err = $('#ce');
    if (l.error) { err.textContent = l.error; return; }
    $('#cu').value = l.url;
    if (!k) { err.textContent = 'Paste the sync key too.'; return; }
    err.textContent = ''; $('#cb').disabled = true; $('#cb').textContent = 'Connecting…';
    try { await Store.connect(l.url, k); render(); } catch (x) { err.textContent = `${WHY[x.message] && x.message != 'link' ? WHY[x.message] : WHY.link(l.url)}${x.message == 'bad-key' ? k.length == 64 ? ' It’s the right length, so it may be an old key or another app’s.' : ` It has ${k.length} characters and should have 64.` : ` (Details: ${x.info})`}`; $('#cb').disabled = false; $('#cb').textContent = 'Connect'; }
    return;
  }
  if (f == 'wf') { const v = num($('#w').value); if (!(v > 60 && v < 600)) { toast('Enter a weight in pounds'); return; } $('#w').value = ''; change([['weights/' + today(), { lb: Math.round(v * 10) / 10, src: 'typed' }]], 'Weight saved'); }
  if (f == 'sf') { const a = num($('#sh').value), b = $('#sm').value.trim() ? num($('#sm').value) : 0, m = Math.round(a * 60 + b); if (!(a >= 0 && b >= 0 && b < 60 && m > 0 && m <= 960)) { toast('Enter the hours you slept, like 6 and 30'); return; } $('#sh').value = $('#sm').value = ''; change([['nights/' + add(today(), -1), { m, src: 'typed' }]], 'Sleep saved'); }
  if (f == 'af') { const a = $('#ad').value, t = $('#att').value; if (!a || !t) { toast('Pick a day and time'); return; } if (a < today()) { toast('Pick today or later'); return; } change([['sessions/' + newId(), { d: a, t }]], 'Session added'); }
  document.activeElement?.blur(); render(1);
});
document.addEventListener('change', e => {
  if (e.target.id == 'goal') { Store.set('config/main', { ...cfg(), goal: +e.target.value }); toast('Weekly target saved'); }
  if (e.target.id == 'protein' || e.target.id == 'kcal') { const v = e.target.value.trim() ? num(e.target.value) : 0; if (!(v >= 0 && v < 10000)) { toast('Enter a number, or leave it empty'); return; } Store.set('config/main', { ...cfg(), [e.target.id]: Math.round(v) }); $('#mac').innerHTML = macroLine(); if ($('#now')) $('#now').innerHTML = eaten(); toast('Target saved'); }
  if (e.target.id == 'eat' && e.target.value.trim()) { Store.set('config/main', { ...cfg(), eat: e.target.value.trim() }); toast('Saved'); }
  if (e.target.id == 'bed' && e.target.value) { Store.set('config/main', { ...cfg(), bed: e.target.value }); toast('Bedtime saved'); }
});
addEventListener('resize', chart);
addEventListener('online', () => Store.sync());
let seen = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (seen != today()) { seen = today(); render(1); } Store.sync(true); } });
setInterval(() => { if (S.run?.end) rest(); }, 250);
setInterval(() => { if (Store.unsent) Store.sync(); }, 30000);
render(); Store.sync(true);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
