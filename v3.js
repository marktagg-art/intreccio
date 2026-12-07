// Entangled Vectors III: entanglement, blueshift, strange loops, superposition.
//
// Superposition (new in v3): about a fifth of the pairs are drawn as outlines, an
//   edge with nothing yet decided inside. When a measurement reaches an outlined
//   pair, it fills in (collapses), and the superposition passes to some filled pair
//   elsewhere, which empties to an outline. The number of outlines stays constant,
//   but which shapes they are keeps moving around the composition.
//
// Mirror symmetry: as in v1, every unit is drawn twice across the vertical axis.
// Entanglement: units come in pairs placed far apart. Partners spin in opposite
//   directions and move in depth in opposite directions: when one approaches, the
//   other recedes. When either one crosses the centre line (meeting its own mirror
//   twin), or at random, the pair is "measured": both flip at once, however far
//   apart they are, and both flash gold. Fine gold threads join partners.
// Blueshift: units move in depth (z). Those approaching you are blue; those
//   receding drift toward rose (redshift). Most of them approach, so blue dominates.
// Strange loop: a unit that passes the nearest plane reappears at the farthest one,
//   and the reverse. The whole image also feeds back into itself, shrinking toward
//   the vanishing point and reddening with each generation, so what you saw a moment
//   ago recedes into the centre of what you see now.
// Unlike partners: a pair joins two different shapes at different sizes, and in
//   some pairs one partner is never drawn, like a leaf and its wind: you see only
//   the thread, and the turns it causes.
// Nesting: each unit carries its partner inside it, smaller and counter-rotating,
//   which carries the first inside it, and so on down to a single gold speck.
// The moment before: a thread brightens as either partner nears the centre line.
//   Crossing sends a gold message along the thread; when it arrives both flip, and
//   the one receiving it changes direction.

const CONFIG = {
  blue: '#002FA7',
  gold: '#C9A227',
  rose: '#E8909F',
  ground: '#000f3a',     // the blue pushed toward black, a shade lighter than v2's #000c2e (same hue)

  // Partnered pairs [a, b]. A single file is partnered with some other shape at random.
  // [a, null] gives a an invisible partner, never drawn: only its thread shows.
  // Pairs follow quark generations: up/down, charm/strange, beauty/truth
  // (bottom and top, by their older names).
  units: [
    ['units/up.svg', 'units/down.svg'],
    ['units/charm.svg', 'units/strange.svg'],
    ['units/beauty.svg', 'units/truth.svg'],
  ],

  pairs: 60,             // entangled pairs; each unit is also drawn mirrored
  size: 150,             // unit size in px at depth 1 (1000px-tall window)
  depth: [0.25, 4],      // nearest / farthest depth: crossing one loops to the other
  approach: 0.003,       // average pull toward the viewer (sets how much is blueshifted)
  zWander: 0.012,        // how strongly the current pushes pairs in and out
  opacity: 0.85,

  speed: 0.7,            // drift through the current, as in v1
  fieldScale: 0.0016,
  fieldDrift: 0.00006,
  turn: 0.025,
  spin: 0.003,

  echo: 0.86,            // feedback persistence per frame at 60fps (0 = off)
  echoScale: 0.99,       // each echo generation shrinks toward the vanishing point
  redshift: 0.05,        // each echo generation drifts this much toward rose

  measureRate: 0.0008,   // chance per frame that a pair is measured at random
  gildTime: 80,          // frames a measured pair stays gilded
  threads: 0.14,         // opacity of the gold threads between partners

  nestScale: 0.42,       // each inner shape's size relative to its container (0 = no nesting)
  nestMin: 2.5,          // px: nesting stops at a gold speck about this small
  messageFrames: 30,     // frames the gold message takes to reach the partner (0 = instant)
  desire: 0.35,          // how much a thread brightens as a partner nears the centre line

  superposed: 0.2,       // share of pairs drawn as outlines at any moment
  collapseFrames: 45,    // frames an outline takes to fill in, or a filled shape to empty
  outlineWidth: 0.016,   // outline weight as a fraction of unit size (kept within 1–3.5px)
};

