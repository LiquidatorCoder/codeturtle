// Pixel toolkit: the logo's outline, sticker sprites, and a canvas loop that only runs on screen.
const LOGO = [
  'M376 425Q400 412 418 424Q431 433 431 452V466Q431 482 418 491L318 548Q314 551 318 554L418 610Q431 619 431 635V650Q431 684 398 684Q386 684 376 678L258 609Q232 592 232 564V538Q232 508 258 492Z',
  'M472 411A40 40 0 0 1 552 411V692A40 40 0 0 1 472 692Z',
  'M648 425Q624 412 606 424Q593 433 593 452V466Q593 482 606 491L706 548Q710 551 706 554L606 610Q593 619 593 635V650Q593 684 626 684Q638 684 648 678L766 609Q792 592 792 564V538Q792 508 766 492Z',
  'M285 431V375A58 58 0 0 1 372 323L422 353Z',
  'M739 431V375A58 58 0 0 0 652 323L602 353Z',
  'M285 671V727A58 58 0 0 0 372 779L422 749Z',
  'M739 671V727A58 58 0 0 1 652 779L602 749Z',
  'M458 334V292A54 54 0 0 1 566 292V334Q512 296 458 334Z',
];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const ease = k => 1 - (1 - clamp(k)) ** 3;
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
// Smooth noise, so bright cells gather in patches that drift.
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
};
const twinkle = (x, y, t) => .5 + .5 * Math.sin(t * (1 + hash(y, x) * 2.4) + hash(x, y) * 40);
const lit = (hue, spread, x, y, t) =>
  `hsl(${(hue + (hash(x + 9, y) - .5) * spread).toFixed(0)} 88% ${(27 + 24 * hash(y, x + 3) + 14 * twinkle(x, y, t)).toFixed(0)}%)`;
const unlit = (x, y, t, gain = 1) =>
  `hsl(0 0% ${(7 + gain * (7 * hash(x, y) + 22 * noise(x / 4 + t * .12, y / 4) ** 3)).toFixed(1)}%)`;

