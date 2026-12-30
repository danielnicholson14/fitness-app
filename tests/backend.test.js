const assert = require('assert'), make = require('./fake-sheet');
const s = make(), w = (path, doc, rev) => s.call({ op: 'write', path, doc, rev });
assert.equal(JSON.parse(s.post('nope')).error, 'bad-request');
assert.equal(s.call({ key: 'wrong', op: 'load' }).error, 'bad-key');
assert.deepEqual(s.call({ op: 'load' }).docs, []);
assert.equal(w('days/2030-01-01', { food: true }, 0).rev, 1);
assert.equal(w('days/2030-01-01', { food: false }, 0).error, 'conflict');
assert.equal(w('days/2030-01-01', { food: false }, 1).rev, 2);
assert.equal(w('weights/2030-01-01', { lb: 150 }, 0).rev, 1);
assert.equal(w('days/2030-01-01', null, 2).rev, 3);
assert.equal(w('days/2030-01-01', { move: true }, 3).rev, 4, 'a deleted item can come back');
assert.deepEqual(s.call({ op: 'load' }).docs, [{ path: 'days/2030-01-01', doc: { move: true }, rev: 4 }, { path: 'weights/2030-01-01', doc: { lb: 150 }, rev: 1 }]);
for (const p of ['other/x', 'days/../x', 'days/', '__proto__/x', 5]) assert.equal(w(p, {}, 0).error, 'bad-request');
assert.equal(w('days/a', [1], 0).error, 'bad-request');
assert.equal(w('days/a', { x: 'y'.repeat(5e4) }, 0).error, 'too-big');
const send = lines => s.call({ op: 'health', lines }), get = path => s.call({ op: 'load' }).docs.find(d => d.path === path);
// sleep: two sources overlap, awake and in-bed are left out, an afternoon nap is ignored
const N = 'nights/2030-02-01', L = ['sleep|2030-02-01T23:30:00-05:00|2030-02-02T01:30:00-05:00|Core|', 'sleep|2030-02-02T01:00:00-05:00|2030-02-02T02:00:00-05:00|Asleep|', 'sleep|2030-02-02T02:00:00-05:00|2030-02-02T03:00:00-05:00|Awake|', 'sleep|2030-02-02T03:00:00-05:00|2030-02-02T06:00:00-05:00|REM|', 'sleep|2030-02-01T23:00:00-05:00|2030-02-02T07:00:00-05:00|In Bed|', 'sleep|2030-02-02T14:00:00-05:00|2030-02-02T15:00:00-05:00|Core|'];
const V2 = { m: 330, deep: 0, rem: 180, core: 120, from: '23:30', to: '06:00' };
assert.equal(s.call({ op: 'load' }).v, 2);
assert.equal(w(N, { m: 330, src: 'health' }, 0).ok, true); assert.deepEqual(send(L.join('\n')).saved, { [N]: V2 }, 'a night saved before stages gets them');
assert.deepEqual(send(L).saved, {}, 'sending it again changes nothing');
assert.deepEqual(send(L[3]).saved, {}, 'a cut-short night never replaces a full one');
assert.equal(w(N, { m: 300, src: 'typed' }, get(N).rev).ok, true);
assert.deepEqual(send(L).saved, {}, 'a typed night wins'); assert.equal(get(N).doc.m, 300);
// stages: one watch, with a second app overlapping it, split the night without counting anything twice
const D = '2030-02-05', at = (a, b, v) => `sleep|${D}T${a}:00-05:00|${D}T${b}:00-05:00|${v}|`, S = [at('01:00', '02:00', 'Core'), at('02:00', '03:30', 'Deep'), at('03:30', '04:00', 'REM'), at('04:00', '04:20', 'Awake'), at('04:20', '06:00', 'Core')];
assert.deepEqual(send([...S, at('01:30', '06:30', 'Asleep'), at('01:00', '02:00', 'Core')]).saved, { 'nights/2030-02-04': { m: 330, deep: 90, rem: 30, core: 160, from: '01:00', to: '06:30' } });
// weight: newest of the day, kg turned into lb
send('weight|2030-02-02T07:00:00-05:00|2030-02-02T07:00:00-05:00|70|kg\nweight|2030-02-02T06:00:00-05:00|x|160|lb'); assert.equal(get('weights/2030-02-02').doc.lb, 154.3);
assert.match(send('weight|2030-02-03T07:00:00-05:00|x|70|').skipped[0], /unit/);
// food: meals add up, resending doesn't double, a removed meal comes off, macros sent separately are kept
const meal = (what, n, u) => `${what}|2030-02-02T12:00:00-05:00|2030-02-02T12:00:00-05:00|${n}|${u}`, F = 'food/2030-02-02';
send([meal('Calories', '1,200', 'kcal'), meal('calories', 418.4, 'kJ'), meal('protein', 40, 'g'), meal('protein', 40, 'g')]); assert.deepEqual(get(F).doc, { kcal: 1300, p: 80, src: 'health' });
assert.deepEqual(send([meal('calories', 1300, 'kcal'), meal('protein', 80, 'g')]).saved, {});
send(meal('protein', 40, 'g')); assert.deepEqual(get(F).doc, { kcal: 1300, p: 40, src: 'health' });
// a day that started more than 48 hours ago may be cut short, so it never shrinks
const old = n => `protein|2020-02-02T12:00:00-05:00|x|${n}|g`; send(old(90)); send(old(30)); assert.equal(get('food/2020-02-02').doc.p, 90);
assert.equal(send('').error, 'nothing-sent');
assert.match(send('sleep|Feb 1, 2030 at 11:30 PM|Feb 2, 2030 at 1:30 AM|Core|').skipped[0], /ISO 8601/);
assert.match(send(meal('fibre', 3, 'g')).skipped[0], /unknown/);
console.log('backend ok');