// ---------- utilities ----------

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixRGB = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(rand) {
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const p = new Uint8Array(512).map((_, i) => perm[i & 255]);
  const val = new Float32Array(256).map(() => rand() * 2 - 1);
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
    const h = (i, j, k) => val[p[p[p[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]];
    return lerp(
      lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
      lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v),
      w
    );
  };
}

// ---------- loading SVG units (same as v1) ----------

function toPathData(el) {
  const n = a => parseFloat(el.getAttribute(a)) || 0;
  switch (el.localName) {
    case 'path': return el.getAttribute('d');
    case 'polygon': return 'M' + el.getAttribute('points') + 'Z';
    case 'polyline': return 'M' + el.getAttribute('points');
    case 'rect': return `M${n('x')} ${n('y')}h${n('width')}v${n('height')}h${-n('width')}Z`;
    case 'circle': {
      const r = n('r');
      return `M${n('cx') - r} ${n('cy')}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
    }
    case 'ellipse': {
      const rx = n('rx'), ry = n('ry');
      return `M${n('cx') - rx} ${n('cy')}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
    }
  }
  return null;
}

function transformOf(el, root) {
  let m = new DOMMatrix();
  for (let node = el; node && node !== root; node = node.parentNode) {
    const t = node.transform?.baseVal?.consolidate?.();
    if (t) {
      const a = t.matrix;
      m = new DOMMatrix([a.a, a.b, a.c, a.d, a.e, a.f]).multiply(m);
    }
  }
  return m;
}

async function loadUnit(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const svg = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement;
  if (svg.localName !== 'svg') throw new Error(`${url}: not an SVG`);
  let vb = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  if (!vb || vb.length !== 4) {
    vb = [0, 0, parseFloat(svg.getAttribute('width')) || 100, parseFloat(svg.getAttribute('height')) || 100];
  }
  const [vx, vy, vw, vh] = vb;
  const k = 1 / Math.max(vw, vh);
  const base = new DOMMatrix().scale(k, k).translate(-(vx + vw / 2), -(vy + vh / 2));
  const path = new Path2D();
  let evenodd = false;
  for (const el of svg.querySelectorAll('path, polygon, polyline, rect, circle, ellipse')) {
    if (el.closest('defs, clipPath, mask, symbol')) continue;
    const d = toPathData(el);
    if (!d) continue;
    path.addPath(new Path2D(d), base.multiply(transformOf(el, svg)));
    if (el.closest('[fill-rule="evenodd"]') || /fill-rule:\s*evenodd/.test(el.getAttribute('style') || '')) evenodd = true;
  }
  return { url, path, rule: evenodd ? 'evenodd' : 'nonzero' };
}

// ---------- the piece ----------

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const hint = document.getElementById('hint');
const BLUE = rgb(CONFIG.blue), ROSE = rgb(CONFIG.rose);

// Two offscreen layers that take turns holding the echoes.
let echoA = document.createElement('canvas'), echoB = document.createElement('canvas');

let W = 0, H = 0, dpr = 1, view = 1;
let specs = [], agents = [], pairs = [], noise, seed;
let time = 0, last = performance.now(), lastDt = 1, paused = false, echoOn = true;

function resize() {
  dpr = window.devicePixelRatio || 1;
  W = window.innerWidth; H = window.innerHeight;
  for (const c of [canvas, echoA, echoB]) {
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  }
  view = Math.min(W, H) / 1000;
}

function readSeed() {
  const m = location.hash.match(/seed=(\d+)/);
  return m ? Number(m[1]) : Math.floor(Math.random() * 1e6);
}

