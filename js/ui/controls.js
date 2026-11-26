/**
 * Barra de controles, atalhos de teclado, modo "interface oculta" e avisos.
 */
import { S, setIntensity } from '../state.js';
import { levelName } from '../config.js';
import { $ } from '../utils.js';
import { sound } from '../audio.js';
import { triggerLightning, strikeWithin } from '../effects/lightning.js';
import { takeSnapshot } from '../snapshot.js';
import { tornadoActive, setTornado } from '../effects/tornado.js';
import { loadSegmenter } from '../segmentation.js';

const el = {
  bar: $('#bar'),
  slider: $('#intensity'),
  lvlName: $('#lvlName'),
  boltBtn: $('#boltBtn'),
  tornadoBtn: $('#tornadoBtn'),
  snapBtn: $('#snapBtn'),
  sndBtn: $('#sndBtn'),
  fsBtn: $('#fsBtn'),
  hideBtn: $('#hideBtn'),
  showUi: $('#showUi'),
  shutter: $('#shutter'),
  toast: $('#toast'),
};

/* ---------- Avisos ---------- */
let toastTimer = 0;
export function toast(html) {
  el.toast.innerHTML = html;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2600);
}

/* ---------- Ações ---------- */
function onIntensity() {
  setIntensity(el.slider.value / 100);
  el.slider.style.setProperty('--p', `${el.slider.value}%`);
  el.lvlName.textContent = levelName(S.k);
  strikeWithin(S.p.lmax * 1000);
}

function nudgeIntensity(delta) {
  el.slider.value = Math.max(0, Math.min(100, +el.slider.value + delta));
  onIntensity();
}

const fireBolt = () => triggerLightning(true);

let segRequested = false;
function toggleTornado() {
  const on = !tornadoActive();
  setTornado(on);
  el.tornadoBtn.classList.toggle('on', on);
  el.tornadoBtn.querySelector('.lbl').textContent = on ? 'Dissipar Tornado' : 'Formar Tornado';
  el.tornadoBtn.title = `${on ? 'Dissipar' : 'Formar'} tornado (T)`;
  if (!on) { toast('🌤️ O tornado está se dissipando…'); return; }

  toast('🌪️ Um tornado está se formando ao fundo… (cerca de 15 s)');
  // Carrega o recorte de pessoas só na primeira vez (e só com câmera).
  if (S.camOn && !segRequested) {
    segRequested = true;
    loadSegmenter()
      .then(() => toast('✅ Recorte ativo: o tornado aparece atrás das pessoas'))
      .catch((e) => {
        console.warn('Recorte indisponível:', e);
        segRequested = false;   // tenta de novo na próxima vez
        toast('⚠️ Sem acesso ao recorte (verifique a internet). O tornado aparece por cima, mais transparente.');
      });
  }
}

export function setSound(on) {
  const active = sound.setOn(on);
  el.sndBtn.querySelector('.ic').textContent = active ? '🔊' : '🔇';
  el.sndBtn.classList.toggle('on', active);
  el.sndBtn.title = `${active ? 'Desligar' : 'Ligar'} som (M)`;
}

async function snapshot() {
  el.shutter.classList.remove('go');
  void el.shutter.offsetWidth;           // reinicia a animação
  el.shutter.classList.add('go');
  try {
    toast(`📸 Foto salva: ${await takeSnapshot()}`);
  } catch {
    toast('Não foi possível gerar a foto 😕');
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function setUiHidden(hidden) {
  S.uiHidden = hidden;
  el.bar.classList.toggle('off', hidden);
  document.body.classList.toggle('ui-hidden', hidden);
  if (hidden) toast('Interface oculta — mexa o mouse e clique em 🎛️ ou aperte <kbd>H</kbd>');
}

/** Mostra a barra ao sair da tela de boas-vindas. */
export function showBar() {
  S.entered = true;
  el.bar.classList.remove('off');
}

/* ---------- Teclado ---------- */
const SHORTCUTS = {
  r: fireBolt, l: fireBolt,
  f: snapshot, p: snapshot,
  t: toggleTornado,
  m: () => setSound(!sound.on),
  h: () => setUiHidden(!S.uiHidden),
  arrowup: () => nudgeIntensity(5), arrowright: () => nudgeIntensity(5),
  arrowdown: () => nudgeIntensity(-5), arrowleft: () => nudgeIntensity(-5),
};

function onKey(e) {
  if (!S.entered || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.target === el.slider && key.startsWith('arrow')) return; // o slider já trata as setas
  const action = SHORTCUTS[key];
  if (action) { e.preventDefault(); action(); }
}

/* ---------- Inicialização ---------- */
export function initControls() {
  el.slider.addEventListener('input', onIntensity);
  el.boltBtn.addEventListener('click', fireBolt);
  el.tornadoBtn.addEventListener('click', toggleTornado);
  el.snapBtn.addEventListener('click', snapshot);
  el.sndBtn.addEventListener('click', () => setSound(!sound.on));
  el.fsBtn.addEventListener('click', toggleFullscreen);
  el.hideBtn.addEventListener('click', () => setUiHidden(true));
  el.showUi.addEventListener('click', () => setUiHidden(false));
  window.addEventListener('keydown', onKey);

  // cursor e botão "mostrar" aparecem só enquanto o mouse se mexe
  let activeTimer = 0;
  window.addEventListener('pointermove', () => {
    document.body.classList.add('active');
    clearTimeout(activeTimer);
    activeTimer = setTimeout(() => document.body.classList.remove('active'), 2200);
  }, { passive: true });

  onIntensity();
}
