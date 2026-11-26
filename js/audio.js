/**
 * Áudio 100% procedural (Web Audio API): chuva, vento e trovões. Nenhum arquivo externo.
 */
import { S, view } from './state.js';
import { rand, clamp } from './utils.js';

const UPDATE_INTERVAL = 0.1; // s — o som não precisa ser atualizado a cada quadro

class StormSound {
  constructor() {
    this.ac = null;
    this.on = false;
    this.tick = 0;
  }

  /** Precisa ser chamado dentro de um clique (política de autoplay dos navegadores). */
  init() {
    if (this.ac) { this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = (this.ac = new AC());

    const { white, pink } = this.#makeNoise(ac, 4);
    this.white = white;

    const loop = (buf) => {
      const s = ac.createBufferSource();
      s.buffer = buf; s.loop = true;
      s.start(0, Math.random() * 3);
      return s;
    };
    const filter = (type, freq, q) => {
      const f = ac.createBiquadFilter();
      f.type = type; f.frequency.value = freq;
      if (q) f.Q.value = q;
      return f;
    };
    const gain = () => { const g = ac.createGain(); g.gain.value = 0; return g; };

    this.master = gain();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ac.destination);

    // chiado da chuva (ruído rosa)
    this.rainG = gain();
    loop(pink).connect(filter('highpass', 450)).connect(filter('lowpass', 7500)).connect(this.rainG).connect(this.master);
    // corpo grave da chuva (ruído "marrom": branco com passa-baixa)
    this.bodyG = gain();
    loop(white).connect(filter('lowpass', 220, 0.5)).connect(filter('lowpass', 500)).connect(this.bodyG).connect(this.master);
    // vento: passa-banda que acompanha as rajadas
    this.windF = filter('bandpass', 400, 0.9);
    this.windG = gain();
    loop(pink).connect(this.windF).connect(this.windG).connect(this.master);
    // ronco do tornado ("trem de carga"): ruído grave com banda oscilando devagar
    const roarF = filter('bandpass', 170, 0.8);
    const lfo = ac.createOscillator();
    const lfoDepth = ac.createGain();
    lfo.frequency.value = 0.27;
    lfoDepth.gain.value = 60;
    lfo.connect(lfoDepth).connect(roarF.frequency);
    lfo.start();
    this.roarG = gain();
    loop(white).connect(filter('lowpass', 450)).connect(roarF).connect(this.roarG).connect(this.master);
  }

  #makeNoise(ac, seconds) {
    const len = ac.sampleRate * seconds;
    const white = ac.createBuffer(2, len, ac.sampleRate);
    const pink = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const w = white.getChannelData(ch), pk = pink.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {           // ruído rosa (filtro de Paul Kellet)
        const x = Math.random() * 2 - 1;
        w[i] = x;
        b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759;
        b2 = 0.969 * b2 + x * 0.153852;    b3 = 0.8665 * b3 + x * 0.3104856;
        b4 = 0.55 * b4 + x * 0.5329522;    b5 = -0.7616 * b5 - x * 0.016898;
        pk[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
        b6 = x * 0.115926;
      }
    }
    return { white, pink };
  }

  setOn(v) {
    if (v) this.init();
    if (!this.ac) return false;
    this.on = v;
    this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ac.currentTime, 0.35);
    return v;
  }

  update(dt) {
    if (!this.on) return;
    this.tick += dt;
    if (this.tick < UPDATE_INTERVAL) return;
    this.tick = 0;
    const t = this.ac.currentTime, k = S.k;
    const wn = clamp(S.wind / (1420 * view.SC), 0, 1.4);
    this.rainG.gain.setTargetAtTime(0.12 + 0.42 * k, t, 0.4);
    this.bodyG.gain.setTargetAtTime(0.35 + 1.2 * k, t, 0.4);
    this.windG.gain.setTargetAtTime((0.04 + 0.55 * k) * (0.5 + wn), t, 0.3);
    this.windF.frequency.setTargetAtTime(220 + 900 * wn, t, 0.4);
    this.roarG.gain.setTargetAtTime(2.2 * S.tornado ** 1.5, t, 0.5);
  }

  /** power 0–1 · dist 0 (perto) a 1 (longe) · delay em segundos */
  thunder(power, dist, delay) {
    if (!this.on) return;
    const ac = this.ac, t = ac.currentTime + delay;
    const out = ac.createGain();
    out.connect(this.master);
    const v = (x) => Math.max(0.001, x);

    // estrondo: ruído com passa-baixa descendo + "ondas" de volume
    const src = ac.createBufferSource();
    src.buffer = this.white; src.loop = true;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(dist < 0.35 ? 1600 : 700, t);
    lp.frequency.exponentialRampToValueAtTime(80, t + 3);
    const lp2 = ac.createBiquadFilter();
    lp2.type = 'lowpass'; lp2.frequency.value = 900;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v(power * 2.2), t + 0.04 + dist * 0.25);
    let tt = t + 0.25 + dist * 0.3;
    const bumps = 3 + ((Math.random() * 4) | 0);
    for (let i = 0; i < bumps; i++) {
      tt += rand(0.2, 0.65);
      g.gain.exponentialRampToValueAtTime(v(power * rand(0.5, 1.6) * (1 - i / (bumps + 1))), tt);
    }
    const end = tt + rand(1.6, 3.2);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(lp).connect(lp2).connect(g).connect(out);
    src.start(t, Math.random() * 3);
    src.stop(end + 0.1);

    // sub-grave
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(58, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 1.4);
    const og = ac.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(v(0.7 * power * (1 - dist * 0.6)), t + 0.06);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(og).connect(out);
    o.start(t); o.stop(t + 1.7);

    // estalo seco, só para raios próximos
    if (dist < 0.4) {
      const c = ac.createBufferSource();
      c.buffer = this.white;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 1800;
      const cg = ac.createGain();
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.exponentialRampToValueAtTime(v(0.5 * power), t + 0.008);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      c.connect(hp).connect(cg).connect(out);
      c.start(t, Math.random() * 3); c.stop(t + 0.25);
    }
  }
}

export const sound = new StormSound();
