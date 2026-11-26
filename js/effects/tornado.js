/**
 * Tornado se formando ao fundo.
 *
 * Fases (T.f vai de 0 a 1 em ~14 s):
 *   0.00–0.30  o céu escurece e a nuvem-parede começa a girar
 *   0.20–0.75  o funil desce da nuvem em direção ao chão
 *   0.65–0.90  toca o chão: nuvem de poeira e destroços na base
 *   0.85–1.00  o funil engrossa (tornado maduro)
 * Ao desligar, o processo se inverte em ~5 s.
 *
 * Desenhado num canvas dentro do #stage (atrás do color grading e da chuva).
 * Com a máscara da IA, as pessoas são "furadas" do canvas e ficam na frente do tornado.
 */
import { S, view } from '../state.js';
import { dom } from '../scene.js';
import { rand, clamp, smoothstep, makeRadialSprite } from '../utils.js';
import { seg, maskCanvas, updateMask } from '../segmentation.js';

const FORM_TIME = 14;   // s para formar
const FADE_TIME = 5;    // s para dissipar
const TAU = Math.PI * 2;

/*
 * Posição lateral: o tornado fica sempre num dos lados da tela, nunca no centro,
 * e escolhe o lado com menos gente (menos recorte = imagem mais limpa).
 */
const SIDE_X = { 1: 0.84, [-1]: 0.16 };   // centro do funil (fração da largura do palco)
const SWAY = 0.025;                        // balanço suave em torno da posição
const SIDE_CHECK_S = 1;                    // reavalia o lado a cada 1 s
const SWITCH_RATIO = 1.6;                  // só troca se o outro lado estiver bem mais livre
const GLIDE = 0.35;                        // velocidade da travessia ao trocar de lado

const ctx = dom.tornado.getContext('2d');
const smoke = makeRadialSprite(38, 42, 48);
const dust = makeRadialSprite(112, 94, 72);

const T = { active: false, f: 0, t: 0, sw: 0, sh: 0, cleared: true, side: 1, cx: SIDE_X[1], sideTimer: 0 };

const wall = Array.from({ length: 26 }, () => ({ r: rand(0.04, 0.5), a: rand(0, TAU), s: rand(0.6, 1.25), alpha: rand(0.4, 0.9) }));
const streaks = Array.from({ length: 170 }, () => ({ s: Math.random(), a: rand(0, TAU), len: rand(0.25, 0.6) }));
const debris = Array.from({ length: 24 }, () => ({ life: Math.random(), a: rand(0, TAU), r: rand(0.3, 1), s: rand(0.7, 1.3) }));
const bits = Array.from({ length: 80 }, () => ({ u: Math.random(), a: rand(0, TAU), sp: rand(0.08, 0.2), z: rand(1.5, 3.5) }));

export const tornadoActive = () => T.active;
export function setTornado(on) {
  T.active = on;
  if (on && T.f <= 0) {          // nasce já no lado mais livre, sem atravessar a tela
    T.side = freerSide(T.side);
    T.cx = SIDE_X[T.side];
  }
}

/** Lado da TELA (+1 direita, -1 esquerda) com menos pessoas. Vídeo espelhado: esquerda da câmera = direita da tela. */
function freerSide(current, ratio = 1) {
  if (!seg.hasMask) return current;
  const onRight = seg.coverLeft, onLeft = seg.coverRight;
  if (current === 1 && onRight > onLeft * ratio + 0.02) return -1;
  if (current === -1 && onLeft > onRight * ratio + 0.02) return 1;
  return current;
}

function updatePosition(dt) {
  T.sideTimer -= dt;
  if (T.sideTimer <= 0) {
    T.sideTimer = SIDE_CHECK_S;
    T.side = freerSide(T.side, SWITCH_RATIO);
  }
  const target = SIDE_X[T.side] + SWAY * Math.sin(T.t * 0.13);   // balanço suave, sem sair da lateral
  T.cx += (target - T.cx) * Math.min(1, dt * GLIDE);
}

/** O canvas cobre o #stage (108% da tela). Resolução 1× basta para nuvens suaves. */
export function resizeTornado() {
  T.sw = view.W * 1.08;
  T.sh = view.H * 1.08;
  dom.tornado.width = Math.round(T.sw);
  dom.tornado.height = Math.round(T.sh);
  T.cleared = false;
}