// '#' is the body colour, shaded by its own edges; other letters come from the palette.
const ART = {
  bug: ['#ff5a4d', `
...k........k...
....k......k....
......kkkk......
....kkkkkkkk....
...kkwwkkwwkk...
k..kkwkkkkwkk..k
.k.##kkkkkk##.k.
..#####kk#####..
.###kk#kk#kk###.
k###kk#kk#kk###k
.######kk######.
.##kk##kk##kk##.
k##kk##kk##kk##k
.k#####kk#####k.
...####kk####...
.....##kk##.....`],
  shield: ['#38bdf8', `
......##......
.....####.....
.############.
##############
##kk######kk##
##kk######kk##
##kk######kk##
##############
####k####k####
.####kkkk####.
.############.
..##########..
...########...
.....####.....
......##......`],
  bolt: ['#ffd23f', `
......#######
.....#######.
.....######..
....######...
....#########
...#wk##wk##.
...#kk##kk#..
..#########..
.....#kk##...
.....####....
....####.....
....###......
...##........
...#.........`],
  ghost: ['#a9d8ff', `
....######....
..##########..
.############.
.##kk####kk##.
.##kk####kk##.
##############
######kk######
######kk######
##############
##############
##############
##.###..###.##
#...#....#...#`],
  star: ['#ffcf33', `
.......#.......
......###......
......###......
.....#####.....
###############
.#############.
..###k###k###..
...##k###k##...
...#########...
..####mmm####..
..#####m#####..
.#####...#####.
.###.......###.`],
  heart: ['#ff6fae', `
..###....###..
.#####..#####.
##############
##############
###kk####kk###
###wk####wk###
##############
.####mmmm####.
..####mm####..
...########...
....######....
.....####.....
......##......`],
  face: ['#7fe36f', `
.....ssssssssss.....
...ssssdssssdssss...
..sssdsssssssssdss..
.ssss##########ssss.
.sss############sss.
ssd##wk######wk##dss
sss##kk######kk##sss
ssd##kk######kk##dss
sss##############sss
.ss#pp#k####k#pp#ss.
.sss####kkkk####sss.
..sss##########sss..
####..########..####
####............####`],
  walkA: ['#7fe36f', `
.......sssssss..........
.....sssdsssdsss........
....ssdsssdsssdss.......
...sssssdsssdsssss.####.
..ssdsssssdsssssds######
..sssssdsssssdssss##k###
.ssdsssssdsssssdss######
.eeeeeeeeeeeeeeeee#kkk#.
##eeeeeeeeeeeeeee#####..
..####.......####.......
..###.........###.......`],
};
ART.blink = [ART.face[0], ART.face[1].replace('ssd##wk######wk##dss', 'ssd##############dss').replace('sss##kk######kk##sss', 'sss##############sss')];
ART.walkB = [ART.walkA[0], ART.walkA[1].replace('..####.......####.......\n..###.........###.......', '....####...####.........\n.....###...###..........')];
const INK = { k: '#17131f', w: '#fff', m: '#d8395b', p: '#ffb1a6', s: '#2f9e6e', d: '#1d6f55', e: '#f3d98b' };

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map(s => { const c = n >> s & 255; return Math.round(k > 0 ? mix(c, 255, k) : c * (1 + k)); })})`;
};
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const sprites = {};
for (const name in ART) {
  const [base, art] = ART[name], rows = art.trim().split('\n'), P = 8, W = Math.max(...rows.map(r => r.length)), H = rows.length;
  const at = (x, y) => (rows[y]?.[x] ?? '.') !== '.';
  const near = (x, y, r) => { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.abs(i) + Math.abs(j) <= r + (r > 1) && at(x + i, y + j)) return true; return false; };
  const c = make((W + 4) * P, (H + 4) * P), g = c.getContext('2d');
  for (let y = -2; y < H + 2; y++) for (let x = -2; x < W + 2; x++) {
    const ch = rows[y]?.[x] ?? '.';
    if (ch === '.') {
      if (near(x, y, 1)) g.fillStyle = INK.k; else if (near(x, y, 2)) g.fillStyle = '#fff'; else continue;
    } else if (ch === '#') {
      g.fillStyle = !at(x, y - 1) || !at(x - 1, y) ? shade(base, .45) : !at(x, y + 1) || !at(x + 1, y) ? shade(base, -.24) : base;
    } else g.fillStyle = INK[ch];
    g.fillRect((x + 2) * P, (y + 2) * P, P, P);
  }
  sprites[name] = c;
}

// Comic word stickers: one fill, a dark keyline, a white border.
const words = {};
function word(text, color) {
  if (words[text]) return words[text];
  const c = make(10, 10), g = c.getContext('2d'), font = '84px "Lilita One", Impact, sans-serif';
  g.font = font;
  c.width = g.measureText(text).width + 90; c.height = 150;
  g.font = font; g.lineJoin = 'round'; g.textBaseline = 'middle';
  g.transform(1, -.07, -.12, 1, 22, 8);
  for (const [style, width, dy] of [['#fff', 34, 3], [INK.k, 22, 3]]) { g.strokeStyle = style; g.lineWidth = width; g.strokeText(text, 32, 72 + dy); }
  g.fillStyle = shade(color, -.3); g.fillText(text, 32, 77);
  g.fillStyle = color; g.fillText(text, 32, 72);
  if (document.fonts.check(font)) words[text] = c;
  return c;
}

// Draws an image centred on x, y at a given height.
function stick(g, img, x, y, h, { rot = 0, sx = 1, sy = 1, alpha = 1 } = {}) {
  if (sx <= 0 || sy <= 0 || alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(sx, sy);
  const w = h * img.width / img.height;
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
}
// Scale for a sticker that pops in, wobbles, and leaves. Age and life are in seconds.
function pop(age, life) {
  if (age < 0 || age > life) return { sx: 0, sy: 0, rot: 0 };
  const s = 1 - Math.exp(-9 * age) * Math.cos(17 * age), out = clamp((life - age) / .16), w = Math.exp(-5 * age) * Math.sin(26 * age) * .22;
  return { sx: s * out * (1 + w), sy: s * out * (1 - w), rot: Math.sin(age * 5) * .08 };
}

// One loop per canvas, paused off screen; `clock(dt)` can supply the time. With reduced motion it draws the frame at `rest` seconds.
function loop(canvas, draw, rest = 0, clock = null) {
  const g = canvas.getContext('2d'); let w = 0, h = 0, on = false, last = 0, t = clock ? rest : 0, id = 0;
  const paint = dt => { g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h, t, dt); };
  const tick = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; t = clock ? clock(dt) : t + dt; if (w) paint(dt); id = on ? requestAnimationFrame(tick) : 0; };
  new ResizeObserver(() => {
    w = canvas.clientWidth; h = canvas.clientHeight; if (!w || !h) return;
    const d = Math.min(2, devicePixelRatio || 1); canvas.width = w * d; canvas.height = h * d;
    if (still) t = rest; paint(0);
  }).observe(canvas);
  if (still) { document.fonts.ready.then(() => w && paint(0)); return; }
  new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    if (on && !id) { last = performance.now(); id = requestAnimationFrame(tick); }
  }, { rootMargin: '60px' }).observe(canvas);
}
