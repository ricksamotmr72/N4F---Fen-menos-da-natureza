import { computeParams, DEFAULT_INTENSITY } from './config.js';

/** Dimensões da tela, atualizadas em scene.resizeScene(). SC = escala relativa a 900px de altura. */
export const view = { W: 0, H: 0, DPR: 1, SC: 1 };

/** Estado compartilhado da simulação. */
export const S = {
  k: DEFAULT_INTENSITY / 100,  // intensidade 0–1
  quality: 1,                  // qualidade adaptativa 0.4–1
  p: null,                     // parâmetros derivados (computeParams)
  t: 0,                        // tempo acumulado (s)
  wind: 0, windBase: 0,        // vento atual (px/s)
  flash: 0,                    // brilho do relâmpago 0–1
  tornado: 0,                  // formação do tornado 0–1
  camOn: false,
  entered: false,              // já saiu da tela de boas-vindas
  uiHidden: false,
};

export function setIntensity(k) {
  S.k = k;
  S.p = computeParams(S.k, S.quality);
}

export function setQuality(q) {
  S.quality = q;
  S.p = computeParams(S.k, S.quality);
}

setIntensity(S.k);
