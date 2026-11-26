/**
 * Tela de boas-vindas e mensagens amigáveis quando a câmera falha.
 */
import { $ } from '../utils.js';
import { sound } from '../audio.js';
import { startCamera } from '../camera.js';
import { setSound, showBar } from './controls.js';
import { strikeWithin } from '../effects/lightning.js';

const el = {
  welcome: $('#welcome'),
  intro: $('#introBox'),
  err: $('#errBox'),
  errTitle: $('#errTitle'),
  errText: $('#errText'),
  errSteps: $('#errSteps'),
  startBtn: $('#startBtn'),
  sndChk: $('#sndChk'),
  retryBtn: $('#retryBtn'),
  noCamBtn: $('#noCamBtn'),
};
const START_LABEL = el.startBtn.textContent;

const ERRORS = {
  blocked: {
    title: '🔒 A câmera foi bloqueada',
    text: 'Sem problemas! O navegador só precisa da sua permissão para usar a câmera. Para liberar:',
    steps: [
      'Clique no ícone de <b>cadeado</b> (ou ⓘ / 🎥) à esquerda do endereço do site.',
      'Em <b>Câmera</b>, escolha <b>Permitir</b>.',
      'Recarregue a página (<kbd>F5</kbd>) ou clique em “Tentar novamente”.',
    ],
  },
  notfound: {
    title: '📷 Nenhuma câmera encontrada',
    text: 'Não encontramos uma webcam conectada a este computador.',
    steps: [
      'Verifique se a webcam está conectada (e se a tampa de privacidade está aberta).',
      'Conecte a câmera e clique em “Tentar novamente”.',
      'Você também pode continuar sem câmera e ver só a tempestade.',
    ],
  },
  busy: {
    title: '⏳ A câmera está ocupada',
    text: 'Outro programa parece estar usando a câmera agora.',
    steps: ['Feche apps como Teams, Zoom, Meet ou outra aba que use a câmera.', 'Clique em “Tentar novamente”.'],
  },
  insecure: {
    title: '🌐 Abra a página por um servidor',
    text: 'Por segurança, os navegadores só liberam a câmera em páginas <b>https://</b> ou em <b>localhost / 127.0.0.1</b>.',
    steps: [
      'No VS Code, clique com o botão direito em <b>index.html</b> → <b>Open with Live Server</b>, ou',
      'publique a pasta em um endereço https://.',
    ],
  },
  generic: {
    title: '😕 Não deu para abrir a câmera',
    text: 'Algo inesperado aconteceu ao acessar a webcam.',
    steps: [
      'Confira as permissões de câmera do navegador e do Windows (Configurações → Privacidade → Câmera).',
      'Clique em “Tentar novamente”.',
    ],
  },
};

function showError(kind, detail) {
  const e = ERRORS[kind] ?? ERRORS.generic;
  el.errTitle.innerHTML = e.title;
  el.errText.innerHTML = e.text + (kind === 'generic' && detail ? ` <small style="opacity:.6">(${detail})</small>` : '');
  el.errSteps.innerHTML = e.steps.map((s) => `<li>${s}</li>`).join('');
  el.intro.classList.add('hidden');
  el.err.classList.remove('hidden');
}

function enter() {
  el.welcome.classList.add('gone');
  showBar();
  if (el.sndChk.checked) setSound(true);
  strikeWithin(1800);   // primeiro raio logo após entrar
}

/** Tela cheia precisa ser pedida dentro do clique (antes de qualquer await). */
function goFullscreen() {
  const root = document.documentElement;
  if (document.fullscreenElement) return;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (request) Promise.resolve(request.call(root, { navigationUI: 'hide' })).catch(() => {});
}

async function onStart() {
  goFullscreen();
  // O áudio precisa ser criado dentro do clique, antes de esperar a permissão da câmera.
  if (el.sndChk.checked) sound.init();
  el.startBtn.disabled = true;
  el.startBtn.textContent = '⏳ Aguardando permissão…';
  try {
    await startCamera();
    enter();
  } catch (err) {
    showError(err.kind ?? 'generic', err.detail ?? err.name);
  } finally {
    el.startBtn.disabled = false;
    el.startBtn.textContent = START_LABEL;
  }
}

export function initWelcome() {
  el.startBtn.addEventListener('click', onStart);
  el.retryBtn.addEventListener('click', () => {
    el.err.classList.add('hidden');
    el.intro.classList.remove('hidden');
    onStart();
  });
  el.noCamBtn.addEventListener('click', () => {
    goFullscreen();
    if (el.sndChk.checked) sound.init();
    enter();
  });
}
