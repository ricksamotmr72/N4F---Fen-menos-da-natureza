/**
 * Ponto de entrada: monta a cena e roda o loop de animação.
 */
import { S, view, setQuality } from './state.js';
import { ctx, resizeScene, applyGrading, applyShake } from './scene.js';
import { resetRain, updateRain, drawRainLayer, drawSplashes } from './effects/rain.js';
import { resetWind, updateWindForce, updateWind, drawFogBack, drawFogFront, drawDust, drawLeaves } from './effects/wind.js';
import { updateLightning, drawLightning } from './effects/lightning.js';
import { resizeTornado, updateTornado, drawTornado } from './effects/tornado.js';
import { sound } from './audio.js';
import { initControls } from './ui/controls.js';
import { initWelcome } from './ui/welcome.js';

/* ---------- Redimensionamento (com debounce) ---------- */
function resize() {
  resizeScene();
  resizeTornado();
  resetWind();   // define o vento inicial, usado pela chuva
  resetRain();
}
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resize, 150);
});

/* ---------- Qualidade adaptativa ----------
   A cada 2 s mede o tempo médio de quadro; se o computador não aguenta, reduz partículas. */
const perf = { acc: 0, frames: 0 };
function adaptQuality(frameTime) {
  perf.acc += frameTime;
  perf.frames++;
  if (perf.acc < 2) return;
  const avg = perf.acc / perf.frames;
  if (avg > 1 / 40 && S.quality > 0.4) setQuality(Math.max(0.4, S.quality - 0.15));
  else if (avg < 1 / 55 && S.quality < 1) setQuality(Math.min(1, S.quality + 0.1));
  perf.acc = perf.frames = 0;
}

/* ---------- Loop ---------- */
function update(dt, now) {
  S.t += dt;
  updateTornado(dt, now);
  updateWindForce(dt);
  updateRain(dt);
  updateWind(dt);
  updateLightning(now);
  applyGrading(S.flash);
  applyShake(now);
  sound.update(dt);
}

function render() {
  drawTornado();          // canvas próprio, atrás das pessoas
  ctx.clearRect(0, 0, view.W, view.H);
  drawFogBack(ctx);       // nuvens baixas escuras
  drawRainLayer(ctx, 0);  // chuva de fundo
  drawRainLayer(ctx, 1);  // chuva intermediária
  drawDust(ctx);
  drawLeaves(ctx);
  drawRainLayer(ctx, 2);  // chuva da frente
  drawSplashes(ctx);
  drawFogFront(ctx);      // névoa passando na frente
  drawLightning(ctx);
}

let last = performance.now();
function frame(now) {
  const raw = (now - last) / 1000;
  last = now;
  adaptQuality(Math.min(0.1, raw));
  update(Math.min(0.05, raw), now);
  render();
  requestAnimationFrame(frame);
}

/* ---------- Início ---------- */
resize();
initControls();
initWelcome();
requestAnimationFrame(frame);
