{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

/* ---------- hero: the logo as a pixel grid that a review fills in ---------- */
const STAGES = [
  { parts: [0], hue: 44, spread: 26, art: 'bolt', say: ['zip!', '#ffd23f'], step: 'Picking the tier', note: 'Risky paths go deep, docs stay light.' },
  { parts: [1], hue: 10, spread: 34, art: 'bug', say: ['caught!', '#ff8a5c'], step: 'Reading the diff', note: 'Codex first, then Grok, then Claude.' },
  { parts: [2], hue: 186, spread: 36, art: 'shield', say: ['blocked!', '#5fd4ff'], step: 'Running the security pass', note: 'It happens in every tier.' },
  { parts: [3, 4, 5, 6], hue: 308, spread: 44, art: 'ghost', say: ['nope!', '#ff7ad9'], step: 'Arguing with the findings', note: 'A different model tries to refute them.' },
  { parts: [7], hue: 112, spread: 40, art: 'star', say: ['posted!', '#8bef7f'], step: 'Posting the review', note: 'One summary, with inline comments.' },
];
const SWEEP = 1.6, GAP = 2, END = STAGES.length * GAP;
const paths = LOGO.map(d => new Path2D(d));
const BOX = 760, OX = 512 - BOX / 2, OY = 512 - BOX / 2; // logo units shown by the canvas
const CELL = 11.5, cells = [];
{
  const g = make(1, 1).getContext('2d'), half = CELL / 2;
  const inside = (p, x, y) => [[0, 0], [-half, -half], [half, -half], [-half, half], [half, half]].some(([a, b]) => g.isPointInPath(p, x + a * .8, y + b * .8));
  const stageOf = LOGO.map((_, p) => STAGES.findIndex(s => s.parts.includes(p)));
  paths.forEach((path, part) => {
    const mine = [];
    for (let j = 0; j < BOX / CELL; j++) for (let i = 0; i < BOX / CELL; i++) {
      const x = OX + (i + .5) * CELL, y = OY + (j + .5) * CELL;
      if (inside(path, x, y)) mine.push({ x, y, i, j, part, stage: stageOf[part], r: hash(i, j), a: hash(j, i) * 6.28 });
    }
    // The front climbs from the bottom; noise keeps its edge ragged.
    const ys = mine.map(c => c.y), lo = Math.min(...ys), hi = Math.max(...ys);
    for (const c of mine) c.at = (hi - c.y) / (hi - lo) * .82 + c.r * .18;
    cells.push(...mine);
  });
}
const shell = $('#shell'), tilt = $('#tilt'), dots = $$('#dots i');
let clock = still ? END + 9 : -.7, shown = null, bits = [], runs = 0;
const pointer = { x: -999, y: -999 };

function caption(k) {
  if (k === shown) return;
  shown = k;
  const s = STAGES[k];
  $('#step').textContent = s ? s.step : 'Review posted';
  $('#note').textContent = s ? s.note : 'Comments only, so merging stays your call.';
  dots.forEach((d, i) => d.style.backgroundColor = i <= k || k < 0 ? `hsl(${STAGES[i].hue} 88% 58%)` : '');
  $('#runlabel').textContent = s ? 'Reviewing' : 'Watch it again';
}
function spray(x, y, hue, n, force) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = force * (.3 + Math.random());
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * .5, hue: hue + Math.random() * 30 - 15, s: 3 + Math.random() * 6, age: 0, life: .5 + Math.random() * .8, spark: Math.random() < .2 });
  }
}
const spark = (g, x, y, r) => { g.fillRect(x - r, y - 1.6, r * 2, 3.2); g.fillRect(x - 1.6, y - r, 3.2, r * 2); g.fillRect(x - r * .4, y - r * .4, r * .8, r * .8); };

