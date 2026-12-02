// Motor de audio: instrumento interno + pedal de sustain + reverb + metrónomo.
//
//  instrumento ─► bus ─┬─► seco ───────────┐
//                      └─► reverb ─► húmedo ┴─► compresor ─► volumen ─► altavoces

import { getInstrument } from './instruments.js';

export class AudioEngine {
  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.instrument = null;
    this.instrumentId = null;
    this.cache = new Map();
    this.loadedIds = new Set();
    this.voices = new Map(); // midi -> stopFn
    this.held = new Set(); // teclas físicamente presionadas
    this.sustain = false;
    this.velocityCurve = 1; // <1 = más sensible, >1 = más duro
    this.onLoadProgress = () => {};

    const c = this.ctx;
    this.bus = c.createGain();
    this.dry = c.createGain();
    this.wet = c.createGain();
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.#impulse(2.6, 2.2);
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -10;
    this.comp.ratio.value = 3;
    this.comp.attack.value = 0.005;
    this.comp.release.value = 0.2;
    this.master = c.createGain();

    this.bus.connect(this.dry).connect(this.comp);
    this.bus.connect(this.reverb).connect(this.wet).connect(this.comp);
    this.comp.connect(this.master).connect(c.destination);

    this.setReverb(0.22);
    this.setVolume(0.85);
  }

  #loadSeq = 0;

  async resume() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  isLoaded(id) {
    return this.loadedIds.has(getInstrument(id).id);
  }

  /** Carga (o reutiliza de caché) un instrumento del catálogo. */
  async load(id) {
    const def = getInstrument(id);
    const seq = ++this.#loadSeq;
    this.allNotesOff();
    let inst = this.cache.get(def.id);
    if (!inst) {
      inst = def.create(this.ctx, {
        destination: this.bus,
        onLoadProgress: (p) => {
          if (seq === this.#loadSeq) this.onLoadProgress(p, def);
        },
      });
      this.cache.set(def.id, inst);
    }
    try {
      await (inst.ready ?? inst.load);
      this.loadedIds.add(def.id);
    } catch (e) {
      if (this.cache.get(def.id) === inst) this.cache.delete(def.id);
      this.loadedIds.delete(def.id);
      throw e;
    }
    if (seq !== this.#loadSeq) return def;
    this.instrumentId = def.id;
    this.instrument = inst;
    return def;
  }

  #vel(v) {
    const n = Math.max(1, Math.min(127, v)) / 127;
    return Math.round(Math.pow(n, this.velocityCurve) * 127);
  }

  noteOn(midi, velocity = 96) {
    if (!this.instrument) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.voices.get(midi)?.(this.ctx.currentTime + 0.01); // re-ataque de la misma nota
    const stop = this.instrument.start({ note: midi, velocity: this.#vel(velocity) });
    this.voices.set(midi, stop);
    this.held.add(midi);
  }

  noteOff(midi) {
    this.held.delete(midi);
    if (this.sustain) return; // se libera al soltar el pedal
    this.#release(midi);
  }

  #release(midi) {
    const stop = this.voices.get(midi);
    if (stop) {
      stop();
      this.voices.delete(midi);
    }
  }

  setSustain(on) {
    this.sustain = on;
    if (!on) {
      for (const midi of [...this.voices.keys()]) if (!this.held.has(midi)) this.#release(midi);
    }
  }

  allNotesOff() {
    for (const stop of this.voices.values()) stop?.();
    this.voices.clear();
    this.held.clear();
    this.instrument?.stop?.();
  }

  setVolume(v) {
    this.volume = v;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  setReverb(mix) {
    this.reverbMix = mix;
    const t = this.ctx.currentTime;
    this.dry.gain.setTargetAtTime(1 - mix * 0.35, t, 0.02);
    this.wet.gain.setTargetAtTime(mix * 1.4, t, 0.02);
  }

  /** Clic de metrónomo (sintetizado, sin samples). */
  click(accent = false, when = this.ctx.currentTime) {
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const c = this.ctx;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.frequency.value = accent ? 1760 : 1180;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.28, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
    osc.connect(g).connect(this.comp);
    osc.start(when);
    osc.stop(when + 0.08);
  }

  /** Respuesta al impulso estéreo sintética para una sala cálida. */
  #impulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // ruido filtrado (paso bajo simple) para un sonido menos metálico
        lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45;
        const early = i < rate * 0.012 ? 0 : 1; // pre-delay
        d[i] = lp * Math.pow(1 - t, decay) * early;
      }
    }
    return buf;
  }
}
