/**
 * Foto: combina vídeo (espelhado e filtrado) + color grading + vinheta + efeitos em um PNG.
 */
import { S, view } from './state.js';
import { TINT_STOPS, DEMO_STOPS } from './config.js';
import { dom, currentGrading } from './scene.js';
import { addStops, pad2 } from './utils.js';

const canvasFilterSupported = 'filter' in CanvasRenderingContext2D.prototype;

function fileName() {
  const d = new Date();
  return `tempestade-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-` +
         `${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}.png`;
}

function drawBackground(o) {
  const { W, H } = view, grading = currentGrading();
  // o palco tem 108% do tamanho da tela, deslocado -4% (folga para o tremor)
  const sx = -0.04 * W, sy = -0.04 * H, sw = 1.08 * W, sh = 1.08 * H;
  const v = dom.video;

  if (S.camOn && v.videoWidth) {
    const scale = Math.max(sw / v.videoWidth, sh / v.videoHeight);      // object-fit: cover
    const dw = v.videoWidth * scale, dh = v.videoHeight * scale;
    o.save();
    o.translate(W, 0); o.scale(-1, 1);                                   // espelho
    if (canvasFilterSupported) o.filter = grading.filter;
    o.drawImage(v, sx + (sw - dw) / 2, sy + (sh - dh) / 2, dw, dh);
    o.restore();
    if (!canvasFilterSupported) { o.fillStyle = 'rgba(6,12,22,.32)'; o.fillRect(0, 0, W, H); } // Safari
  } else {
    o.fillStyle = addStops(o.createRadialGradient(W / 2, H * 0.2, 0, W / 2, H * 0.2, Math.hypot(W, H) * 0.6), DEMO_STOPS);
    o.fillRect(0, 0, W, H);
  }

  if (S.tornado > 0) o.drawImage(dom.tornado, sx, sy, sw, sh);   // tornado (já recortado atrás das pessoas)

  o.save();
  o.globalCompositeOperation = 'multiply';
  o.globalAlpha = grading.tint;
  o.fillStyle = addStops(o.createLinearGradient(0, 0, 0, H), TINT_STOPS);
  o.fillRect(0, 0, W, H);
  o.restore();
}

/** Gera e baixa a foto. Resolve com o nome do arquivo. */
export function takeSnapshot() {
  const out = document.createElement('canvas');
  out.width = dom.fx.width;
  out.height = dom.fx.height;
  const o = out.getContext('2d');

  o.setTransform(view.DPR, 0, 0, view.DPR, 0, 0);
  drawBackground(o);
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.drawImage(dom.vignette, 0, 0);
  o.drawImage(dom.fx, 0, 0);

  const name = fileName();
  return new Promise((resolve, reject) => {
    out.toBlob((blob) => {
      if (!blob) return reject(new Error('toBlob falhou'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      resolve(name);
    }, 'image/png');
  });
}