loop(shell, (g, w, h, t, dt) => {
  clock += dt;
  const active = clock < 0 ? 0 : clock < END ? Math.floor(clock / GAP) : -1;
  caption(active);
  const k = w / BOX;
  g.scale(k, k); g.translate(-OX, -OY);

  // Light from the working front.
  const s = STAGES[active], p = s ? (clock - active * GAP) / SWEEP : 2, done = clock - END;
  if (s && p > 0) {
    for (const part of s.parts) {
      const mine = cells.filter(c => c.part === part), low = Math.max(...mine.map(c => c.y)), high = Math.min(...mine.map(c => c.y));
      const x = mine.reduce((n, c) => n + c.x, 0) / mine.length, y = mix(low, high, clamp(p)), r = s.parts.length > 1 ? 105 : 165;
      const glow = g.createRadialGradient(x, y, 0, x, y, r), a = .34 * clamp(p * 5) * clamp((1.24 - p) * 5);
      glow.addColorStop(0, `hsl(${s.hue} 90% 55% / ${a})`); glow.addColorStop(1, `hsl(${s.hue} 90% 55% / 0)`);
      g.fillStyle = glow; g.fillRect(x - r, y - r, r * 2, r * 2);
      if (dt && p < 1 && Math.random() < .75) { const c = mine[Math.random() * mine.length | 0]; if (Math.abs(c.y - y) < 40) spray(c.x, c.y, s.hue, 2, 120); }
    }
  }

  // A finished review makes the turtle paddle.
  const paddle = done > 0 && done < 2.6 ? Math.sin(done * 15) * Math.sin(done / 2.6 * Math.PI) : 0;
  for (let part = 0; part < LOGO.length; part++) {
    g.save();
    if (part > 2 && part < 7) { const left = part % 2 ? -1 : 1, front = part < 5 ? 1 : -1; g.translate(512, 551); g.rotate(paddle * .07 * left * front); g.translate(-512, -551); }
    if (part === 7) g.translate(0, -Math.abs(paddle) * 13);
    const loose = [];
    g.save(); g.clip(paths[part]);
    g.fillStyle = '#1b1b1b'; g.fill(paths[part]);
    for (const c of cells) {
      if (c.part !== part) continue;
      const st = STAGES[c.stage], q = clock < c.stage * GAP ? -1 : ((clock - c.stage * GAP) / SWEEP - c.at) / .2;
      const d = Math.hypot(c.x - pointer.x, c.y - pointer.y), warm = clamp(1 - d / 85);
      const colored = q >= 1 || (clock < 0 && runs > 0 && (c.y - OY) / BOX > (clock + .55) / .4 + c.r * .1);
      if (q > 0 && q < 1) { loose.push([c, q, st]); continue; }
      g.fillStyle = colored ? lit(st.hue, st.spread, c.i, c.j, t) : unlit(c.i, c.j, t, 1.5);
      let z = CELL - 2;
      if (done > 0 && done < 1.4) { const ring = Math.abs(Math.hypot(c.x - 512, c.y - 551) - done * 420); if (ring < 46) g.fillStyle = `hsl(${st.hue} 95% ${90 - ring * .5}%)`; }
      g.fillRect(c.x - z / 2, c.y - z / 2, z, z);
      if (warm) { g.fillStyle = `rgb(255 255 255 / ${warm * .65 * (.4 + c.r * .6)})`; g.fillRect(c.x - z / 2, c.y - z / 2, z, z); }
    }
    g.restore();
    g.strokeStyle = '#ffffff24'; g.lineWidth = 2; g.stroke(paths[part]);
    // Cells at the front break loose, flash and settle.
    for (const [c, q, st] of loose) {
      const off = (1 - ease(q)) * 20 * c.r, z = CELL * (1.15 - .3 * q);
      g.save(); g.translate(c.x + Math.cos(c.a) * off, c.y + Math.sin(c.a) * off); g.rotate((1 - q) * (c.r - .5) * 1.6);
      g.fillStyle = `hsl(${st.hue + (c.r - .5) * st.spread} 95% ${mix(94, 58, q)}%)`; g.fillRect(-z / 2, -z / 2, z, z); g.restore();
    }
    g.restore();
  }

  for (const b of bits) {
    b.age += dt; b.vy += 330 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const a = clamp(1 - b.age / b.life);
    g.fillStyle = b.spark ? `rgb(255 246 205 / ${a})` : `hsl(${b.hue} 92% 60% / ${a})`;
    b.spark ? spark(g, b.x, b.y, 4 + 7 * a) : g.fillRect(b.x, b.y, b.s, b.s);
  }
  bits = bits.filter(b => b.age < b.life);

  // One character rides each stage's front (start, middle, end); one word lands clear of it.
  const RIDE = [[380, 735, 172, 551, 330, 392], [606, 700, 616, 550, 606, 400], [644, 735, 852, 551, 694, 392], [512, 640, 512, 560, 512, 480], [612, 330, 634, 250, 588, 208]];
  const SPOT = [[300, 726], [684, 716], [724, 726], [512, 706], [350, 262]];
  STAGES.forEach((st, i) => {
    const age = clock - i * GAP - .1, a = pop(age, 1.75), b = pop(age - .45, 1.35), [x0, y0, x1, y1, x2, y2] = RIDE[i], [wx, wy] = SPOT[i], q = clamp(age / SWEEP);
    const arc = (m, n, o) => (1 - q) ** 2 * m + 2 * q * (1 - q) * n + q * q * o;
    if (a.sx) stick(g, sprites[st.art], arc(x0, x1, x2), arc(y0, y1, y2), 116, a);
    if (b.sx) stick(g, word(...st.say), wx, wy, 96, { ...b, rot: b.rot - .06 });
  });
  if (still) return;
  const lean = s ? Math.sin(clamp(p) * Math.PI) : 0, x = s ? [-1, 0, 1, 0, 0][active] : 0, y = s ? [0, .4, 0, 1, -1][active] : 0;
  tilt.style.transform = `rotateY(${x * lean * 9}deg) rotateX(${-y * lean * 7}deg)`;
});
const toLogo = e => { const r = shell.getBoundingClientRect(); return [OX + (e.clientX - r.left) / r.width * BOX, OY + (e.clientY - r.top) / r.height * BOX]; };
shell.addEventListener('pointermove', e => { [pointer.x, pointer.y] = toLogo(e); });
shell.addEventListener('pointerleave', () => { pointer.x = -999; });
shell.addEventListener('pointerdown', e => { if (!still) spray(...toLogo(e), Math.random() * 360, 26, 260); });
$('#run').addEventListener('click', () => {
  if (still) return;
  if (clock > END) { runs++; clock = -.55; } // drain first, then fill again
  if (matchMedia('(max-width: 820px)').matches) $('.shell').scrollIntoView({ block: 'center', behavior: 'smooth' });
});

