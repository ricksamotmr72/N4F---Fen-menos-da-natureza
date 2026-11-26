/**
 * Vento com rajadas, folhas secas, poeira e névoa/nuvens baixas.
 */
import { S, view } from '../state.js';
import { LIMITS } from '../config.js';
import { rand, clamp, makeRadialSprite } from '../utils.js';

const LEAF_COLORS = ['#7d5227', '#9a6a2c', '#634121', '#857a34', '#6e3a1d', '#a27f42', '#5d5a2a'];

const leaves = Array.from({ length: LIMITS.leaves }, () => ({}));
const dust = Array.from({ length: LIMITS.dust }, () => ({}));
const fogBack = [];   // nuvens escuras no topo
const fogFront = [];  // névoa clara passando na frente

const gust = { value: 0, target: 0, timer: 0 };

const fogLight = makeRadialSprite(196, 206, 220);
const fogDark = makeRadialSprite(52, 60, 74);

function respawnLeaf(l, init) {
  const { W, H, SC } = view;
  l.x = init ? rand(-60, W + 60) : -rand(40, 260);
  l.y = rand(-0.1, 0.95) * H;
  l.s = rand(5, 11) * Math.max(0.7, SC);
  l.r = rand(0, Math.PI * 2);
  l.vr = rand(-6, 6);
  l.ph = rand(0, 7);
  l.ff = rand(3, 9);      // frequência do "virar"
  l.wf = rand(0.8, 2.2);  // frequência da onda vertical
  l.amp = rand(60, 170);
  l.m = rand(0.9, 1.5);
  l.c = LEAF_COLORS[(Math.random() * LEAF_COLORS.length) | 0];
}

function respawnDust(d, init) {
  d.x = init ? rand(0, view.W) : -rand(10, 200);
  d.y = rand(0, view.H);
  d.m = rand(0.8, 1.9);
  d.ph = rand(0, 7);
}

export function resetWind() {
  const { W, H, SC } = view;
  if (!S.windBase) S.windBase = S.wind = S.p.wind * SC;
  leaves.forEach((l) => respawnLeaf(l, true));
  dust.forEach((d) => respawnDust(d, true));
  fogBack.length = fogFront.length = 0;
  for (let i = 0; i < 10; i++) fogBack.push({ x: rand(-0.3, 1.1) * W, y: rand(-0.08, 0.28) * H, rx: rand(0.25, 0.5) * W, ry: rand(0.08, 0.17) * H, m: rand(0.22, 0.45), a: rand(0.45, 0.85) });
  for (let i = 0; i < 9; i++) fogFront.push({ x: rand(-0.3, 1.1) * W, y: rand(0.2, 1.05) * H, rx: rand(0.18, 0.42) * W, ry: rand(0.08, 0.2) * H, m: rand(0.8, 1.5), a: rand(0.25, 0.6) });
}

/** Força do vento: base (slider) + rajadas aleatórias + oscilação suave. O tornado reforça o vento. */
export function updateWindForce(dt) {
  const target = S.p.wind * view.SC * (1 + 0.5 * S.tornado);
  S.windBase += (target - S.windBase) * Math.min(1, dt * 1.2);
  gust.timer -= dt;
  if (gust.timer <= 0) { gust.timer = rand(1.2, 4); gust.target = rand(-0.3, 0.7) * (0.5 + S.k); }
  gust.value += (gust.target - gust.value) * Math.min(1, dt * 1.4);
  S.wind = Math.max(20 * view.SC, S.windBase * (1 + gust.value + 0.12 * Math.sin(S.t * 0.9)));
}

export function updateWind(dt) {
  const { W, H, SC } = view, p = S.p;

  for (let i = 0; i < p.leaves; i++) {
    const l = leaves[i];
    l.x += S.wind * 1.25 * l.m * dt;
    l.y += (45 * SC + Math.sin(S.t * l.wf + l.ph) * l.amp * SC) * dt;
    l.r += l.vr * dt * (0.5 + S.k);
    if (l.x > W + 80 || l.y > H + 60) respawnLeaf(l, false);
  }

  for (let i = 0; i < p.dust; i++) {
    const d = dust[i];
    d.x += S.wind * 1.6 * d.m * dt;
    d.y += Math.sin(S.t * 2 + d.ph) * 25 * SC * dt;
    if (d.x > W + 60) respawnDust(d, false);
  }

  for (const arr of [fogBack, fogFront]) {
    for (const f of arr) {
      f.x += S.wind * f.m * dt;
      if (f.x - f.rx > W) f.x = -f.rx - rand(0, W * 0.3);
    }
  }
}

function drawFog(ctx, arr, sprite, alpha) {
  for (const f of arr) {
    ctx.globalAlpha = clamp(f.a * alpha, 0, 1);
    ctx.drawImage(sprite, f.x - f.rx, f.y - f.ry, f.rx * 2, f.ry * 2);
  }
  ctx.globalAlpha = 1;
}
export const drawFogBack = (ctx) => drawFog(ctx, fogBack, fogDark, S.p.fog * (1 - S.flash * 0.5));
export const drawFogFront = (ctx) => drawFog(ctx, fogFront, fogLight, S.p.fog * 0.55);

export function drawDust(ctx) {
  const n = S.p.dust;
  if (!n) return;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const d = dust[i], l = S.wind * d.m * 0.03 + 2;
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - l, d.y);
  }
  ctx.strokeStyle = `rgba(206,196,176,${0.22 + 0.2 * S.k})`;
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function drawLeaves(ctx) {
  const { DPR } = view, n = S.p.leaves;
  ctx.globalAlpha = 0.88;
  ctx.strokeStyle = 'rgba(35,22,8,.55)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < n; i++) {
    const l = leaves[i], s = l.s;
    let c = Math.cos(S.t * l.ff + l.ph);              // folha "virando" no ar
    if (Math.abs(c) < 0.08) c = c < 0 ? -0.08 : 0.08;
    const cos = Math.cos(l.r), sin = Math.sin(l.r);
    // translate + rotate + scale(1, c) numa única matriz (evita save/restore)
    ctx.setTransform(DPR * cos, DPR * sin, -DPR * sin * c, DPR * cos * c, DPR * l.x, DPR * l.y);
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 0.6, s, 0);
    ctx.quadraticCurveTo(0, s * 0.6, -s, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 1.35, 0);
    ctx.lineTo(s * 0.9, 0);
    ctx.stroke();
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
}
