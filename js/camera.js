/**
 * Acesso à webcam.
 */
import { dom } from './scene.js';
import { S } from './state.js';

export class CameraError extends Error {
  /** kind: 'blocked' | 'notfound' | 'busy' | 'insecure' | 'generic' */
  constructor(kind, detail = '') {
    super(kind);
    this.kind = kind;
    this.detail = detail;
  }
}

function classify(name) {
  if (['NotAllowedError', 'SecurityError', 'PermissionDeniedError'].includes(name)) return 'blocked';
  if (['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError'].includes(name)) return 'notfound';
  if (['NotReadableError', 'TrackStartError', 'AbortError'].includes(name)) return 'busy';
  return 'generic';
}

/** Liga a câmera e mostra o vídeo. Lança CameraError em caso de falha. */
export async function startCamera() {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new CameraError('insecure');

  let stream;
  try {
    // Pede Full HD como preferência (o padrão costuma ser 640×480, que fica borrado em tela cheia).
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: 'user' },
      audio: false,
    });
  } catch (err) {
    if (err.name !== 'OverconstrainedError') throw new CameraError(classify(err.name), err.name);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    } catch (err2) {
      throw new CameraError(classify(err2.name), err2.name);
    }
  }

  dom.video.srcObject = stream;
  await dom.video.play().catch(() => {});
  dom.video.classList.add('on');
  S.camOn = true;
}