/* ---------- feature scenes ---------- */
const COLS = 60;
function field(g, w, h, color) {
  const c = w / COLS, rows = Math.ceil(h / c);
  for (let y = 0; y < rows; y++) for (let x = 0; x < COLS; x++) { g.fillStyle = color(x, y, rows); g.fillRect(x * c + .5, y * c + .5, c - 1, c - 1); }
  return c;
}
const label = (g, text, x, y, size, color = '#f2f2f2', align = 'left') => { g.font = `550 ${size}px Onest, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, x, y); };
const DIGITS = { 1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.', 2: '.###. #...# ....# ...#. ..#.. .#... #####', 3: '.###. #...# ....# ..##. ....# #...# .###.' };
for (const d in DIGITS) DIGITS[d] = DIGITS[d].split(' ');

const SCENES = {
  // Three meters; the first two drain and hand over.
  fallback(g, w, h, t, amb) {
    const T = 3, at = t % (T * 3.4), names = ['Codex', 'Grok', 'Claude'], hues = [168, 210, 24];
    const left = i => i < 2 ? clamp(1 - (at - i * T) / (T - .35)) : 1 - .35 * clamp((at - 2 * T) / T);
    const now = left(0) > 0 ? 0 : left(1) > 0 ? 1 : 2, size = Math.max(13, w * .029);
    const c = w / COLS, rows = Math.ceil(h / c), tall = 5, top = i => Math.round(rows * (.17 + i * .29));
    for (let i = 0; i < 3; i++) {
      const y0 = top(i), full = left(i);
      for (let y = 0; y < tall; y++) for (let x = 0; x < 52; x++) {
        const edge = full - (x + hash(x, y) * 2.4) / 54, on = edge > 0;
        g.fillStyle = on ? (i === now && edge < .035 ? '#fff' : lit(hues[i], 26, x, y + i * 9, i === now ? t : 0)) : unlit(x, y + i * 7, amb);
        g.globalAlpha = on && i > now ? .5 : 1;
        g.fillRect((x + 4) * c + .5, (y0 + y) * c + .5, c - 1, c - 1);
      }
      g.globalAlpha = 1;
      const y = (y0 - 2.1) * c;
      label(g, names[i], 4 * c, y, size, i === now ? '#f2f2f2' : '#a3a3a3');
      label(g, i < now ? 'limit reached' : i === now ? 'reviewing' : 'standing by', 56 * c, y, size, i === now ? '#f2f2f2' : '#a3a3a3', 'right');
    }
    for (const i of [1, 2]) { const age = at - (i * T - .35); stick(g, word('next!', '#ffd23f'), w * .5, (top(i) + 1) * c, h * .24, pop(age, 1.1)); }
  },
  // A beam checks five findings; two turn out to be ghosts.
  verify(g, w, h, t, amb) {
    const at = t % 7.5, beam = clamp((at - .5) / 4) * 1.16 - .08, real = [1, 0, 1, 1, 0], away = clamp((at - 6.9) / .5);
    field(g, w, h, (x, y) => {
      const d = beam - x / COLS;
      if (d > 0 && d < .13 && at < 4.7) return `hsl(265 90% ${mix(76, 12, d / .13)}%)`;
return unlit(x, y, amb, .8);
    });
    label(g, 'checked by another model', clamp(beam, .3, .7) * w, h * .1, Math.max(13, w * .027), '#e9deff', 'center');
    real.forEach((ok, i) => {
      const x = (i + .5) / 5 * w, y = h * .5, hit = at - .5 - ((i + .5) / 5 + .08) / 1.16 * 4, s = 1 - away;
      if (hit < 0) return stick(g, sprites.bug, x, y + Math.sin(t * 4 + i) * 3, h * .27, { rot: Math.sin(t * 9 + i * 2) * .05 });
      label(g, ok ? 'confirmed' : 'dropped', x, h * .84, Math.max(12, w * .025), ok ? '#ffab5c' : '#9a9a9a', 'center');
      if (ok) return stick(g, sprites.bug, x, y - Math.abs(Math.sin(clamp(hit * 2.4) * Math.PI)) * h * .13, h * .27, { sx: s, sy: s });
      stick(g, sprites.ghost, x, y - Math.min(hit, 1.2) * h * .1, h * .27, { alpha: Math.max(.28 * (1 - away), clamp(1.7 - hit)), rot: Math.sin(hit * 5) * .12 });
      stick(g, word('nope!', '#ff7ad9'), x, h * .63, h * .18, pop(hit - .1, 1.2));
    });
  },
  followup(g, w, h, t, amb) {
    const at = t % 7, hues = [112, 46, 190];
    const c = field(g, w, h, (x, y) => {
      const n = Math.floor(x / 20), px = Math.floor((x % 20 - 2) / 3), py = Math.floor((y - 5) / 3);
      const on = x % 20 >= 2 && DIGITS[[3, 1, 2][n]][py]?.[px] === '#' && y >= 5;
      if (!on) return unlit(x, y, amb, .8);
      const q = (at - .3 - n * .55) * 1.7 - (25 - y) / 21 - hash(x, y) * .25, out = (at - 6.4) * 3 - hash(y, x);
      return q < 0 || out > 0 ? unlit(x, y, amb, 1.6) : q < .22 ? '#fff' : lit(hues[n], 32, x, y, amb);
    });
    ['fixed', 'still open', 'new'].forEach((s, i) => label(g, s, (i * 20 + 9.5) * c, 29.6 * c, Math.max(14, w * .034), '#f2f2f2', 'center'));
  },
  // A large shield; stray red pixels burst on its edge.
  security(g, w, h, t, amb) {
    const cx = 29.5, inside = (x, y) => { const dx = Math.abs(x - cx), v = y - 3; return v >= 0 && v < 28 && dx < (v < 4 ? 4 + v * 2.4 : v < 13 ? 12.4 : 12.4 * (1 - ((v - 13) / 15) ** 1.7)); };
    const ring = (t * 11) % 46, c = w / COLS;
    field(g, w, h, (x, y) => {
      if (!inside(x, y)) return unlit(x, y, amb, .7);
      const eye = y > 11 && y < 17 && Math.abs(Math.abs(x - cx) - 5) < 1.6;
      if (eye && amb % 4 > .16) return y < 13 && x < cx + (x > cx ? 5 : -5) ? '#fff' : '#0b1522';
      const mouth = Math.abs(y - (21 - ((x - cx) / 3.2) ** 2)) < .8 && Math.abs(x - cx) < 4;
      if (mouth) return '#0b1522';
      const d = Math.abs(Math.hypot(x - cx, y - 15) - ring);
      return d < 1.4 && !(Math.abs(x - cx) < 9 && y > 9 && y < 24) ? 'hsl(192 95% 78%)' : lit(196, 34, x, y, amb);
    });
    g.globalAlpha = clamp(Math.min(t % 4.8, 4.8 - t % 4.8) * 2.5);
    for (let i = 0; i < 6; i++) {
      const T = 2.4, q = ((t + i * .4) % T) / T, n = Math.floor((t + i * .4) / T), side = i % 2 ? 1 : -1, y = mix(5, 25, hash(i, n)), edge = cx + side * (y < 16 ? 13 : 9.5), from = side > 0 ? 62 : -3;
      if (q < .6) { const x = mix(from, edge, (q / .6) ** 1.6); for (let k = 0; k < 5; k++) { g.fillStyle = `hsl(${4 + k * 7} 95% 58% / ${1 - k * .2})`; g.fillRect((x + side * k * 1.4) * c, y * c, c * 1.5, c * 1.5); } }
      else for (let k = 0; k < 9; k++) { const b = (q - .6) / .4, a = k / 9 * 6.28; g.fillStyle = `hsl(${10 + k * 5} 95% 62% / ${1 - b})`; g.fillRect((edge + side * b * 5 + Math.cos(a) * b * 6) * c, (y + Math.sin(a) * b * 6 + b * b * 5) * c, c, c); }
    }
    g.globalAlpha = 1;
  },
  // A turtle carrying its house past four kinds of runner.
  runners(g, w, h, t, amb) {
    const speed = 5, pan = t * speed, c = w / COLS, floor = 25;
    field(g, w, h, (x, y) => {
      const gx = x + Math.floor(pan), hill = 19 - 6 * noise((x + Math.floor(pan * .35)) / 9, 3) - 3 * noise(gx / 4, 8);
      if (y >= floor) return y === floor ? lit(104, 30, gx, y, 0) : `hsl(${28 + 14 * hash(gx, y)} 42% ${12 + 11 * hash(y, gx)}%)`;
      return y > hill ? `hsl(${196 + 20 * hash(gx, 2)} 46% ${10 + 9 * hash(x + Math.floor(pan * .35), y)}%)` : hash(x + 60 * y, y) > .985 ? `rgb(255 255 255 / ${.2 + .6 * twinkle(x, y, amb)})` : '#0d0d0f';
    });
    const names = ['ubuntu-latest', 'your Mac', 'a Linux box', 'a VPS'], gap = 34;
    for (let n = Math.floor((pan - 20) / gap); n < (pan + 80) / gap; n++) {
      const x = (n * gap + 8 - pan) * c, name = names[(n % 4 + 4) % 4], size = Math.max(13, w * .03);
      g.font = `550 ${size}px Onest, sans-serif`;
      const wide = g.measureText(name).width + size * 1.5;
      g.fillStyle = '#8a5a34'; g.fillRect(x - c * .7, 9 * c, c * 1.4, (floor - 9) * c);
      g.fillStyle = '#f3e2c0'; g.fillRect(x - wide / 2, 5.5 * c, wide, size * 2);
      label(g, name, x, 5.5 * c + size * 1.02, size, '#2a1c10', 'center');
    }
    const step = Math.floor(t * 4) % 2;
    stick(g, sprites[step ? 'walkB' : 'walkA'], w * .4, (floor + .5) * c - h * .185 - step * 2, h * .42);
  },
  // A branch passes the review and merges without stopping.
  merge(g, w, h, t, amb) {
    const at = t % 6.5, head = at / 4 * 74, mainY = 24, topY = 13;
    const lane = x => x < 10 || x > 48 ? mainY : x < 18 ? mix(mainY, topY, (x - 10) / 8) : x < 40 ? topY : mix(topY, mainY, (x - 40) / 8);
    const dot = (x, y, a, b) => Math.hypot(x - a, y - b) < 2.7;
    const c = field(g, w, h, (x, y) => {
      const br = Math.abs(y - lane(x)) < 1.2 && x >= 9 && x <= 49, mn = Math.abs(y - mainY) < 1.2;
      const node = dot(x, y, 10, mainY) || dot(x, y, 22, topY) || dot(x, y, 36, topY) || dot(x, y, 48, mainY);
      if (!br && !mn && !node) return unlit(x, y, amb, .7);
      const q = head - x, merged = x >= 47;
      if (q < 0) return `hsl(0 0% ${24 + 12 * hash(x, y)}%)`;
      if (q < 3) return '#fff';
      return merged ? lit(112, 36, x, y, amb) : br || (node && y < 20) ? lit(286, 40, x, y, amb) : lit(200, 20, x, y, amb);
    });
    const bump = pop(at - 1.15, 4.6);
    stick(g, sprites[t % 3.4 < .14 ? 'blink' : 'face'], 29 * c, 9.3 * c, h * .32, bump.sx ? bump : { sx: 0 });
    const words = pop(at - 1.5, 4.2);
    if (words.sx) {
      const size = Math.max(13, w * .028), text = '2 minors, your call';
      g.font = `550 ${size}px Onest, sans-serif`;
      const wide = g.measureText(text).width + size * 1.8;
      g.save(); g.translate(34.6 * c, 5 * c); g.scale(words.sx, words.sy);
      g.fillStyle = '#f2f2f2'; g.beginPath(); g.roundRect(0, -size, wide, size * 2, size * .6); g.fill();
      label(g, text, size * .9, size * .06, size, '#111'); g.restore();
    }
    stick(g, word('merged!', '#8bef7f'), 47 * c, 29.6 * c, h * .2, pop(at - 2.75, 3));
  },
  // The turtle on guard, beside the security list.
  guard(g, w, h, t, amb) {
    const c = 11, bob = Math.sin(amb * 1.6) * 4, size = Math.min(h * .74, w * .56);
    for (let y = 0; y < h / c; y++) for (let x = 0; x < w / c; x++) {
      const d = Math.hypot(x * c - w * .5, (y * c - h * .52) * 1.15) / (Math.min(w, h * 1.5) * .5), k = clamp(1.15 - d) * 1.5;
      if (hash(x, y) > k) continue;
      g.globalAlpha = clamp(k); g.fillStyle = d < .82 + .1 * Math.sin(amb + x * .3) ? lit(196, 40, x, y, amb) : unlit(x, y, amb, 2);
      g.fillRect(x * c, y * c, c - 2, c - 2);
    }
    g.globalAlpha = 1;
    stick(g, sprites[amb % 3.8 < .14 ? 'blink' : 'face'], w * .46, h * .48 + bob, size);
    stick(g, sprites.shield, w * .46 + size * .56, h * .62 + bob * .4, size * .62, { rot: .08 });
  },
};
// Cards take turns: one plays a full pass from its resting frame while the rest hold still.
const REST = { fallback: 4.6, verify: 5.6, followup: 5, security: 0, runners: 1, merge: 4.6 };
const PASS = { fallback: 10.2, verify: 7.5, followup: 7, security: 4.8, runners: 8, merge: 6.5 };
const cards = $$('article canvas').map(canvas => ({ canvas, name: canvas.dataset.scene, left: 0, played: 0, seen: false }));
let turn = null;
const begin = card => { if (turn) turn.next = card; else { turn = card; card.left = PASS[card.name]; card.played = performance.now(); } };
for (const card of cards) {
  const { canvas, name } = card;
  canvas.setAttribute('aria-hidden', 'true');
  loop(canvas, (g, w, h, t) => SCENES[name](g, w, h, t, still ? 1 : performance.now() / 1000), still && name === 'security' ? 1.2 : REST[name], dt => {
    if (turn !== card) return false;
    card.left -= dt;
    if (card.left <= 0) { const next = card.next; card.next = turn = null; if (next) begin(next); }
    return true;
  });
  if (still) continue;
  new IntersectionObserver(([e]) => { card.seen = e.isIntersecting; if (!card.seen && turn === card) turn = null; }, { threshold: .7 }).observe(canvas);
  canvas.parentElement.addEventListener('pointerenter', () => { if (turn !== card) begin(card); });
}
if (!still) setInterval(() => { if (!turn) { const next = cards.filter(c => c.seen).sort((a, b) => a.played - b.played)[0]; if (next) begin(next); } }, 350);
loop($('#guard'), (g, w, h, t) => SCENES.guard(g, w, h, t, t), 1);

/* ---------- tier race: each turtle walks as far as its review takes ---------- */
const lanes = $$('.lane');
let gun = still ? -99 : Infinity; // seconds; set when the race scrolls into view
const secs = () => performance.now() / 1000;
for (const [n, lane] of lanes.entries()) {
  const lo = +lane.dataset.min, hi = +lane.dataset.max, hue = +lane.dataset.hue, canvas = lane.querySelector('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  loop(canvas, (g, w, h, t) => {
    const c = 9, cols = Math.floor(w / c), size = h * .66, run = Math.max(0, (still ? 99 : secs() - gun) * 1.15), min = Math.min(hi, run), room = cols - Math.ceil(size * 2 / c);
    const col = m => m / 6 * room;
    for (let y = 0; y < 3; y++) for (let x = 0; x < cols; x++) {
      const on = x < col(min) + (min > 0 ? 2 : 0), sure = x <= col(lo);
      g.fillStyle = !on ? unlit(x, y + n * 5, t) : sure || hash(x, y) > .42 ? lit(hue, 28, x, y, t) : unlit(x, y, t, 2);
      g.fillRect(x * c, h - 27 + y * c, c - 1.5, c - 1.5);
    }
    const walking = min < hi && min > 0, step = walking && Math.floor(t * 9) % 2, hop = run - hi, x = col(min) * c + size * .85;
    stick(g, sprites[step ? 'walkB' : 'walkA'], x, h - 27 - size / 2 + 5 - (hop > 0 && hop < .5 ? Math.sin(hop * 6.28) * 9 : step * 2), size);
  });
}
const race = () => { gun = secs() + .15; };
if (!still) new IntersectionObserver(([e], me) => { if (e.isIntersecting) { race(); me.disconnect(); } }, { threshold: .45 }).observe($('#race'));
$('#again').addEventListener('click', race);
if (still) $('#again').remove();

/* ---------- PR #17's findings ---------- */
const FOUND = [
  ['Malformed bundle entries crash parsing', 'codeturtle/credentials.py, line 137', 'A versioned secret with a nonempty string or list for codex or grok passes the outer JSON check, then .get raises AttributeError. The action fails before it can report the bad login through provider health. Validate each entry’s type before reading its fields.'],
  ['Remove the login folder when writing it fails', 'codeturtle/credentials.py, line 188', 'If writing a later login fails after an earlier auth.json was created, Job.create raises before cleanup is registered. The partial folder, including an access token, remains on the runner. Remove root if _write raises.'],
  ['Verify secret write access before rotating a login', 'codeturtle/credentials.py, line 443', 'If the fleet token lacks Secrets write permission, refresh(login) can consume a rotating refresh token before set_secret fails to save its replacement. The stored login then contains a spent token, and later refreshes fail until someone reseeds it. Verify write access to the source secret before calling the provider refresh.'],
  ['Report an invalid CLI override as an override failure', 'codeturtle/health.py, line 57', 'When CODETURTLE_CODEX_BIN points to a missing executable and pinned mode is enabled, this branch says the pinned install failed and suggests setting an override that is already set. Check for an explicit override first and tell the user to correct or remove its path.'],
  ['Filesystem errors during CLI installation bypass the health check', 'codeturtle/tools.py, line 175', 'A permission error or full disk while creating the lock, download directory, or executable raises OSError rather than ToolError. find_bin only converts ToolError to MissingCLI, so the review can abort instead of reporting an unavailable provider. Convert installation filesystem errors to ToolError.'],
  ['Checksum tests bypass the real download hashing code', 'tests/test_tools.py, line 41', 'The download stub writes bytes and returns a precomputed digest, so a broken _download hash calculation would still pass these tests while every fresh CLI install fails its pin check. Mock urlopen and exercise _download’s byte stream and digest calculation.'],
];
const art = Object.fromEntries(['bug', 'face', 'blink'].map(n => [n, sprites[n].toDataURL()]));
$('#findings').innerHTML = FOUND.map(([title, where, text], i) => `<details name="finding"${i ? '' : ' open'}><summary><img src="${art.bug}" alt="">${title}</summary><p>${text}</p><p>Minor, ${where}</p></details>`).join('');

/* ---------- the turtle that peeks, blinks and ducks ---------- */
for (const el of $$('[data-duck]')) {
  const img = Object.assign(new Image(), { src: art.face, alt: '' });
  el.append(img);
  if (still) continue;
  const blink = () => { img.src = art.blink; setTimeout(() => img.src = art.face, 130); setTimeout(blink, 2200 + Math.random() * 3600); };
  setTimeout(blink, 1500 + Math.random() * 2000);
  let up;
  el.addEventListener('pointerdown', () => { el.classList.add('ducked'); clearTimeout(up); up = setTimeout(() => el.classList.remove('ducked'), 700); });
}

/* ---------- footer walk ---------- */
loop($('#walk'), (g, w, h, t) => {
  const c = 10, cols = Math.ceil(w / c), size = 62, x = w * .5 + (still ? 0 : ((t * 26 + w * .5) % (w + 160)) - 80 - w * .5), step = Math.floor(t * 5) % 2;
  for (let y = 0; y < 5; y++) for (let i = 0; i < cols; i++) {
    const near = clamp(1 - Math.abs(i * c - x) / 170);
    g.fillStyle = near > hash(i, y) * .9 + y * .06 ? lit(112, 44, i, y, t) : unlit(i, y, t, 1.2);
    g.fillRect(i * c, h - 50 + y * c, c - 1.5, c - 1.5);
  }
  stick(g, sprites[step ? 'walkB' : 'walkA'], x, h - 50 - size / 2 + 5 - step * 2, size);
});

/* ---------- copy ---------- */
for (const b of $$('.cmd button')) {
  b.setAttribute('aria-live', 'polite');
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.parentElement.querySelector('code').textContent); b.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(b.parentElement.querySelector('code')); b.textContent = 'Selected'; }
    setTimeout(() => b.textContent = 'Copy', 1600);
  });
}
document.fonts.load('84px "Lilita One"').catch(() => {});
}