function build() {
  const rand = mulberry32(seed);
  noise = makeNoise(rand);
  const [near, far] = CONFIG.depth;
  agents = []; pairs = [];
  const all = [...new Set(specs.flatMap(s => s.slice(0, 2)))];
  for (let i = 0; i < CONFIG.pairs; i++) {
    let [ua, ub, ghost] = specs[Math.floor(rand() * specs.length)];
    // A single shape is partnered with a different one: unlike things, entangled.
    if (ua === ub && !ghost && all.length > 1) while (ub === ua) ub = all[Math.floor(rand() * all.length)];
    const spin = rand() < 0.5 ? -1 : 1;
    const pol = rand() < 0.5 ? -1 : 1;
    const make = (unit, k) => {
      const scale = lerp(0.35, 1.4, rand() ** 1.5);
      const x = (rand() - 0.5) * W * 1.3;
      return {
        unit, x, y: (rand() - 0.5) * H * 1.3,
        z: near * Math.pow(far / near, rand()),
        heading: rand() * TAU, rot: rand() * TAU,
        spinDir: spin * k, pol: pol * k, scale,
        vz: 0, gild: 0, side: Math.sign(x) || 1,
      };
    };
    const a = make(ua, 1), b = make(ub, -1);
    b.ghost = ghost;
    const pair = { a, b, msg: null, superposed: false };
    a.partner = b; b.partner = a;
    a.pair = b.pair = pair;
    agents.push(a, b); pairs.push(pair);
  }
  const outlined = Math.min(pairs.length, Math.round(pairs.length * CONFIG.superposed));
  for (let i = 0; i < outlined;) {
    const p = pairs[Math.floor(rand() * pairs.length)];
    if (!p.superposed) { p.superposed = true; i++; }
  }
  for (const a of agents) a.solid = a.pair.superposed ? 0 : 1; // 1 filled, 0 outline
  time = 0;
  for (const c of [echoA, echoB]) c.getContext('2d').clearRect(0, 0, c.width, c.height);
}

// A measurement sends a message along the thread.
function send(from) {
  const p = from.pair;
  if (p.msg || p.a.gild > 0 || p.b.gild > 0) return;
  p.msg = { from, to: from.partner, t: 0 };
}

