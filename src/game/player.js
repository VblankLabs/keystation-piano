// Transporte + lógica de aprendizaje.
//
// Modos:
//  - 'listen' : la app toca todo, tú miras.
//  - 'wait'   : la música se detiene en cada nota hasta que la tocas (ideal para aprender).
//  - 'play'   : tiempo real; puntúa precisión. Las notas que no toques se pierden.
//
// Manos: 'both' | 'R' | 'L'. La mano que no practicas la toca la app.

import { CONFIG } from '../config.js';
import { pedalRequiredAt } from '../song/song.js';

export class Player {
  constructor({ onAutoOn, onAutoOff, onAutoPedal, onBeat, onEnd, onMiss, onLoopComplete } = {}) {
    this.song = null;
    this.t = 0;
    this.playing = false;
    this.speed = 1;
    this.leadIn = CONFIG.leadIn;
    this.mode = 'wait';
    this.hands = 'both';
    this.loop = null; // { a, b }
    this.loopErrors = 0;
    this.metronome = false;
    this.waiting = false;
    this.cb = { onAutoOn, onAutoOff, onAutoPedal, onBeat, onEnd, onMiss, onLoopComplete };
    this.pedalAuto = false; // true = la app pisa el pedal de la canción por ti
    this.autoPedalDown = false;
    this.autoActive = new Map(); // note.id -> note
    this.resetStats();
  }

  resetStats() {
    this.stats = { perfect: 0, good: 0, ok: 0, miss: 0, wrong: 0, combo: 0, maxCombo: 0, score: 0 };
    this.loopErrors = 0;
  }

  load(song) {
    this.stop();
    this.song = song;
    this.seek(-this.leadIn);
  }

  isLearner(note) {
    if (this.mode === 'listen') return false;
    if (note.hand === 'X') return false; // acompañamiento (voz, otros instrumentos)
    return this.hands === 'both' || this.hands === note.hand;
  }

  get learnerNotes() {
    return this.song ? this.song.notes.filter((n) => this.isLearner(n)) : [];
  }

  play() {
    if (!this.song) return;
    if (this.t >= this.song.duration) this.restart();
    this.playing = true;
  }
  pause() {
    this.playing = false;
    this.#stopAuto();
  }
  toggle() {
    this.playing ? this.pause() : this.play();
  }
  stop() {
    this.pause();
    this.t = 0;
  }
  restart() {
    this.resetStats();
    this.seek(this.loop ? this.loop.a - Math.min(1, this.leadIn) : -this.leadIn);
  }

  seek(time) {
    this.#stopAuto();
    if (!this.song) return;
    this.t = Math.max(-this.leadIn, Math.min(time, this.song.duration)) || 0;
    for (const n of this.song.notes) {
      n.state = n.time < this.t - 0.001 ? 'past' : 'pending';
      n.rating = null;
      n.started = n.time < this.t - 0.001;
    }
    this.beatIdx = this.song.beats.findIndex((b) => b.time >= this.t);
    if (this.beatIdx < 0) this.beatIdx = this.song.beats.length;
    this.waiting = false;
    this.loopErrors = 0;
  }

  setMode(mode) {
    this.mode = mode;
    this.seek(this.t);
  }
  setHands(h) {
    this.hands = h;
    this.seek(this.t);
  }

