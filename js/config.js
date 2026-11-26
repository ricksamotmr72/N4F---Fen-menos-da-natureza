/**
 * Configurações centrais da tempestade.
 * Para ajustar a "receita" do efeito, mexa aqui — o resto do código só lê estes valores.
 */

/** Nome exibido para cada faixa do slider (limite superior exclusivo). */
export const LEVELS = [
  [0.20, 'Garoa com Vento'],
  [0.40, 'Chuva Forte'],
  [0.60, 'Tempestade'],
  [0.80, 'Tempestade Severa'],
  [1.01, 'Furacão'],
];
export const levelName = (k) => LEVELS.find(([max]) => k < max)[1];

/** Valor inicial do slider (0–100). */
export const DEFAULT_INTENSITY = 55;

/** Limite de densidade de pixels do canvas (mais alto = mais nítido e mais pesado). */
export const MAX_DPR = 1.5;

/** Filtro base aplicado ao vídeo (clima nublado). */
export const VIDEO_FILTER = { brightness: 0.7, contrast: 1.2, saturate: 0.6 };

/** Gradiente azul-acinzentado multiplicado sobre o vídeo (color grading frio). */
export const TINT_STOPS = [[0, '#93a8c2'], [0.55, '#b4c3d6'], [1, '#a3b3c6']];

/** Fundo usado quando não há câmera. */
export const DEMO_STOPS = [[0, '#2a3a4e'], [0.55, '#131c28'], [1, '#070b11']];

/**
 * Camadas de chuva em paralaxe (fundo → frente).
 * v: velocidade de queda (px/s) · l: comprimento · par: quanto o vento afeta
 * end: faixa da tela (0–1) onde a gota "toca o chão" · splash: chance de respingo
 */
export const RAIN_LAYERS = [
  { max: 900, v0: 520,  v1: 720,  l0: 10, l1: 18, w: 1.0, a: 0.26, par: 0.55, end0: 0.45, end1: 1.02, splash: 0 },
  { max: 480, v0: 900,  v1: 1200, l0: 18, l1: 30, w: 1.3, a: 0.36, par: 0.80, end0: 0.72, end1: 1.02, splash: 0.3 },
  { max: 250, v0: 1500, v1: 2100, l0: 34, l1: 62, w: 2.0, a: 0.48, par: 1.15, end0: 0.80, end1: 1.03, splash: 1 },
];

export const LIMITS = { leaves: 40, dust: 180, splashes: 420 };

/**
 * Converte a intensidade (0–1) em parâmetros concretos.
 * `quality` (0.4–1) é reduzido automaticamente em computadores lentos.
 */
export function computeParams(k, quality = 1) {
  return {
    n: [140 + 760 * k, 60 + 420 * k, 18 + 232 * k].map((n) => Math.round(n * quality)),
    wind: 90 + 380 * k + 950 * k * k,          // px/s numa tela de 900px de altura
    speedMul: 0.85 + 0.35 * k,
    leaves: Math.round((3 + 37 * k) * Math.max(0.6, quality)),
    dust: Math.round((15 + 165 * k) * quality),
    fog: 0.2 + 0.5 * k,
    lmin: 8 - 5.5 * k,                          // intervalo entre raios (s)
    lmax: 15 - 10 * k,
    rainA: 0.7 + 0.3 * k,
  };
}
