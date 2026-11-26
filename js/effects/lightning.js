/**
 * Relâmpagos: raio ramificado procedural, clarão piscante, trovão e tremor.
 */
import { S, view } from '../state.js';
import { rand } from '../utils.js';
import { sound } from '../audio.js';
import { startShake } from '../scene.js';

const strikes = [];
let nextStrike = performance.now() + 2500;

/* ---------- Agendamento ---------- */
function scheduleNext() {
  nextStrike = performance.now() + rand(S.p.lmin, S.p.lmax) * 1000;
}
/** Traz o próximo raio para, no máximo, `ms` milissegundos a partir de agora. */
export function strikeWithin(ms) {
  nextStrike = Math.min(nextStrike, performance.now() + ms);
}

/* ---------- Geometria do raio ---------- */
/** Deslocamento do ponto médio, perpendicular ao segmento. */
function zigzag(x1, y1, x2, y2, rough, iters) {
  let pts = [[x1, y1], [x2, y2]], d = rough;
  for (let i = 0; i < iters; i++) {
    const np = [pts[0]];
    for (let j = 0; j < pts.length - 1; j++) {
      const [ax, ay] = pts[j], [bx, by] = pts[j + 1];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      const off = (Math.random() - 0.5) * d;
      np.push([(ax + bx) / 2 - (dy / len) * off, (ay + by) / 2 + (dx / len) * off], [bx, by]);
    }
    pts = np;
    d *= 0.55;
  }
  return pts;
}

function toPath(pts) {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  return p;
}

function buildBolt() {
  const { W, H, SC } = view, ws = Math.max(0.8, SC);
  const x0 = rand(0.12, 0.88) * W, y0 = -20;
  const x1 = x0 + rand(-0.22, 0.22) * W, y1 = rand(0.38, 0.72) * H;
  const main = zigzag(x0, y0, x1, y1, (y1 - y0) * 0.35, 7);
  const bolts = [{ path: toPath(main), w: 2.6 * ws }];

  const branches = 3 + ((Math.random() * 5) | 0);
  for (let i = 0; i < branches; i++) {
    const [px, py] = main[(rand(0.08, 0.7) * main.length) | 0];
    const len = (y1 - y0) * rand(0.15, 0.42);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const br = zigzag(px, py, px + dir * len * rand(0.35, 0.9), py + len * rand(0.4, 0.95), len * 0.4, 5);
    bolts.push({ path: toPath(br), w: 1.3 * ws });
    if (Math.random() < 0.5) {
      const [qx, qy] = br[(rand(0.2, 0.7) * br.length) | 0], l2 = len * rand(0.3, 0.55);
      bolts.push({ path: toPath(zigzag(qx, qy, qx + dir * l2 * rand(0.2, 0.8), qy + l2 * rand(0.5, 1), l2 * 0.4, 4)), w: 0.8 * ws });
    }
  }
  return { bolts, ox: x0 };
}

/* ---------- Curva de brilho (pisca algumas vezes) ---------- */
function makeKeys(scale) {
  const k = [[0, 0], [0.025, scale]];
  let t = 0.025;
  const n = 1 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++) {
    t += rand(0.03, 0.08); k.push([t, rand(0.04, 0.22) * scale]);
    t += rand(0.02, 0.05); k.push([t, rand(0.55, 1) * (1 - i * 0.18) * scale]);
  }
  k.push([t + rand(0.18, 0.35), 0]);
  return k;
}

function keyVal(k, x) {
  if (x <= 0 || x >= k[k.length - 1][0]) return 0;
  for (let i = 0; i < k.length - 1; i++) {
    if (x < k[i + 1][0]) {
      const [t0, v0] = k[i], [t1, v1] = k[i + 1];
      return v0 + (v1 - v0) * ((x - t0) / (t1 - t0));
    }
  }
  return 0;
}

/* ---------- API ---------- */
export function triggerLightning(manual = false) {
  const distant = !manual && Math.random() < 0.22;     // relâmpago difuso, longe, sem raio visível
  const dist = distant ? rand(0.7, 1) : manual ? rand(0.05, 0.3) : rand(0.1, 0.7);
  const keys = makeKeys(distant ? rand(0.3, 0.45) : 1);
  const shape = distant ? { bolts: null, ox: rand(0.1, 0.9) * view.W } : buildBolt();
  strikes.push({ t0: performance.now(), keys, dur: keys[keys.length - 1][0], f: 0, ...shape });

  // O som (e o tremor) chega depois da luz — quanto mais longe, maior o atraso.
  const delay = 0.12 + dist * 1.3;
  const power = (0.45 + 0.55 * S.k) * (1 - dist * 0.6);
  setTimeout(() => {
    startShake((5 + 16 * S.k) * (1 - dist * 0.75) * Math.max(0.7, view.SC), 0.7 + 0.5 * (1 - dist));
  }, delay * 1000);
  sound.thunder(power, dist, delay);
  scheduleNext();
}

export function updateLightning(now) {
  if (now >= nextStrike) triggerLightning(false);
  let flash = 0;
  for (let i = strikes.length - 1; i >= 0; i--) {
    const st = strikes[i], x = (now - st.t0) / 1000;
    if (x > st.dur) { strikes.splice(i, 1); continue; }
    st.f = keyVal(st.keys, x);
    flash = Math.max(flash, st.f);
  }
  S.flash = flash;
}

export function drawLightning(ctx) {
  if (S.flash <= 0.001) return;
  const { W, H } = view;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const st of strikes) {
    if (st.f <= 0.001) continue;
    // brilho nas nuvens onde o raio nasce
    const gr = ctx.createRadialGradient(st.ox, 0, 0, st.ox, 0, Math.max(W, H) * 0.6);
    gr.addColorStop(0, `rgba(190,210,255,${0.55 * st.f})`);
    gr.addColorStop(1, 'rgba(190,210,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);

    if (!st.bolts || st.f < 0.06) continue;
    const a = Math.min(1, st.f * 1.4);
    for (const b of st.bolts) {                  // halo largo → halo médio → núcleo branco
      ctx.lineWidth = b.w * 7; ctx.strokeStyle = `rgba(110,140,255,${0.12 * a})`; ctx.stroke(b.path);
      ctx.lineWidth = b.w * 3; ctx.strokeStyle = `rgba(170,195,255,${0.32 * a})`; ctx.stroke(b.path);
      ctx.lineWidth = b.w;     ctx.strokeStyle = `rgba(255,255,255,${a})`;      ctx.stroke(b.path);
    }
  }
  ctx.restore();

  ctx.fillStyle = `rgba(220,232,255,${0.3 * S.flash})`;
  ctx.fillRect(0, 0, W, H);
}
