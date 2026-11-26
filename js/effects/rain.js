/**
 * Chuva em paralaxe (3 camadas) e respingos no chão.
 * Desempenho: objetos pré-alocados, um único stroke por camada e respingos agrupados por opacidade.
 */
import { S, view } from '../state.js';
import { RAIN_LAYERS, LIMITS } from '../config.js';
import { rand, clamp } from '../utils.js';

const layers = RAIN_LAYERS.map((cfg) => ({
  ...cfg,
  drops: Array.from({ length: cfg.max }, () => ({ x: 0, y: 0, v: 0, len: 0, end: 0 })),
}));

const splashes = [];
const RING_ALPHA = [0.4, 0.24, 0.1];

function respawn(d, L, init) {
  const { W, H, SC } = view;
  d.v = rand(L.v0, L.v1);
  d.len = rand(L.l0, L.l1);
  const vy = d.v * SC * S.p.speedMul;
  const drift = (S.wind * L.par) / vy * H;       // deslocamento lateral até o chão
  d.x = rand(-100 - Math.max(0, drift), W + 100 - Math.min(0, drift));
  d.y = init ? rand(-H * 0.1, H) : rand(-H * 0.25, -10);
  d.end = H * rand(L.end0, L.end1);
}

function spawnSplash(x, y, s) {
  if (splashes.length >= LIMITS.splashes) return;
  const SC = view.SC;
  splashes.push({ ring: true, x, y, r: 1, vx: 0, vy: 0, life: 0, max: rand(0.22, 0.35), s });
  const n = 1 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++) {
    splashes.push({
      ring: false, x, y, r: 0, life: 0, max: rand(0.25, 0.45), s,
      vx: rand(-90, 90) * SC * s + S.wind * 0.08,
      vy: -rand(120, 320) * SC * s,
    });
  }
}

export function resetRain() {
  layers.forEach((L) => L.drops.forEach((d) => respawn(d, L, true)));
  splashes.length = 0;
}

export function updateRain(dt) {
  const { W, H, SC } = view, p = S.p;

  layers.forEach((L, li) => {
    const n = Math.min(L.max, p.n[li]);
    const vx = S.wind * L.par, k = SC * p.speedMul;
    for (let i = 0; i < n; i++) {
      const d = L.drops[i];
      d.y += d.v * k * dt;
      d.x += vx * dt;
      if (d.y >= d.end) {
        if (L.splash && d.end > H * 0.74 && Math.random() < L.splash) spawnSplash(d.x, d.end, li === 2 ? 1 : 0.6);
        respawn(d, L, false);
      } else if (d.x > W + 260 || d.x < -260 - H) {
        respawn(d, L, false);
      }
    }
  });

  const g = 1800 * SC;
  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i];
    s.life += dt;
    if (s.life > s.max) {               // remoção O(1): troca com o último
      splashes[i] = splashes[splashes.length - 1];
      splashes.pop();
      continue;
    }
    if (s.ring) s.r += 60 * SC * s.s * dt;
    else { s.vy += g * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  }
}

export function drawRainLayer(ctx, li) {
  const L = layers[li], p = S.p, SC = view.SC;
  const n = Math.min(L.max, p.n[li]);
  const vx = S.wind * L.par, k = SC * p.speedMul;
  const lenMul = SC * (0.8 + 0.4 * p.speedMul);

  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const d = L.drops[i];
    const len = d.len * lenMul;
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - (vx / (d.v * k)) * len, d.y - len);
  }
  const lit = S.flash * 0.5;   // gotas brilham com o relâmpago
  ctx.strokeStyle = `rgba(${(200 + 55 * lit) | 0},${(214 + 41 * lit) | 0},236,${clamp(L.a * p.rainA + lit * 0.4, 0, 1)})`;
  ctx.lineWidth = L.w * Math.max(0.75, SC);
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function drawSplashes(ctx) {
  if (!splashes.length) return;

  ctx.lineWidth = 1;
  for (let b = 0; b < 3; b++) {           // anéis agrupados em 3 faixas de opacidade
    ctx.beginPath();
    let any = false;
    for (const s of splashes) {
      if (!s.ring || Math.min(2, ((s.life / s.max) * 3) | 0) !== b) continue;
      ctx.moveTo(s.x + s.r, s.y);
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.28, 0, 0, Math.PI * 2);
      any = true;
    }
    if (any) { ctx.strokeStyle = `rgba(210,222,240,${RING_ALPHA[b]})`; ctx.stroke(); }
  }

  const z = 1.6 * Math.max(0.8, view.SC);
  ctx.beginPath();
  for (const s of splashes) if (!s.ring) ctx.rect(s.x, s.y, z * s.s, z * s.s);
  ctx.fillStyle = 'rgba(215,228,245,.5)';
  ctx.fill();
}