/* ---------- Geometria do funil (s: 0 = nuvem, 1 = chão) ---------- */
function geometry() {
  const mature = smoothstep(0.85, 1, T.f);
  return {
    baseY: 0.2 * T.sh,
    groundY: 0.9 * T.sh,
    cx: T.cx * T.sw,
    bend: 0.045 * T.sw,
    wMul: 0.8 + 0.3 * mature,
    mature,
  };
}
const axisX = (g, s) => g.cx + Math.sin(s * 2.4 + T.t * 0.6) * g.bend * s + Math.sin(T.t * 0.9 + s * 5) * g.bend * 0.15 * s;
const radius = (g, s) => T.sw * (0.011 + 0.1 * (1 - s) ** 2.3) * g.wMul;
const yAt = (g, s) => g.baseY + (g.groundY - g.baseY) * s;

/* ---------- Atualização ---------- */
export function updateTornado(dt, now) {
  T.f = clamp(T.f + (T.active ? dt / FORM_TIME : -dt / FADE_TIME), 0, 1);
  S.tornado = T.f;
  if (T.f <= 0) return;

  T.t += dt;
  updatePosition(dt);
  for (const p of wall) p.a += dt * (0.25 / (p.r + 0.15));      // gira mais rápido perto do centro
  for (const p of streaks) p.a += dt * (2.5 + 5 * p.s);         // e mais rápido perto do chão
  for (const p of debris) {
    p.life += dt * 0.35 * p.s;
    p.a += dt * 3;
    if (p.life > 1) { p.life -= 1; p.a = rand(0, TAU); p.r = rand(0.3, 1); }
  }
  for (const p of bits) {
    p.u += dt * p.sp;
    p.a += dt * (4 + 6 * (1 - p.u));
    if (p.u > 1) { p.u = 0; p.a = rand(0, TAU); }
  }
  if (S.camOn) updateMask(dom.video, now);
}

/* ---------- Desenho ---------- */
function drawSky(k, cloud) {
  const sky = ctx.createLinearGradient(0, 0, 0, T.sh);   // céu esverdeado típico de tornado
  sky.addColorStop(0, `rgba(16,26,24,${0.6 * cloud * k})`);
  sky.addColorStop(0.6, `rgba(20,30,28,${0.35 * cloud * k})`);
  sky.addColorStop(1, `rgba(24,28,26,${0.25 * cloud * k})`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, T.sw, T.sh);
}

function drawWallCloud(g, k, cloud) {
  const { sw, sh } = T, topX = axisX(g, 0);
  for (const p of wall) {
    const r = p.r * sw;
    const x = topX + Math.cos(p.a) * r, y = g.baseY - 0.03 * sh + Math.sin(p.a) * r * 0.14;
    const rx = 0.17 * sw * p.s * (0.6 + 0.4 * cloud), ry = rx * 0.38;
    ctx.globalAlpha = clamp(p.alpha * 0.6 * cloud * k, 0, 1);
    ctx.drawImage(smoke, x - rx, y - ry, rx * 2, ry * 2);
  }
  ctx.globalAlpha = clamp(0.8 * cloud * k, 0, 1);              // bojo escuro de onde sai o funil
  ctx.drawImage(smoke, topX - 0.16 * sw, g.baseY - 0.07 * sh, 0.32 * sw, 0.12 * sh);
}

