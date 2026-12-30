// The man on the Today screen. Each part has its own job and fills from the bottom up; he empties every Monday.
// Right-hand shapes are mirrored to make the left side.
const MAN={head:['M0 1C9 1 13 8 12.500 17C12 27 7 35 0 35C-7 35-12 27-12.500 17C-13 8-9 1 0 1Z','M-7 34Q0 38 7 34C7 39 9 42 13 44C6 47-6 47-13 44C-9 42-7 39-7 34Z'],
upper:['M1 48C10 46 22 47 31 53C33 61 30 75 26 85C18 91 8 91 1 87Z','M34 54C43 56 46 66 45.500 78L42.500 103C39 107 34 106 32.500 102L30 84C32 74 35 64 34 54Z','M32 106C36 110 40 110 42.500 107C45.500 117 44.500 131 41 146L35.500 146C32.500 132 31 118 32 106Z','M35.500 149L41 149C43.500 156 43 166 39 171C34 168 33 158 35.500 149Z'],
core:['M1 91C9 95 18 95 25 89C22.500 101 22 111 23 122C24 128 25 132 26 136C18 142 8 146 1 147Z'],
thigh:['M27 140C31 151 32 167 30 184C28 198 26 206 24.500 212C19 215 12 215 9 211C6 194 3 172 1 151C10 150 20 147 27 140Z'],
calf:['M9 216C13 219 20 219 24.500 216C28.500 229 26 247 21 268L13.500 268C9 250 7 232 9 216Z','M13 271L21 271C24 277 31 280 31 284L12 284C11 280 12 275 13 271Z']};
const SPAN={head:[1,46],upper:[48,171],core:[89,147],thigh:[140,214],calf:[216,284]};
const LEGS = ['Easy run', 'Soccer', 'Skating'], FULL = 4;   // ticks a week that fill a part
let lv = {}, raf;
// How full each part is, 0 to 1. s = strength sessions, r = leg activities, days = this week's ticks.
function levels(goal, s, r, days) {
  const t = k => days.filter(d => d[k]).length / FULL, o = { head: t('bed'), core: t('food'), upper: s / goal, thigh: (s + r) / goal, calf: t('move') + r / goal };
  for (const k in o) o[k] = Math.min(1, o[k]);
  return o;
}
function man(){const ks=Object.keys(MAN);return `<defs>${ks.map(k=>`<linearGradient id="g${k}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${SPAN[k][1]}" y2="${SPAN[k][0]}"><stop stop-color="#e23a2e"/><stop class="s-${k}" stop-color="#e23a2e"/><stop class="s-${k}" stop-color="#2f5a8c"/><stop offset="1" stop-color="#2f5a8c"/></linearGradient>`).join('')}</defs><g transform="translate(180 14)">${ks.map(k=>`<g fill="url(#g${k})" stroke="#dfe9f5" stroke-width="1.3" stroke-linejoin="round">${MAN[k].map(d=>`<path d="${d}"/>${k=='head'?'':`<path d="${d}" transform="scale(-1 1)"/>`}`).join('')}</g>`).join('')}</g>`+
[[24,'Head','In bed on time',0],[82,'Chest and arms','Strength',1],[132,'Core','Ate well',0],[196,'Thighs','Strength, runs',1],[262,'Calves','Moved, runs',0]].map(([y,a,b,r])=>`<path d="M${r?`${y<100?230:216} ${y+8}H246`:`${y<60?162:y<200?152:150} ${y+8}H114`}" stroke="#9fb6d1"/><text x="${r?252:108}" y="${y+6}" text-anchor="${r?'start':'end'}">${a}</text><text class="t" x="${r?252:108}" y="${y+22}" text-anchor="${r?'start':'end'}">${b}</text>`).join('')}
const figure = v => `<svg class="man" viewBox="0 0 360 314" role="img" aria-label="Your week so far: ${[['head', 'bedtime'], ['upper', 'chest and arms'], ['core', 'eating well'], ['thigh', 'thighs'], ['calf', 'calves']].map(([k, n]) => `${n} ${Math.round(v[k] * 100)}%`).join(', ')}">${man()}</svg>`;
function fill(b) {
  cancelAnimationFrame(raf);
  const a = { ...lv }, t0 = performance.now(), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const f = t => {
    const u = still ? 1 : Math.max(0, Math.min(1, (t - t0) / 700)), e = 1 - (1 - u) ** 3;
    for (const k in b) { lv[k] = (a[k] ?? 0) + (b[k] - (a[k] ?? 0)) * e; document.querySelectorAll('.s-' + k).forEach(s => s.setAttribute('offset', lv[k])); }
    if (u < 1) raf = requestAnimationFrame(f);
  };
  f(t0);
}
