/**
 * Recorte de pessoas com IA (MediaPipe Selfie Segmenter), para desenhar o tornado ATRÁS delas.
 * A biblioteca e o modelo são baixados da internet só quando o tornado é ligado pela primeira vez.
 * O vídeo é processado localmente — nenhuma imagem sai do computador.
 */
const VERSION = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const INTERVAL_MS = 33;           // ~30 recortes por segundo bastam
const EDGE_LOW = 0.3, EDGE_HIGH = 0.7;  // suavização da borda da máscara

/** Máscara atual: alfa = pessoa (em coordenadas do vídeo, sem espelho). */
export const maskCanvas = document.createElement('canvas');
const mctx = maskCanvas.getContext('2d', { willReadFrequently: false });
let imgData = null;

/**
 * coverLeft/coverRight: quanto de "pessoa" há em cada metade da imagem ORIGINAL da câmera
 * (sem espelho — na tela, a metade esquerda do vídeo aparece à direita).
 */
export const seg = { ready: false, hasMask: false, coverLeft: 0, coverRight: 0 };

let segmenter = null;
let loading = null;
let lastRun = 0;
let lastTs = -1;

/** Carrega a biblioteca e o modelo (uma vez). Retorna uma Promise. */
export function loadSegmenter() {
  if (loading) return loading;
  loading = (async () => {
    const { FilesetResolver, ImageSegmenter } = await import(`${CDN}/vision_bundle.mjs`);
    const fileset = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
    try {
      segmenter = await ImageSegmenter.createFromOptions(fileset, options('GPU'));
    } catch {
      segmenter = await ImageSegmenter.createFromOptions(fileset, options('CPU'));
    }
    seg.ready = true;
  })();
  loading.catch(() => { loading = null; });   // permite tentar de novo depois
  return loading;
}

function copyMask(result) {
  const mask = result.confidenceMasks?.[0];
  if (!mask) return;
  const { width: w, height: h } = mask;
  if (maskCanvas.width !== w || maskCanvas.height !== h) {
    maskCanvas.width = w;
    maskCanvas.height = h;
    imgData = mctx.createImageData(w, h);
  }
  const conf = mask.getAsFloat32Array();
  const px = imgData.data;
  const span = 255 / (EDGE_HIGH - EDGE_LOW);
  const half = w / 2;
  let left = 0, right = 0;
  for (let i = 0, j = 3, x = 0; i < conf.length; i++, j += 4) {
    const c = conf[i];
    px[j] = c <= EDGE_LOW ? 0 : c >= EDGE_HIGH ? 255 : (c - EDGE_LOW) * span;
    if (x < half) left += c; else right += c;
    if (++x === w) x = 0;
  }
  mctx.putImageData(imgData, 0, 0);
  const total = conf.length / 2;
  seg.coverLeft = left / total;     // 0 (vazio) a 1 (metade toda ocupada)
  seg.coverRight = right / total;
  seg.hasMask = true;
}

/** Atualiza a máscara a partir do vídeo (limitado a ~30 vezes por segundo). */
export function updateMask(video, now) {
  if (!segmenter || video.readyState < 2 || now - lastRun < INTERVAL_MS) return;
  lastRun = now;
  lastTs = Math.max(lastTs + 1, Math.round(now));   // timestamps precisam ser crescentes
  try {
    segmenter.segmentForVideo(video, lastTs, copyMask);
  } catch (e) {
    console.warn('Falha no recorte:', e);
  }
}
