/**
 * Camadas da cena: vídeo, color grading, vinheta e canvas de efeitos.
 * Também cuida do clarão no vídeo e do tremor de câmera.
 */
import { view } from './state.js';
import { MAX_DPR, VIDEO_FILTER, TINT_STOPS, DEMO_STOPS } from './config.js';
import { $, addStops, cssStops } from './utils.js';

export const dom = {
  stage: $('#stage'),
  demoBg: $('#demoBg'),
  video: $('#cam'),
  tornado: $('#tornado'),
  tint: $('#tint'),
  vignette: $('#vignette'),
  fx: $('#fx'),
};

export const ctx = dom.fx.getContext('2d');
const vctx = dom.vignette.getContext('2d');

/* Cores vêm do config.js (fonte única para tela e foto). */
dom.tint.style.background = `linear-gradient(180deg, ${cssStops(TINT_STOPS)})`;
dom.demoBg.style.background = `radial-gradient(ellipse at 50% 20%, ${cssStops(DEMO_STOPS)})`;

export const filterString = (flash = 0) =>
  `brightness(${(VIDEO_FILTER.brightness + flash * 1.05).toFixed(3)}) ` +
  `contrast(${VIDEO_FILTER.contrast}) ` +
  `saturate(${(VIDEO_FILTER.saturate + flash * 0.15).toFixed(3)})`;

let lastFilter = '';
let lastTint = '';
let lastTransform = '';

/** Ajusta o tamanho dos canvases e redesenha a vinheta (só no resize, não a cada quadro). */
export function resizeScene() {
  view.DPR = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  view.W = window.innerWidth;
  view.H = window.innerHeight;
  view.SC = view.H / 900;
  const w = Math.round(view.W * view.DPR), h = Math.round(view.H * view.DPR);
  for (const c of [dom.fx, dom.vignette]) { c.width = w; c.height = h; }
  ctx.setTransform(view.DPR, 0, 0, view.DPR, 0, 0);
  paintVignette();
}

function paintVignette() {
  const { W, H, DPR } = view;
  vctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  vctx.clearRect(0, 0, W, H);
  const r = vctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.25, W / 2, H * 0.55, Math.hypot(W, H) * 0.62);
  vctx.fillStyle = addStops(r, [[0, 'rgba(2,6,14,0)'], [1, 'rgba(2,6,14,.62)']]);
  vctx.fillRect(0, 0, W, H);
  const top = vctx.createLinearGradient(0, 0, 0, H * 0.45);
  vctx.fillStyle = addStops(top, [[0, 'rgba(8,14,24,.45)'], [1, 'rgba(8,14,24,0)']]);
  vctx.fillRect(0, 0, W, H);
}

/** Clarão do relâmpago: aumenta o brilho do vídeo e alivia o tom frio. Só toca no DOM se mudou. */
export function applyGrading(flash) {
  const f = filterString(flash);
  if (f !== lastFilter) { dom.video.style.filter = f; lastFilter = f; }
  const t = (1 - flash * 0.65).toFixed(3);
  if (t !== lastTint) { dom.tint.style.opacity = t; lastTint = t; }
}

export const currentGrading = () => ({
  filter: lastFilter || filterString(0),
  tint: lastTint ? parseFloat(lastTint) : 1,
});

/* ---------- Tremor de câmera (trovão) ---------- */
let shake = null;

export function startShake(amp, dur) {
  shake = { t0: performance.now(), amp, dur };
}

export function applyShake(now) {
  let tr = 'none';
  if (shake) {
    const e = (now - shake.t0) / 1000;
    if (e > shake.dur) shake = null;
    else {
      const a = shake.amp * (1 - e / shake.dur) ** 2;
      const x = (Math.sin(e * 71) * 0.6 + Math.sin(e * 37 + 1.3) * 0.4) * a;
      const y = (Math.sin(e * 83 + 2.1) * 0.6 + Math.sin(e * 29) * 0.4) * a;
      const r = Math.sin(e * 47) * a * 0.04;
      tr = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)`;
    }
  }
  if (tr !== lastTransform) { dom.stage.style.transform = tr; lastTransform = tr; }
}
