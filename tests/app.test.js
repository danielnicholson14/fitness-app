// Drives the real pages at phone size against the backend running in memory. Needs Playwright.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), make = require('./fake-sheet');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.join(__dirname, '..'), type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': type[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`, sheet = make(), errs = [];
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), ctx = await b.newContext({ viewport: { width: 375, height: 760 }, serviceWorkers: 'block' });
  let up = true, lost = false, reach = true, plain = null, page = false;
  await ctx.route('https://script.google.com/**', async r => { if (page) return r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'text/html', body: '<title>Sign in</title>' }); if (plain && r.request().method() === 'GET') return r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: plain }); if (r.request().method() === 'GET') return reach ? r.fulfill({ status: 404, body: 'no' }) : r.abort(); if (!up) return r.abort(); const body = sheet.post(r.request().postData()); if (lost) { lost = false; return r.abort(); } return r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body }); });
  await ctx.route('https://fonts.*/**', r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/Content Security/.test(m.text())) errs.push(m.text()); });
  const docs = () => Object.fromEntries(sheet.call({ op: 'load' }).docs.filter(d => d.doc).map(d => [d.path, d.doc])), col = c => Object.entries(docs()).filter(([k]) => k.startsWith(c + '/')).map(x => x[1]);
  const until = async f => { for (let i = 0; i < 50; i++) { if (f()) return; await p.waitForTimeout(100); } assert.fail('timed out: ' + f); };
  const wide = async n => { assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 375, n + ' is too wide'); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  await p.goto(url); await wide('connect');
  const link = 'https://script.google.com/macros/s/x/exec';
  const L = s => p.evaluate(s => Store.link(s), s), good = 'https://script.google.com/macros/s/AKfy-c_b1/exec';
  for (const s of [good, ` ${good}\n`, `Link: <${good}>`, 'https://script.google.com/macros/s/AKfy-\nc_\u200bb1/exec', good + good, good + '?x=1', good.replace('macros/', 'macros/u/1/')]) assert.equal((await L(s)).url, good, s);
  assert.equal((await L('https://script.google.com/a/macros/site.com/s/AK1/exec')).url, 'https://script.google.com/a/macros/site.com/s/AK1/exec');
  assert.match((await L(good.replace('exec', 'dev'))).error, /test link/); assert.match((await L(good.slice(0, -4))).error, /missing/); assert.match((await L(good + good.replace('b1', 'b2'))).error, /two different/); assert.match((await L('hello')).error, /should start/);
  const says = re => p.waitForFunction(re => new RegExp(re).test(document.querySelector('#ce').textContent), re, { timeout: 8000 });
  up = false; await p.fill('#cu', good); await p.fill('#ck', 'k'); await p.click('#cb'); await says('9 characters, ending y-c_b1'); await wide('connect-error'); reach = false; await p.click('#cb'); await says('VPN'); reach = true; plain = '{"ok":true}'; await p.click('#cb'); await says('link opens on this device'); plain = null; page = true; await p.click('#cb'); await says('web page.*200 from script.google.com.*Sign in'); page = false; up = true;
  await p.fill('#cu', link); await p.fill('#ck', 'wrong'); await p.click('#cb'); await p.waitForFunction(() => /refused.*has 5 characters/.test(document.querySelector('#ce').textContent));
  await p.fill('#ck', `Sync key: ${sheet.key}\u200b `); await p.click('#cb'); await p.waitForSelector('[data-start=full]'); await wide('today');
  await p.click('[data-h=food]'); await until(() => col('days')[0]?.food);
  await p.click('summary'); await p.fill('#sh', '6'); await p.fill('#sm', '30'); await p.click('#sf .btn'); await until(() => col('nights')[0]?.m === 390);
  // a night sent by the phone shows up after a sync
  const y = await p.evaluate(() => add(today(), -2)); sheet.call({ op: 'health', lines: `sleep|${y}T22:00:00-05:00|${y}T23:30:00-05:00|Core|\ncalories|${await p.evaluate(() => today())}T12:00:00-05:00|x|900|kcal\nprotein|${await p.evaluate(() => today())}T12:00:00-05:00|x|60|g` }); await p.evaluate(() => Store.sync(true)); await p.click('[data-go=sleep]'); await p.waitForFunction(() => /1\.5/.test(document.querySelector('#m').innerText)); assert.match(await p.innerText('h1'), /6h 30m last night/); assert.match(await p.innerText('#m'), /4h 00m, from 2 logged/);
  await p.click('[data-go=food]'); assert.match(await p.innerText('h1'), /60 g protein/); await p.fill('#protein', '100'); await p.press('#protein', 'Tab'); await until(() => docs()['config/main']?.protein === 100); assert.match(await p.innerText('#mac'), /Set both/);
  const T = await p.evaluate(() => today()); sheet.call({ op: 'health', lines: `carbs|${T}T12:00:00-05:00|x|80|g\nfat|${T}T12:00:00-05:00|x|30|g` }); await p.evaluate(() => Store.sync(true)); await p.click('[data-go=today]'); assert.match(await p.innerText('#m'), /60 of 100 g protein/); await p.click('[data-go=food]');
  await p.fill('#kcal', '1500'); await p.fill('#protein', '150'); await p.press('#protein', 'Tab'); assert.match(await p.innerText('#mac'), /Carbs 110 g, fat 50 g/); assert.match(await p.innerText('#now'), /80 of 110 g[^]*30 of 50 g/); await until(() => docs()['config/main']?.kcal === 1500);
  await p.fill('#protein', '400'); await p.press('#protein', 'Tab'); assert.match(await p.innerText('#mac'), /no calories/); assert.match(await p.innerText('#now'), /Carbs\s*80 g/);
  await p.fill('#protein', '100'); await p.press('#protein', 'Tab'); assert.match(await p.innerText('#mac'), /Carbs 135 g, fat 60 g/); await until(() => docs()['config/main']?.protein === 100); await wide('food');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await p.click('[data-go=plan]'); await p.click('[data-copy]'); await p.waitForFunction(async l => await navigator.clipboard.readText() === l, link); await p.click('[data-ckey]'); await p.waitForFunction(async k => await navigator.clipboard.readText() === k, sheet.key);
  // plan a session for today, then do it without signal
  await p.click('[data-go=plan]'); await p.fill('#ad', await p.evaluate(() => today())); await p.click('#af .btn'); await until(() => col('sessions').length === 1); await wide('plan');
  up = false; await p.click('[data-go=today]'); await p.click('[data-start=full]'); await p.click('[data-nx]'); await p.click('[data-w="5"]'); await p.click('[data-s="0"]'); await p.click('[data-s="1"]'); await wide('set');
  await p.reload(); assert.match(await p.innerText('h1'), /Goblet squat/, 'the workout survives a reload'); assert.match(await p.innerText('.step .big'), /35/);
  for (let i = 0; i < 5; i++) await p.click('[data-nx]'); await p.click('[data-fin="Just right"]'); assert.match(await p.innerText('.hero'), /1 of 2 sessions this week/);
  await p.waitForFunction(() => /when there’s signal/.test(document.querySelector('#sync').textContent)); await p.reload(); assert.match(await p.innerText('.hero'), /1 of 2 sessions this week/); assert.ok(!col('sessions')[0].done);
  up = true; lost = true; await p.click('[data-go=plan]'); await p.click('[data-sync]'); await p.waitForTimeout(300); await p.click('[data-sync]');
  await until(() => col('sessions')[0].done && col('days')[0].move); assert.equal(col('sessions').length, 1); assert.deepEqual(col('sessions')[0].log, { squat: { w: 35, n: 2 } });
  // a save whose reply is lost still lands once, and another device's newer copy doesn't jam the queue
  lost = true; await p.click('[data-go=progress]'); await p.fill('#w', '150.4'); await p.click('#wf .btn'); await p.waitForTimeout(300); await p.evaluate(() => Store.sync()); await until(() => col('weights')[0]?.lb === 150.4); await p.waitForFunction(() => !Store.unsent); assert.match(await p.innerText('#m'), /First logged/); await wide('progress');
  assert.deepEqual(await p.evaluate(() => week()), { head: 0, core: .25, upper: .5, thigh: .5, calf: .25 });
  assert.deepEqual(await p.evaluate(() => levels(2, 2, 1, Array(5).fill({ bed: true, food: true, move: true }))), { head: 1, core: 1, upper: 1, thigh: 1, calf: 1 });
  await p.click('[data-go=today]'); await p.waitForFunction(() => document.querySelector('.s-upper').getAttribute('offset') === '0.5'); await wide('man');
  // next time the squat starts from the weight used
  await p.click('[data-go=workout]'); await p.click('[data-v=quick]'); await p.click('[data-start=quick]'); assert.match(await p.innerText('.step .big'), /35/); assert.match(await p.innerText('#m'), /Last time.*35 lb × 10, 2 sets/); await p.click('[data-w="5"]'); await p.click('[data-s="0"]'); assert.match(await p.innerText('.hero'), /1 of 6 sets done/); await p.click('[data-nx]'); await p.click('[data-nx]'); await p.click('[data-nx]'); assert.match(await p.innerText('.hero'), /goblet squat \+5 lb/); await p.click('[data-bk]'); await p.click('[data-quit]');
  await p.click('[data-other=Walk]'); await until(() => col('sessions').length === 2); await p.click('#toast button'); await until(() => col('sessions').length === 1); await wide('done');
  // four weeks of nights, with the bedtime ticked on some of them
  assert.ok(!/week by week/i.test(await p.evaluate(() => V.sleep())));
  await p.evaluate(() => { for (let i = 1; i <= 28; i++) { const d = add(today(), -i), bed = i % 3 === 0; Store.set('nights/' + d, { m: bed ? 450 : 390, src: 'typed' }); Store.set('days/' + d, { bed }); } }); await p.waitForFunction(() => !Store.unsent, null, { timeout: 20000 });
  await p.click('[data-go=sleep]'); assert.match(await p.innerText('#m'), /2 of the last 7 evenings/); assert.match(await p.innerText('#m'), /1h 00m longer/); assert.match(await p.innerText('#m'), /week by week/i); await wide('sleep'); if (process.env.SHOTS) 0;
  assert.match(await p.evaluate(() => { const g = Store.get; Store.get = k => /^(nights|days)/.test(k) ? undefined : g(k); const x = V.sleep(); Store.get = g; return x; }), /No nights in yet/);
  // stages, and what a sheet on the older script shows
  assert.match(await p.evaluate(() => { const v = Object.getOwnPropertyDescriptor(Store, 'ver'); Object.defineProperty(Store, 'ver', { value: 1, configurable: true }); const x = V.sleep(); Object.defineProperty(Store, 'ver', v); return x; }), /one-time update/); assert.ok(!/one-time update/.test(await p.innerText('#m')));
  await p.evaluate(() => { for (let i = 1; i <= 5; i++) Store.set('nights/' + add(today(), -i), { m: 420, deep: 105, rem: 30 + i * 10, core: 285 - i * 10, from: i % 2 ? '23:30' : '01:30', to: '08:00', src: 'health' }); }); await p.waitForFunction(() => !Store.unsent, null, { timeout: 20000 }); await p.click('[data-go=today]'); await p.click('[data-go=sleep]');
  assert.match(await p.innerText('#m'), /Deep[^]*1h 45m, 25%[^]*Light[^]*REM/); assert.match(await p.innerText('.hero'), /Asleep at 11:30 PM, up at 8:00 AM/); assert.match(await p.innerText('#m'), /around 12:18 AM/); await wide('stages');
  if (process.env.SHOTS) { await p.setViewportSize({ width: 375, height: 1500 }); await p.screenshot({ path: `${process.env.SHOTS}/sleep-full.png` }); await p.emulateMedia({ colorScheme: 'dark' }); await p.screenshot({ path: `${process.env.SHOTS}/sleep-dark.png` }); }
  await p.setViewportSize({ width: 360, height: 700 }); for (const s of ['today', 'food', 'sleep', 'progress', 'plan']) { await p.click(`[data-go=${s}]`); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360, s); }
  await p.setViewportSize({ width: 320, height: 700 }); assert.ok(await p.evaluate(() => [...document.querySelectorAll('nav button')].at(-1).getBoundingClientRect().right <= 320), 'the tabs fit');
  assert.deepEqual(errs, []); await b.close(); srv.close(); console.log('app ok');
})().catch(e => { console.error(e); process.exit(1); });