// When it arrives, both partners flip together, wherever they are.
function arrive(p) {
  for (const u of [p.a, p.b]) {
    u.spinDir *= -1;
    u.pol *= -1;      // the one that was approaching now recedes, and vice versa
    u.gild = CONFIG.gildTime;
  }
  p.msg.to.heading += (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2; // and the receiver turns
  p.msg = null;
  // Measuring an outlined pair collapses it; the superposition moves to another pair.
  if (p.superposed) {
    p.superposed = false;
    const filled = pairs.filter(q => !q.superposed && q !== p);
    if (filled.length) filled[Math.floor(Math.random() * filled.length)].superposed = true;
  }
}

function update(dt) {
  const c = CONFIG, [near, far] = c.depth;
  const hw = W * 0.65, hh = H * 0.65, ft = time * c.fieldDrift;

  for (const p of pairs) {
    const { a, b } = p;
    // One reading of the current, shared by both partners, with opposite signs.
    const n = noise(a.x * c.fieldScale + 57.3, a.y * c.fieldScale - 31.1, ft * 1.7);
    a.vz = -c.approach + c.zWander * n * a.pol;
    b.vz = -c.approach + c.zWander * n * b.pol;
    if (Math.random() < c.measureRate * dt) send(Math.random() < 0.5 ? a : b);
    if (p.msg) {
      p.msg.t += c.messageFrames > 0 ? dt / c.messageFrames : 1;
      if (p.msg.t >= 1) arrive(p);
    }
    // Fill in or empty out gradually.
    const target = p.superposed ? 0 : 1, step = dt / c.collapseFrames;
    for (const u of [a, b]) u.solid += Math.max(-step, Math.min(step, target - u.solid));
  }

  for (const a of agents) {
    const target = noise(a.x * c.fieldScale, a.y * c.fieldScale, ft) * TAU * 2;
    const diff = ((target - a.heading + Math.PI) % TAU + TAU) % TAU - Math.PI;
    a.heading += diff * c.turn * dt;
    const v = c.speed * dt;
    a.x += Math.cos(a.heading) * v;
    a.y += Math.sin(a.heading) * v;
    a.rot += c.spin * a.spinDir * dt;

    // Depth, with the strange loop at both ends.
    a.z *= 1 + a.vz * dt;
    if (a.z < near) a.z = far;
    else if (a.z > far) a.z = near;

    let wrapped = false;
    if (a.x < -hw) { a.x += 2 * hw; wrapped = true; }
    else if (a.x > hw) { a.x -= 2 * hw; wrapped = true; }
    if (a.y < -hh) a.y += 2 * hh;
    else if (a.y > hh) a.y -= 2 * hh;

    // Crossing the centre line means meeting your own mirror twin: a measurement.
    const side = Math.sign(a.x) || a.side;
    if (!wrapped && side !== a.side) send(a);
    a.side = side;
    a.near = 1 - smooth(0, 120, Math.abs(a.x)); // closeness to the centre line
    if (a.gild > 0) a.gild = Math.max(0, a.gild - dt);

    // Projection, fade at both depth limits, and Doppler colour.
    a.sx = a.x / a.z;
    a.sy = a.y / a.z;
    a.s = c.size * view * a.scale / a.z;
    a.fade = smooth(near, near * 2.2, a.z) * (1 - smooth(far * 0.55, far, a.z));
    a.color = mixRGB(BLUE, ROSE, smooth(0, c.zWander * 0.4, a.vz));
  }
}

// Outline weight in px for a shape drawn s px across.
const lineWidth = s => Math.min(3.5, Math.max(1, s * CONFIG.outlineWidth));

// One shape, filled and/or outlined according to how "solid" its unit is.
function drawShape(g, a, color, alpha) {
  g.save();
  g.translate(a.sx, a.sy);
  g.rotate(a.rot);
  g.scale(a.s, a.s);
  if (a.solid > 0.01) {
    g.globalAlpha = alpha * a.solid;
    g.fillStyle = color;
    g.fill(a.unit.path, a.unit.rule);
  }
  if (a.solid < 0.99) {
    g.globalAlpha = alpha * (1 - a.solid);
    g.strokeStyle = color;
    g.lineWidth = lineWidth(a.s) / a.s;
    g.stroke(a.unit.path);
  }
  g.restore();
}

// A unit with its partner inside it, and the unit inside that, turning in opposite
// directions, down to a gold speck. Filled units alternate filled and cut out;
// outlined units are outlines all the way down. Mid-collapse, both are drawn, cross-faded.
function drawNested(g, a, alpha) {
  if (a.solid > 0.01) nest(g, a, alpha * a.solid, false);
  if (a.solid < 0.99) nest(g, a, alpha * (1 - a.solid), true);
}

function nest(g, a, alpha, outline) {
  const c = CONFIG;
  g.save();
  g.translate(a.sx, a.sy);
  g.rotate(a.rot);
  g.globalAlpha = alpha;
  let s = a.s;
  for (let lvl = 0; ; lvl++) {
    const unit = lvl % 2 ? a.partner.unit : a.unit;
    const inner = s * c.nestScale;
    const last = !(c.nestScale > 0) || inner < c.nestMin;
    g.save();
    g.scale(s, s);
    if (outline && !(last && lvl > 0)) {
      g.strokeStyle = a.color;
      g.lineWidth = lineWidth(s) / s;
      g.stroke(unit.path);
    } else {
      g.fillStyle = lvl === 0 ? a.color : last ? c.gold : lvl % 2 ? c.ground : a.color;
      g.fill(unit.path, unit.rule);
    }
    g.restore();
    if (last) break;
    g.rotate(lvl % 2 ? 2 * a.rot : -2 * a.rot);
    s = inner;
  }
  g.restore();
}

// Draw something, then draw it again reflected across the vertical axis.
function mirrored(g, fn) {
  fn();
  g.scale(-1, 1);
  fn();
  g.scale(-1, 1);
}

function draw() {
  const c = CONFIG;
  const pw = canvas.width, ph = canvas.height;

  // 1. Echoes: the previous image, shrunk toward the centre, faded and reddened.
  [echoA, echoB] = [echoB, echoA];
  const e = echoA.getContext('2d');
  e.setTransform(1, 0, 0, 1, 0, 0);
  e.clearRect(0, 0, pw, ph);
  if (echoOn && c.echo > 0) {
    const k = Math.pow(c.echoScale, lastDt); // per-frame values, corrected for frame rate
    e.globalAlpha = Math.pow(c.echo, lastDt);
    e.translate(pw / 2, ph / 2);
    e.scale(k, k);
    e.drawImage(echoB, -pw / 2, -ph / 2);
    e.setTransform(1, 0, 0, 1, 0, 0);
    e.globalCompositeOperation = 'source-atop';
    e.globalAlpha = Math.min(1, c.redshift * lastDt);
    e.fillStyle = c.rose;
    e.fillRect(0, 0, pw, ph);
    e.globalCompositeOperation = 'source-over';
    e.globalAlpha = 1;
  }

  // 2. This frame's units, far to near, onto the echo layer.
  e.setTransform(dpr, 0, 0, dpr, dpr * W / 2, dpr * H / 2);
  const order = agents.filter(a => !a.ghost && a.fade > 0.001).sort((a, b) => b.z - a.z);
  for (const a of order) mirrored(e, () => drawNested(e, a, a.fade * c.opacity));

  // 3. Composite: ground, echoes + units, then gold on top.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.ground;
  ctx.fillRect(0, 0, pw, ph);
  ctx.drawImage(echoA, 0, 0);

  ctx.setTransform(dpr, 0, 0, dpr, dpr * W / 2, dpr * H / 2);
  ctx.strokeStyle = c.gold;
  ctx.lineWidth = 0.6;
  ctx.fillStyle = c.gold;
  for (const { a, b, msg } of pairs) {
    const seen = Math.min(a.fade, b.fade);
    const glow = Math.max(a.gild, b.gild) / c.gildTime;
    const desire = Math.max(a.near, b.near) * c.desire * seen;
    const alpha = Math.min(1, seen * c.threads + glow * 0.5 + desire);
    if (alpha >= 0.01) {
      ctx.globalAlpha = alpha;
      mirrored(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.quadraticCurveTo(0, 0, b.sx, b.sy); // every thread bows through the vanishing point
        ctx.stroke();
      });
    }
    if (msg) {
      // The message: a gold point travelling the curve from sender to receiver.
      const t = msg.t, u = 1 - t;
      const mx = u * u * msg.from.sx + t * t * msg.to.sx;
      const my = u * u * msg.from.sy + t * t * msg.to.sy;
      ctx.globalAlpha = 0.9;
      mirrored(ctx, () => {
        ctx.beginPath();
        ctx.arc(mx, my, 2, 0, TAU);
        ctx.fill();
      });
    }
  }
  for (const a of order) {
    // Gilding stays in small doses: large, near units barely take the gold.
    const leaf = Math.min(1, (60 * view / a.s) ** 1.5);
    if (a.gild > 0) mirrored(ctx, () => drawShape(ctx, a, c.gold, a.fade * leaf * (a.gild / c.gildTime)));
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  const dt = Math.min((now - last) / 16.67, 3);
  last = now;
  if (!paused) {
    lastDt = dt;
    time += dt * 16.67;
    update(dt);
    draw();
  }
  requestAnimationFrame(frame);
}

function reseed(next) {
  seed = next ?? Math.floor(Math.random() * 1e6);
  history.replaceState(null, '', `#seed=${seed}`);
  build();
}

function savePNG() {
  canvas.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `entangled-vectors-iii-${seed}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

window.addEventListener('keydown', e => {
  if (e.key === ' ') { paused = !paused; e.preventDefault(); }
  else if (e.key === 'r') reseed();
  else if (e.key === 'e') echoOn = !echoOn;
  else if (e.key === 's') savePNG();
  else if (e.key === 'h') hint.classList.toggle('hidden');
});
window.addEventListener('hashchange', () => { const s = readSeed(); if (s !== seed) reseed(s); });
window.addEventListener('resize', resize);

(async function start() {
  resize();
  const urls = [...new Set(CONFIG.units.flat().filter(Boolean))];
  const results = await Promise.allSettled(urls.map(loadUnit));
  const loaded = new Map();
  results.forEach((r, i) => r.status === 'fulfilled' ? loaded.set(urls[i], r.value) : console.warn('Unit skipped:', r.reason));
  specs = CONFIG.units
    .map(u => Array.isArray(u) ? u : [u, u])
    .filter(([a, b]) => loaded.has(a) && (b === null || loaded.has(b)))
    // An invisible partner wears its pair's shape (seen only nested inside it).
    .map(([a, b]) => b === null ? [loaded.get(a), loaded.get(a), true] : [loaded.get(a), loaded.get(b), false]);
  if (!specs.length) {
    hint.classList.remove('hidden');
    hint.textContent = 'Could not load the SVG units. Open this page through a web server (see README), not as a file.';
    return;
  }
  reseed(readSeed());
  requestAnimationFrame(frame);
})();
