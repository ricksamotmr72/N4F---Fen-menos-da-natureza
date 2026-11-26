export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pad2 = (n) => String(n).padStart(2, '0');
export const $ = (sel) => document.querySelector(sel);

/** Transição suave de 0 a 1 entre a e b. */
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * "Nuvem" redonda pré-renderizada (gradiente radial). Desenhar a imagem é bem mais barato
 * do que criar um gradiente a cada quadro.
 */
export function makeRadialSprite(r, g, b, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const h = size / 2;
  const gr = x.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.45, `rgba(${r},${g},${b},.55)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, size, size);
  return c;
}

/** Monta um gradiente de canvas a partir de uma lista [[posição, cor], ...]. */
export function addStops(gradient, stops) {
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  return gradient;
}

/** Versão CSS da mesma lista de cores. */
export const cssStops = (stops) => stops.map(([o, c]) => `${c} ${o * 100}%`).join(', ');
