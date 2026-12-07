// Entangled Vectors
// Hand-drawn SVG units drift through a slowly changing flow field.
// Every unit is drawn twice, mirrored across the vertical centre line,
// so the whole canvas moves like a living Rorschach blot.

const CONFIG = {
  // The blue pushed toward black, as in v2 (not one of the three colors).
  ground: '#000c2e',
  // Unit colors and their relative amounts: mostly blue, gold and rose in small doses.
  inks: { '#002FA7': 8, '#C9A227': 1, '#E8909F': 1 },
  accentMax: 0.3,        // only units in the smallest 30% of the size range can take gold or rose

  // Add your exported SVGs here (a static site can't list a folder by itself).
  units: [
    'units/up.svg',
    'units/down.svg',
    'units/strange.svg',
    'units/charm.svg',
    'units/beauty.svg',
  ],

  count: 40,             // units per side (each one is drawn twice)
  size: [24, 280],       // smallest / largest unit, in px on a 1000px-tall window
  opacity: [0.55, 1],    // largest units are faintest, smallest are solid
  speed: 0.7,            // base drift speed
  fieldScale: 0.0016,    // flow-field frequency: lower = broader currents
  fieldDrift: 0.00006,   // how quickly the field itself changes over time
  turn: 0.025,           // how readily units steer into the current
  spin: 0.003,           // rotation speed
  breathe: 0.08,         // scale pulse, as a fraction of size
  trail: 0,              // 0 = clean frames; 0.9–0.99 = accumulating smears
  crossAxis: true,       // let units cross the centre and fuse with their mirror
};

// ---------- seeded randomness ----------

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 3D value noise, range roughly -1..1.
function makeNoise(rand) {
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const p = new Uint8Array(512).map((_, i) => perm[i & 255]);
  const val = new Float32Array(256).map(() => rand() * 2 - 1);
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a, b, t) => a + (b - a) * t;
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

// ---------- loading SVG units ----------

// Turn any basic SVG shape into path data.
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

// Combined transform of an element and its groups, up to the <svg>.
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

// Load one SVG file as a Path2D, centred on its artboard and scaled to fit a 1×1 box.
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
    if (el.closest('[fill-rule="evenodd"]') || /fill-rule:\s*evenodd/.test(el.getAttribute('style') || '')) {
      evenodd = true;
    }
  }
  return { url, path, rule: evenodd ? 'evenodd' : 'nonzero' };
}

// ---------- the piece ----------

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const hint = document.getElementById('hint');
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

let W = 0, H = 0, view = 1;
let units = [], agents = [], noise, seed;
let time = 0, last = performance.now(), paused = false;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = Math.min(W, H) / 1000;
  clear(1);
}

function clear(alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CONFIG.ground;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

function readSeed() {
  const m = location.hash.match(/seed=(\d+)/);
  return m ? Number(m[1]) : Math.floor(Math.random() * 1e6);
}

function build() {
  const rand = mulberry32(seed);
  noise = makeNoise(rand);
  const inks = Object.entries(CONFIG.inks);
  const total = inks.reduce((sum, [, w]) => sum + w, 0);
  const pickInk = () => {
    let r = rand() * total;
    for (const [color, w] of inks) if ((r -= w) < 0) return color;
    return inks[0][0];
  };
  agents = Array.from({ length: CONFIG.count }, () => {
    const depth = rand() ** 2; // skew toward small units
    return {
      unit: units[Math.floor(rand() * units.length)],
      x: -rand() * W / 2,
      y: (rand() - 0.5) * H,
      heading: rand() * TAU,
      rot: rand() * TAU,
      spinDir: rand() < 0.5 ? -1 : 1,
      size: lerp(CONFIG.size[0], CONFIG.size[1], depth),
      depth,
      alpha: lerp(CONFIG.opacity[1], CONFIG.opacity[0], depth),
      color: depth < CONFIG.accentMax ? pickInk() : inks[0][0],
      phase: rand() * TAU,
    };
  }).sort((a, b) => b.size - a.size); // large and faint behind, small and solid in front
  time = 0;
  clear(1);
}

function update(dt) {
  const c = CONFIG;
  for (const a of agents) {
    const target = noise(a.x * c.fieldScale, a.y * c.fieldScale, time * c.fieldDrift) * TAU * 2;
    const diff = ((target - a.heading + Math.PI) % TAU + TAU) % TAU - Math.PI;
    a.heading += diff * c.turn * dt;

    const v = c.speed * (0.5 + (1 - a.depth)) * dt; // small units move faster: a little parallax
    a.x += Math.cos(a.heading) * v;
    a.y += Math.sin(a.heading) * v;
    a.rot += c.spin * a.spinDir * dt;

    const m = a.size * view;
    const xMax = c.crossAxis ? W / 2 + m : 0;
    if (a.x < -W / 2 - m) a.x = xMax;
    else if (a.x > xMax) a.x = c.crossAxis ? -W / 2 - m : (a.heading = Math.PI - a.heading, 0);
    if (a.y < -H / 2 - m) a.y = H / 2 + m;
    else if (a.y > H / 2 + m) a.y = -H / 2 - m;
  }
}

function drawUnit(a) {
  const s = a.size * view * (1 + CONFIG.breathe * Math.sin(time * 0.0012 + a.phase));
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  ctx.scale(s, s);
  ctx.globalAlpha = a.alpha;
  ctx.fillStyle = a.color;
  ctx.fill(a.unit.path, a.unit.rule);
  ctx.restore();
}

function draw() {
  clear(CONFIG.trail > 0 ? 1 - CONFIG.trail : 1);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  for (const a of agents) {
    drawUnit(a);           // the unit
    ctx.scale(-1, 1);
    drawUnit(a);           // its mirror twin
    ctx.scale(-1, 1);
  }
  ctx.restore();
}

function frame(now) {
  const dt = Math.min((now - last) / 16.67, 3);
  last = now;
  if (!paused) {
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
    a.download = `entangled-vectors-${seed}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

window.addEventListener('keydown', e => {
  if (e.key === ' ') { paused = !paused; e.preventDefault(); }
  else if (e.key === 'r') reseed();
  else if (e.key === 's') savePNG();
  else if (e.key === 'h') hint.classList.toggle('hidden');
});
window.addEventListener('hashchange', () => { const s = readSeed(); if (s !== seed) reseed(s); });
window.addEventListener('resize', resize);

(async function start() {
  document.body.style.background = CONFIG.ground;
  hint.style.color = '#C9A227';
  setTimeout(() => hint.classList.add('hidden'), 5000);
  resize();
  try {
    const results = await Promise.allSettled(CONFIG.units.map(loadUnit));
    units = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    results.filter(r => r.status === 'rejected').forEach(r => console.warn('Unit skipped:', r.reason));
    if (!units.length) throw new Error('No units loaded.');
  } catch (err) {
    hint.classList.remove('hidden');
    hint.textContent = 'Could not load the SVG units. Open this page through a web server (see README), not as a file.';
    console.error(err);
    return;
  }
  reseed(readSeed());
  requestAnimationFrame(frame);
})();