function drawFunnel(g, k, sEnd, touch) {
  const N = 40;
  const outline = (mul) => {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { const s = (sEnd * i) / N; ctx.lineTo(axisX(g, s) - radius(g, s) * mul, yAt(g, s)); }
    for (let i = N; i >= 0; i--) { const s = (sEnd * i) / N; ctx.lineTo(axisX(g, s) + radius(g, s) * mul, yAt(g, s)); }
    ctx.closePath();
  };

  // corpo + núcleo mais escuro
  const grad = ctx.createLinearGradient(0, g.baseY, 0, yAt(g, sEnd));
  grad.addColorStop(0, `rgba(48,52,58,${0.85 * k})`);
  grad.addColorStop(0.7, `rgba(70,72,74,${0.75 * k})`);
  grad.addColorStop(1, `rgba(90,88,84,${(0.25 + 0.5 * touch) * k})`);
  ctx.globalAlpha = 1;
  ctx.fillStyle = grad; outline(1); ctx.fill();
  ctx.fillStyle = `rgba(30,33,38,${0.35 * k})`; outline(0.55); ctx.fill();

  // fumaça nas bordas (suaviza a silhueta)
  ctx.globalAlpha = 0.35 * k;
  for (let i = 0; i < 20; i++) {
    const s = (sEnd * (i + 0.5)) / 20, w = radius(g, s);
    const x = axisX(g, s) + Math.cos(T.t * 3 + i * 1.7) * w * 0.45, y = yAt(g, s), r = w * 1.5;
    ctx.drawImage(smoke, x - r, y - r * 0.6, r * 2, r * 1.2);
  }

  // estrias girando (frente mais clara, trás mais apagada → ilusão de rotação)
  const front = new Path2D(), back = new Path2D();
  for (const p of streaks) {
    if (p.s > sEnd) continue;
    const w = radius(g, p.s), x0 = axisX(g, p.s), y = yAt(g, p.s), a2 = p.a + p.len;
    const path = Math.sin(p.a + p.len / 2) > 0 ? front : back;
    path.moveTo(x0 + Math.cos(p.a) * w, y + Math.sin(p.a) * w * 0.15);
    path.lineTo(x0 + Math.cos(a2) * w, y + Math.sin(a2) * w * 0.15 - w * 0.05);
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6 * Math.max(0.8, view.SC);
  ctx.strokeStyle = `rgba(150,155,160,${0.18 * k})`; ctx.stroke(back);
  ctx.strokeStyle = `rgba(200,204,208,${0.38 * k})`; ctx.stroke(front);
}

function drawDebris(g, k, touch) {
  const gx = axisX(g, 1), gy = g.groundY;
  const R = 0.07 * T.sw * touch * (1 + 0.6 * g.mature);

  ctx.globalAlpha = clamp(0.55 * touch * k, 0, 1);             // saia de poeira no chão
  ctx.drawImage(dust, gx - R * 3, gy - R * 0.7, R * 6, R * 1.4);

  for (const p of debris) {                                     // poeira subindo em espiral
    const r = R * p.r * (0.5 + p.life);
    const x = gx + Math.cos(p.a) * r, y = gy - p.life * 0.16 * T.sh + Math.sin(p.a) * r * 0.2;
    const z = R * (0.6 + p.life) * p.s;
    ctx.globalAlpha = clamp(0.5 * (1 - p.life) * touch * k, 0, 1);
    ctx.drawImage(dust, x - z, y - z * 0.7, z * 2, z * 1.4);
  }

  ctx.globalAlpha = 1;                                          // destroços pequenos
  ctx.fillStyle = `rgba(40,32,24,${0.8 * touch * k})`;
  ctx.beginPath();
  for (const p of bits) {
    const s = 1 - p.u * 0.45;
    const w = radius(g, s) * 1.6 + R * 0.3 * (1 - p.u);
    ctx.rect(axisX(g, s) + Math.cos(p.a) * w, yAt(g, s) + Math.sin(p.a) * w * 0.2, p.z, p.z * 0.7);
  }
  ctx.fill();
}

/** Fura o canvas onde há pessoas (mesmo enquadramento e espelho do vídeo). */
function cutOutPeople() {
  const v = dom.video, { sw, sh } = T;
  const scale = Math.max(sw / v.videoWidth, sh / v.videoHeight);
  const dw = v.videoWidth * scale, dh = v.videoHeight * scale;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1;
  ctx.translate(sw, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(maskCanvas, (sw - dw) / 2, (sh - dh) / 2, dw, dh);
  ctx.restore();
}

export function drawTornado() {
  if (T.f <= 0) {
    if (!T.cleared) { ctx.clearRect(0, 0, T.sw, T.sh); T.cleared = true; }
    return;
  }
  T.cleared = false;
  ctx.setTransform(dom.tornado.width / T.sw, 0, 0, dom.tornado.height / T.sh, 0, 0);
  ctx.clearRect(0, 0, T.sw, T.sh);

  const cut = S.camOn && seg.hasMask && dom.video.videoWidth > 0;
  const k = !S.camOn || cut ? 1 : 0.65;    // sem recorte: mais transparente para não esconder rostos
  const cloud = smoothstep(0, 0.3, T.f);
  const funnel = smoothstep(0.2, 0.75, T.f);
  const touch = smoothstep(0.65, 0.9, T.f);
  const g = geometry();

  drawSky(k, cloud);
  drawWallCloud(g, k, cloud);
  if (funnel > 0.01) drawFunnel(g, k, funnel, touch);
  if (touch > 0.01) drawDebris(g, k, touch);
  ctx.globalAlpha = 1;
  if (cut) cutOutPeople();
}