  /** Avanza el tiempo. dt en segundos reales. */
  update(dt) {
    const s = this.song;
    if (!s || !this.playing) return;
    let next = this.t + dt * this.speed;
    this.waiting = false;

    // ── modo esperar: congelar en la primera nota pendiente del alumno
    if (this.mode === 'wait') {
      for (const n of s.notes) {
        if (n.time > next) break;
        if (n.state === 'pending' && this.isLearner(n)) {
          next = Math.max(this.t, n.time);
          this.waiting = true;
          break;
        }
      }
    }

    // ── modo tiempo real: notas no tocadas a tiempo = fallo
    if (this.mode === 'play') {
      for (const n of s.notes) {
        if (n.time > next) break;
        if (n.state === 'pending' && this.isLearner(n) && n.time + CONFIG.hitWindow.late < next) {
          n.state = 'miss';
          this.stats.miss++;
          this.loopErrors++;
          this.stats.combo = 0;
          this.cb.onMiss?.(n);
        }
      }
    }

    // ── auto-reproducción (mano que no practicas, o todo en modo escuchar)
    for (const n of s.notes) {
      if (n.time > next) break;
      if (!n.started && n.time >= this.t - 0.05 && !this.isLearner(n)) {
        n.started = true;
        n.state = 'auto';
        this.autoActive.set(n.id, n);
        this.cb.onAutoOn?.(n);
      }
    }
    for (const n of [...this.autoActive.values()]) {
      if (n.time + n.duration <= next) {
        this.autoActive.delete(n.id);
        // no cortar si otra nota automática solapada sigue tocando la misma tecla
        const stillHeld = [...this.autoActive.values()].some((o) => o.midi === n.midi);
        if (!stillHeld) this.cb.onAutoOff?.(n);
      }
    }

    // ── pedal de la canción (automático en "Escuchar" o si lo eliges)
    if (s.pedal?.length && (this.mode === 'listen' || this.pedalAuto)) {
      this.#setAutoPedal(pedalRequiredAt(s, next));
    } else this.#setAutoPedal(false);

    // ── metrónomo
    while (this.beatIdx < s.beats.length && s.beats[this.beatIdx].time <= next) {
      const b = s.beats[this.beatIdx++];
      if (this.metronome) this.cb.onBeat?.(b);
    }

    this.t = next;

    if (this.loop && this.t >= this.loop.b) {
      const clean = this.loopErrors === 0 && this.mode !== 'listen';
      this.seek(this.loop.a);
      this.cb.onLoopComplete?.({ clean });
    } else if (this.t > s.duration + 0.8) {
      this.pause();
      this.cb.onEnd?.(this.results());
    }
  }

  /** El alumno tocó una nota. Devuelve { note, rating } o { wrong: true } o null (sin canción/pausa). */
  userNoteOn(midi) {
    const s = this.song;
    if (!s || !this.playing || this.mode === 'listen') return null;
    const W = CONFIG.hitWindow;
    const maxLook = Math.max(W.late, CONFIG.waitEarlyWindow);

    // En modo "Aprender", solo se puede acertar el acorde pendiente más cercano (no saltar a compases futuros)
    let waitCutoff = Infinity;
    if (this.mode === 'wait') {
      for (const n of s.notes) {
        if (n.time > this.t + CONFIG.waitEarlyWindow) break;
        if (n.state === 'pending' && this.isLearner(n)) {
          waitCutoff = n.time + 0.04;
          break;
        }
      }
    }

    let best = null;
    let bestDiff = Infinity;
    for (const n of s.notes) {
      if (n.time > this.t + maxLook) break;
      if (n.state !== 'pending' || n.midi !== midi || !this.isLearner(n)) continue;
      const diff = Math.abs(n.time - this.t);
      const ok = this.mode === 'wait' ? n.time <= waitCutoff && n.time <= this.t + CONFIG.waitEarlyWindow : diff <= W.late;
      if (ok && diff < bestDiff) {
        best = n;
        bestDiff = diff;
      }
    }
    if (!best) {
      this.stats.wrong++;
      this.loopErrors++;
      this.stats.combo = 0;
      return { wrong: true };
    }
    const rating = this.mode === 'wait' ? 'perfect' : bestDiff <= W.perfect ? 'perfect' : bestDiff <= W.good ? 'good' : 'ok';
    best.state = 'hit';
    best.rating = rating;
    best.started = true;
    const st = this.stats;
    st[rating]++;
    st.combo++;
    st.maxCombo = Math.max(st.maxCombo, st.combo);
    st.score += { perfect: 100, good: 70, ok: 40 }[rating] * (1 + Math.min(st.combo, 50) / 25);
    return { note: best, rating };
  }

  get accuracy() {
    const st = this.stats;
    const hits = st.perfect + st.good + st.ok;
    const total = hits + st.miss + st.wrong;
    return total ? (st.perfect + st.good * 0.8 + st.ok * 0.5) / total : 1;
  }

  /** Progreso 0..1 de las notas del alumno. */
  get progress() {
    return this.song ? Math.max(0, Math.min(1, this.t / this.song.duration)) : 0;
  }

  results() {
    const acc = this.accuracy;
    const stars = acc >= 0.95 ? 5 : acc >= 0.85 ? 4 : acc >= 0.7 ? 3 : acc >= 0.5 ? 2 : 1;
    return { ...this.stats, accuracy: acc, stars, mode: this.mode };
  }

  #stopAuto() {
    const seen = new Set();
    for (const n of this.autoActive.values()) {
      if (!seen.has(n.midi)) {
        seen.add(n.midi);
        this.cb.onAutoOff?.(n);
      }
    }
    this.autoActive.clear();
    this.#setAutoPedal(false);
  }

  #setAutoPedal(down) {
    if (down === this.autoPedalDown) return;
    this.autoPedalDown = down;
    this.cb.onAutoPedal?.(down);
  }
}
