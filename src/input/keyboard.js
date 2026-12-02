// Tocar con el teclado del ordenador (dos filas = ~2.5 octavas).
// ←/→ cambian de octava, Shift izquierdo = pedal de sustain.

import { CONFIG } from '../config.js';

export class ComputerKeyboard {
  constructor({ onNoteOn, onNoteOff, onSustain, onOctave }) {
    this.cfg = CONFIG.computerKeyboard;
    this.octave = 0;
    this.enabled = true;
    this.down = new Map(); // code -> midi
    this.h = { onNoteOn, onNoteOff, onSustain, onOctave };
    this.map = new Map();
    this.cfg.lower.forEach((code, i) => this.map.set(code, i));
    this.cfg.upper.forEach((code, i) => this.map.set(code, i + 12));

    window.addEventListener('keydown', (e) => this.#down(e));
    window.addEventListener('keyup', (e) => this.#up(e));
    window.addEventListener('blur', () => {
      this.releaseAll();
      this.h.onSustain?.(false);
    });
  }

  #typing(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  }

  #down(e) {
    if (!this.enabled || this.#typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === this.cfg.sustainKey) return this.h.onSustain?.(true);
    if (e.code === this.cfg.octaveDown || e.code === this.cfg.octaveUp) {
      e.preventDefault();
      this.releaseAll();
      this.octave = Math.max(-3, Math.min(3, this.octave + (e.code === this.cfg.octaveUp ? 1 : -1)));
      return this.h.onOctave?.(this.octave);
    }
    if (!this.map.has(e.code) || e.repeat) return;
    e.preventDefault();
    if (this.down.has(e.code)) return;
    const midi = this.cfg.baseOctaveNote + this.octave * 12 + this.map.get(e.code);
    this.down.set(e.code, midi);
    this.h.onNoteOn?.(midi, this.cfg.velocity);
  }

  #up(e) {
    if (e.code === this.cfg.sustainKey) return this.h.onSustain?.(false);
    const midi = this.down.get(e.code);
    if (midi === undefined) return;
    this.down.delete(e.code);
    // si otra tecla distinta sigue pulsando la misma nota (p. ej. ',' y 'Q'), no cortarla
    if (![...this.down.values()].includes(midi)) this.h.onNoteOff?.(midi);
  }

  releaseAll() {
    for (const midi of this.down.values()) this.h.onNoteOff?.(midi);
    this.down.clear();
  }

  /** Etiqueta de tecla de ordenador para una nota (para pintarla en el piano). */
  labelFor(midi) {
    const off = midi - (this.cfg.baseOctaveNote + this.octave * 12);
    for (const [code, i] of this.map) {
      if (i === off) return code.replace('Key', '').replace('Digit', '').replace('Comma', ',').replace('Period', '.').replace('Semicolon', 'Ñ').replace('Slash', '-').replace('BracketLeft', '´').replace('BracketRight', '+').replace('Equal', '¡');
    }
    return null;
  }
}
