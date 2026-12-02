// Render en <canvas>: notas cayendo, teclado, haces de luz, partículas.
// Todo se dibuja en una sola pasada por frame (60/120 fps).

import { CONFIG, isBlack, noteName } from '../config.js';
import { t as tr } from '../i18n.js';
import { KeyLayout } from './layout.js';
import { pedalRequiredAt } from '../song/song.js';
import { Particles } from './particles.js';

const C = CONFIG.colors;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = new Particles();
    this.userKeys = new Map(); // midi -> { colors, since }
    this.autoKeys = new Map();
    this.flash = new Map(); // midi -> { color, life }
    this.gutter = 46; // carril del pedal a la izquierda
    this.pedal = { user: false, auto: false, since: 0 }; // estado para dibujar
    this.trails = []; // notas libres que suben
    this.popups = [];
    this.opts = { noteNames: true, keyLabels: false, lookahead: CONFIG.lookahead, freeTrails: true };
    this.labelFor = () => null;
    this.range = { low: 36, high: 84, physLow: 36, physHigh: 84 };
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  setRange(low, high, physLow = low, physHigh = high) {
    this.range = { low, high, physLow, physHigh };
    this.resize();
  }

  /** Actualiza la ventana resaltada del teclado físico (sin recalcular el layout). */
  setPhysicalWindow(physLow, physHigh) {
    this.range.physLow = physLow;
    this.range.physHigh = physHigh;
  }

  /** Amplía el rango visible si tocas fuera (p. ej. con los botones de octava). */
  ensureVisible(midi) {
    const r = this.range;
    if (midi >= r.low && midi <= r.high) return false;
    const low = Math.max(0, Math.min(r.low, Math.floor(midi / 12) * 12));
    const high = Math.min(127, Math.max(r.high, Math.floor(midi / 12) * 12 + 12));
    this.setRange(low, high, r.physLow, r.physHigh);
    return true;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = new KeyLayout(this.range.low, this.range.high, this.w - this.gutter, this.gutter);
    this.kbH = Math.min(this.h * 0.24, this.layout.whiteW * 5.6, 220);
    this.kbTop = this.h - this.kbH;
    this.hitY = this.kbTop - 2;
    this.#buildGradients();
  }

  /** Precalcula gradientes estáticos para evitar crear ~100 objetos por frame. */
  #buildGradients() {
    const { ctx, hitY, kbTop, kbH } = this;
    const bh = kbH * 0.62;

    const bg = ctx.createLinearGradient(0, 0, 0, hitY);
    bg.addColorStop(0, '#05060f');
    bg.addColorStop(1, '#0b1023');

    const glow = ctx.createLinearGradient(0, hitY - 160, 0, hitY);
    glow.addColorStop(0, 'rgba(56,189,248,0)');
    glow.addColorStop(1, 'rgba(56,189,248,0.07)');

    const whiteKey = ctx.createLinearGradient(0, kbTop, 0, kbTop + kbH);
    whiteKey.addColorStop(0, '#cbd5e1');
    whiteKey.addColorStop(0.08, '#f8fafc');
    whiteKey.addColorStop(0.92, '#f1f5f9');
    whiteKey.addColorStop(1, '#94a3b8');

    const blackKey = ctx.createLinearGradient(0, kbTop, 0, kbTop + bh);
    blackKey.addColorStop(0, '#1e293b');
    blackKey.addColorStop(0.85, '#0b1120');
    blackKey.addColorStop(1, '#334155');

    const felt = ctx.createLinearGradient(0, kbTop - 1, 0, kbTop + 6);
    felt.addColorStop(0, 'rgba(56,189,248,0.6)');
    felt.addColorStop(1, 'rgba(56,189,248,0)');

    this.grads = { bg, glow, whiteKey, blackKey, felt };
  }

  // ── eventos de teclas ───────────────────────────────────────
  keyDown(midi, colors, source = 'user', velocity = 100) {
    const map = source === 'auto' ? this.autoKeys : this.userKeys;
    map.set(midi, { colors, since: performance.now(), velocity });
    if (source !== 'auto' && this.opts.freeTrails && this.freeMode) {
      this.trails.push({ midi, start: performance.now(), end: null, colors });
    }
    if (CONFIG.effects.particles) this.burst(midi, colors[0], 0.4 + (velocity / 127) * 0.8);
  }

  keyUp(midi, source = 'user') {
    const map = source === 'auto' ? this.autoKeys : this.userKeys;
    map.delete(midi);
    if (source !== 'auto') {
      const now = performance.now();
      for (const t of this.trails) if (t.midi === midi && t.end === null) t.end = now;
    }
  }

  clearKeys() {
    this.userKeys.clear();
    this.autoKeys.clear();
    const now = performance.now();
    for (const t of this.trails) if (t.end === null) t.end = now;
  }

  wrong(midi) {
    this.flash.set(midi, { color: C.miss, life: 1 });
  }

  burst(midi, color, power = 1) {
    if (!this.layout.has(midi)) return;
    const k = this.layout.key(midi);
    this.particles.burst(k.x + k.w / 2, this.hitY, k.w, color, Math.round(CONFIG.effects.particlesPerHit * power));
  }

  popup(midi, text, color) {
    if (!this.layout.has(midi)) return;
    this.popups.push({ x: this.layout.center(midi), y: this.hitY - 30, text, color, life: 1 });
  }

  // ── frame ───────────────────────────────────────────────────
  draw(dt, player) {
    const { ctx, w, h } = this;
    const song = player?.song;
    const t = player?.t ?? 0;
    const pps = this.hitY / this.opts.lookahead; // píxeles por segundo
    const now = performance.now();

    this.#background();
    if (song) {
      this.#beatLines(song, t, pps);
      this.#octaveCues(song, t, pps);
      this.#notes(song, t, pps, player);
    }
    this.#trails(now, pps);
    this.#beams(now);
    this.#hitLine(now, player);
    this.particles.update(dt, this.hitY);
    this.particles.draw(ctx);
    this.#keyboard(player, t, dt);
    this.#pedalLane(player, t, pps, now);
    this.#popups(dt);

    if (song && t < 0) {
      // cuenta atrás
      const n = Math.ceil(-t);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (-t % 1) * 1.5);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = `700 ${Math.min(120, h * 0.15)}px "Outfit", system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = C.hitLine;
      ctx.shadowBlur = 30;
      ctx.fillText(n, w / 2, this.hitY * 0.45);
      ctx.restore();
    }
  }

  #background() {
    const { ctx, w } = this;
    ctx.fillStyle = this.grads.bg;
    ctx.fillRect(0, 0, w, this.hitY);

    // carriles: teclas negras un poco más oscuras, líneas en cada Do y Fa
    const L = this.layout;
    for (const [m, k] of L.keys) {
      if (k.black) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(k.x, 0, k.w, this.hitY);
      } else if (m % 12 === 0 || m % 12 === 5) {
        ctx.fillStyle = m % 12 === 0 ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.05)';
        ctx.fillRect(Math.round(k.x), 0, 1, this.hitY);
      }
    }
    // zonas fuera del alcance de tu teclado físico
    const r = this.range;
    for (const [m, k] of L.keys) {
      if (m < r.physLow || m > r.physHigh) {
        ctx.fillStyle = 'rgba(2,6,23,0.55)';
        ctx.fillRect(k.x, 0, k.w, this.hitY);
      }
    }
    // resplandor inferior
    ctx.fillStyle = this.grads.glow;
    ctx.fillRect(0, this.hitY - 160, w, 160);
  }

  #beatLines(song, t, pps) {
    const { ctx, w } = this;
    const end = t + this.opts.lookahead;
    ctx.font = '600 11px "Outfit", system-ui';
    ctx.textBaseline = 'bottom';
    for (const b of song.beats) {
      if (b.time < t) continue;
      if (b.time > end) break;
      const y = Math.round(this.hitY - (b.time - t) * pps);
      ctx.fillStyle = b.downbeat ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.05)';
      ctx.fillRect(0, y, w, 1);
      if (b.downbeat) {
        ctx.fillStyle = 'rgba(148,163,184,0.45)';
        ctx.fillText(b.measure, this.gutter + 6, y - 3);
      }
    }
  }

  #octaveCues(song, t, pps) {
    const { ctx, w } = this;
    const end = t + this.opts.lookahead;

    // 1. Modo "Octava dinámica": líneas amarillas con aviso para botones OCT -/+
    const regs = song.octaveRegions;
    if (regs && regs.length >= 2) {
      const span = this.range.physHigh - this.range.physLow;
      const baseLow = this.range.physLow - (regs[0] ? 0 : 0);
      // base del teclado físico sin desplazamiento (se deduce de la ventana actual menos el shift actual)
      let curShift = regs[0].shift;
      for (const r of regs) if (r.time <= t + 0.001) curShift = r.shift;
      const origLow = baseLow - curShift;

      for (let i = 1; i < regs.length; i++) {
        const r = regs[i];
        if (r.time < t - 0.1) continue;
        if (r.time > end) break;
        const prev = regs[i - 1];
        const y = Math.round(this.hitY - (r.time - t) * pps);
        const up = r.shift > prev.shift;
        const oct = r.shift / 12;
        const loN = noteName(Math.max(0, origLow + r.shift));
        const hiN = noteName(Math.min(127, origLow + r.shift + span));
        const label = `${up ? tr('octPressUp') : tr('octPressDown')} → OCT ${oct > 0 ? '+' : ''}${oct} (${loN}–${hiN})`;
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(this.gutter, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 11px "Outfit", system-ui';
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.94)';
        ctx.beginPath();
        ctx.roundRect(this.gutter + 8, y - 21, tw, 19, 6);
        ctx.fill();
        ctx.fillStyle = '#04101f';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, this.gutter + 16, y - 11.5);
        ctx.restore();
      }
      return;
    }

    // 2. Modo "Encajar todo (por zonas)": líneas suaves por mano cuando cambia de octava
    const hr = song.handOctaveRegions;
    if (!hr) return;
    for (const [hand, list] of [
      ['L', hr.L],
      ['R', hr.R],
    ]) {
      if (!list || list.length < 2) continue;
      const col = hand === 'L' ? C.left[0] : C.right[0];
      for (let i = 1; i < list.length; i++) {
        const r = list[i];
        if (r.time < t - 0.1) continue;
        if (r.time > end) break;
        const y = Math.round(this.hitY - (r.time - t) * pps);
        const oct = r.shift / 12;
        const tag = oct === 0 ? tr('octOrigShort') : `${oct > 0 ? '+' : ''}${oct} ${tr('octUnit')}`;
        const label = `${hand === 'L' ? tr('octHandL') : tr('octHandR')}: ${tag}`;
        ctx.save();
        ctx.strokeStyle = hexA(col, 0.45);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(this.gutter, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 10px "Outfit", system-ui';
        const tw = ctx.measureText(label).width + 12;
        const bx = hand === 'L' ? this.gutter + 8 : w - tw - 10;
        ctx.fillStyle = hexA(col, 0.9);
        ctx.beginPath();
        ctx.roundRect(bx, y - 19, tw, 17, 5);
        ctx.fill();
        ctx.fillStyle = '#04101f';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 6, y - 10.5);
        ctx.restore();
      }
    }
  }

  #notes(song, t, pps, player) {
    const { ctx } = this;
    const L = this.layout;
    const end = t + this.opts.lookahead + 0.1;
    const notes = song.notes;
    // búsqueda binaria del primer índice relevante
    let lo = 0, hi = notes.length;
    const from = t - 12;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      notes[mid].time < from ? (lo = mid + 1) : (hi = mid);
    }
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);

    for (let i = lo; i < notes.length; i++) {
      const n = notes[i];
      if (n.time > end) break;
      if (n.time + n.duration < t - 0.3) continue;
      const k = L.key(n.midi);
      if (!k) continue;

      const yBottom = this.hitY - (n.time - t) * pps;
      const yTop = this.hitY - (n.time + n.duration - t) * pps;
      const hgt = Math.max(8, yBottom - yTop);
      const pad = k.black ? 1 : 2.5;
      const x = k.x + pad;
      const wd = k.w - pad * 2;
      const colors = n.hand === 'L' ? C.left : n.hand === 'X' ? C.other : C.right;
      const learner = player.isLearner(n);
      const sounding = n.time <= t && n.time + n.duration >= t;

      let alpha = 1;
      if (n.state === 'miss') alpha = 0.3;
      else if (!learner && player.mode !== 'listen') alpha = 0.45; // mano automática más tenue
      if (n.state === 'past') alpha = 0.25;

      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(0, yBottom, 0, yBottom - hgt);
      if (n.state === 'miss') {
        g.addColorStop(0, '#7f1d1d');
        g.addColorStop(1, '#451a1a');
      } else {
        g.addColorStop(0, colors[0]);
        g.addColorStop(1, colors[1]);
      }
      if ((sounding || (n.state === 'hit' && n.time + n.duration > t)) && hgt >= 12) {
        ctx.shadowColor = colors[0];
        ctx.shadowBlur = 20;
      }
      const waitingOnThis = player.waiting && n.state === 'pending' && learner && Math.abs(n.time - t) < 0.02;
      if (waitingOnThis) {
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 10 + pulse * 18;
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, yBottom - hgt, wd, hgt, Math.min(7, wd / 2.5));
      ctx.fill();

      // brillo superior y borde
      ctx.shadowBlur = 0;
      ctx.strokeStyle = n.state === 'hit' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = n.state === 'hit' ? 1.6 : 1;
      ctx.stroke();
      if (k.black) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fill();
      }

      if (this.opts.noteNames && hgt > 20 && wd > 13) {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = `700 ${Math.min(12, wd * 0.42)}px "Outfit", system-ui`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(noteName(n.midi).replace(/-?\d+$/, ''), x + wd / 2, yBottom - 4);
      }

      // Indicador visual en barras desplazadas de octava (modo "Encajar todo")
      if (n.octShift && n.hand !== 'X') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
        ctx.fillRect(x + 2, yBottom - hgt + 1, Math.max(2, wd - 4), 2.5);
        if (hgt > 32 && wd > 15) {
          const tag = `${n.octShift > 0 ? '↑' : '↓'}${Math.abs(n.octShift)}`;
          ctx.font = `800 ${Math.min(10, wd * 0.38)}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(tag, x + wd / 2, yBottom - hgt + 4);
        }
      }
      ctx.restore();
    }
  }

  #trails(now, pps) {
    const { ctx } = this;
    const L = this.layout;
    this.trails = this.trails.filter((tr) => tr.end === null || this.hitY - ((now - tr.end) / 1000) * pps > -10);
    for (const tr of this.trails) {
      const k = L.key(tr.midi);
      if (!k) continue;
      const top = this.hitY - ((now - tr.start) / 1000) * pps;
      const bottom = tr.end === null ? this.hitY : this.hitY - ((now - tr.end) / 1000) * pps;
      const hgt = Math.max(4, bottom - top);
      const pad = k.black ? 1 : 2.5;
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, Math.min(0.9, bottom / this.hitY));
      const g = ctx.createLinearGradient(0, bottom, 0, top);
      g.addColorStop(0, tr.colors[0]);
      g.addColorStop(1, tr.colors[1] + '00');
      ctx.fillStyle = g;
      if (tr.end === null) {
        ctx.shadowColor = tr.colors[0];
        ctx.shadowBlur = 18;
      }
      ctx.beginPath();
      ctx.roundRect(k.x + pad, top, k.w - pad * 2, hgt, 6);
      ctx.fill();
      ctx.restore();
    }
  }

  #beams(now) {
    if (!CONFIG.effects.lightBeams) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const draw = (midi, info, strength) => {
      const k = this.layout.key(midi);
      if (!k) return;
      const age = (now - info.since) / 1000;
      const a = strength * (0.55 + 0.45 * Math.exp(-age * 4));
      const height = this.hitY * 0.75;
      const g = ctx.createLinearGradient(0, this.hitY, 0, this.hitY - height);
      g.addColorStop(0, hexA(info.colors[0], 0.55 * a));
      g.addColorStop(0.25, hexA(info.colors[0], 0.18 * a));
      g.addColorStop(1, hexA(info.colors[1], 0));
      ctx.fillStyle = g;
      const spread = k.w * 0.35;
      ctx.beginPath();
      ctx.moveTo(k.x - spread * 0.3, this.hitY);
      ctx.lineTo(k.x + k.w + spread * 0.3, this.hitY);
      ctx.lineTo(k.x + k.w + spread, this.hitY - height);
      ctx.lineTo(k.x - spread, this.hitY - height);
      ctx.fill();
    };
    for (const [m, info] of this.autoKeys) if (!this.userKeys.has(m)) draw(m, info, 0.6);
    for (const [m, info] of this.userKeys) draw(m, info, 1);
    ctx.restore();
  }

  #hitLine(now, player) {
    const { ctx, w } = this;
    const y = this.hitY;
    const pulse = player?.waiting ? 0.5 + 0.5 * Math.sin(now / 180) : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, y - 14, 0, y + 2);
    g.addColorStop(0, 'rgba(125,211,252,0)');
    g.addColorStop(1, `rgba(125,211,252,${0.35 + pulse * 0.4})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y - 14, w, 16);
    ctx.fillStyle = `rgba(186,230,253,${0.7 + pulse * 0.3})`;
    ctx.fillRect(0, y - 1, w, 2);
    // destellos donde hay teclas activas (sin duplicar si usuario y auto coinciden)
    const activeKeys = new Map(this.autoKeys);
    for (const [m, info] of this.userKeys) activeKeys.set(m, info);
    for (const [m, info] of activeKeys) {
      const k = this.layout.key(m);
      if (!k) continue;
      const cx = k.x + k.w / 2;
      const rg = ctx.createRadialGradient(cx, y, 0, cx, y, k.w * 1.6);
      rg.addColorStop(0, hexA(info.colors[0], 0.9));
      rg.addColorStop(1, hexA(info.colors[0], 0));
      ctx.fillStyle = rg;
      ctx.fillRect(cx - k.w * 1.6, y - k.w * 1.6, k.w * 3.2, k.w * 3.2);
    }
    ctx.restore();
  }

  #keyboard(player, t, dt) {
    const { ctx, w } = this;
    const L = this.layout;
    const top = this.kbTop;
    const kh = this.kbH;
    const bh = kh * 0.62;
    const r = this.range;

    // notas que hay que tocar ya (pistas en el teclado) — búsqueda binaria
    const hints = new Map();
    if (player?.song && player.mode !== 'listen') {
      const notes = player.song.notes;
      let lo = 0, hi = notes.length;
      const from = t - 0.3;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        notes[mid].time < from ? (lo = mid + 1) : (hi = mid);
      }
      for (let i = lo; i < notes.length; i++) {
        const n = notes[i];
        if (n.time > t + 0.6) break;
        if (n.state === 'pending' && player.isLearner(n)) {
          const urgency = 1 - Math.max(0, n.time - t) / 0.6;
          hints.set(n.midi, { colors: n.hand === 'L' ? C.left : C.right, urgency });
        }
      }
    }

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, top, w, kh);

    const drawKey = (m, k) => {
      const user = this.userKeys.get(m);
      const auto = this.autoKeys.get(m);
      const active = user ?? auto;
      const depress = active ? 2 : 0;
      const height = (k.black ? bh : kh) - depress;
      const x = k.x + (k.black ? 0 : 0.75);
      const wd = k.w - (k.black ? 0 : 1.5);
      const y = top + depress;

      let fill;
      if (active) {
        const g = ctx.createLinearGradient(0, y, 0, y + height);
        const a = user ? 1 : 0.75;
        g.addColorStop(0, hexA(active.colors[1], a));
        g.addColorStop(1, hexA(active.colors[0], a));
        fill = g;
      } else {
        fill = k.black ? this.grads.blackKey : this.grads.whiteKey;
      }
      ctx.save();
      if (active && CONFIG.effects.keyGlow) {
        ctx.shadowColor = active.colors[0];
        ctx.shadowBlur = 22;
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, wd, height, [0, 0, k.black ? 3 : 6, k.black ? 3 : 6]);
      ctx.fill();
      ctx.restore();

      const hint = hints.get(m);
      if (hint && !active) {
        ctx.save();
        ctx.globalAlpha = 0.25 + hint.urgency * 0.55;
        ctx.fillStyle = hint.colors[0];
        ctx.beginPath();
        const hh = Math.min(height * 0.3, 40);
        ctx.roundRect(x + 3, y + height - hh - 6, wd - 6, hh, 4);
        ctx.fill();
        ctx.restore();
      }

      const fl = this.flash.get(m);
      if (fl) {
        ctx.save();
        ctx.globalAlpha = fl.life * 0.8;
        ctx.fillStyle = fl.color;
        ctx.fillRect(x, y, wd, height);
        ctx.restore();
      }

      if (m < r.physLow || m > r.physHigh) {
        ctx.fillStyle = k.black ? 'rgba(2,6,23,0.4)' : 'rgba(15,23,42,0.45)';
        ctx.fillRect(x, y, wd, height);
      }

      if (!k.black) {
        const label = this.opts.keyLabels ? this.labelFor(m) : null;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        if (m % 12 === 0 || this.opts.noteNames === 'all') {
          const isMiddleC = m === 60;
          ctx.fillStyle = active ? '#fff' : isMiddleC ? '#0284c7' : '#475569';
          ctx.font = `${isMiddleC ? 800 : 700} ${Math.min(11, k.w * 0.42)}px "Outfit", system-ui`;
          ctx.fillText(noteName(m), x + wd / 2, y + height - 6);
        }
        if (label) {
          ctx.fillStyle = active ? '#fff' : '#94a3b8';
          ctx.font = `600 ${Math.min(10, k.w * 0.38)}px "JetBrains Mono", monospace`;
          ctx.fillText(label, x + wd / 2, y + height - 22);
        }
      } else if (this.opts.keyLabels) {
        const label = this.labelFor(m);
        if (label) {
          ctx.fillStyle = '#94a3b8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.font = `600 ${Math.min(9, k.w * 0.5)}px "JetBrains Mono", monospace`;
          ctx.fillText(label, x + wd / 2, y + height - 5);
        }
      }
    };

    for (const [m, k] of L.keys) if (!k.black) drawKey(m, k);
    for (const [m, k] of L.keys) if (k.black) drawKey(m, k);

    // borde superior brillante (como fieltro moderno)
    ctx.fillStyle = this.grads.felt;
    ctx.fillRect(0, top, w, 6);

    // marco visual de la ventana activa de tu teclado físico (especialmente útil en Octava dinámica)
    const kLow = L.key(r.physLow);
    const kHigh = L.key(r.physHigh);
    if (kLow && kHigh && (r.low < r.physLow || r.high > r.physHigh)) {
      const x1 = kLow.x;
      const x2 = kHigh.x + kHigh.w;
      const isDyn = player?.song?.fitMode === 'dynamic';
      const stroke = isDyn ? '#facc15' : '#38bdf8';
      ctx.save();
      ctx.fillStyle = stroke;
      ctx.fillRect(x1, top, x2 - x1, 3);
      ctx.fillRect(x1, top, 2, kh);
      ctx.fillRect(x2 - 2, top, 2, kh);
      const rngLabel = `${noteName(r.physLow)} – ${noteName(r.physHigh)}`;
      ctx.font = '700 10px "Outfit", system-ui';
      const tw = ctx.measureText(rngLabel).width + 12;
      const bx = Math.max(this.gutter + 4, Math.min(w - tw - 4, (x1 + x2 - tw) / 2));
      ctx.fillStyle = isDyn ? 'rgba(250, 204, 21, 0.92)' : 'rgba(14, 20, 40, 0.88)';
      ctx.beginPath();
      ctx.roundRect(bx, top - 20, tw, 17, 5);
      ctx.fill();
      ctx.fillStyle = isDyn ? '#04101f' : '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rngLabel, bx + tw / 2, top - 11.5);
      ctx.restore();
    }

    for (const [m, f] of this.flash) {
      f.life -= dt * 2.4;
      if (f.life <= 0) this.flash.delete(m);
    }
  }

  /** ¿El pedal del usuario no coincide con lo que pide la canción? */
  pedalMismatch(player, t) {
    if (!player?.song?.pedal?.length || player.mode === 'listen' || player.pedalAuto) return null;
    const s = player.song;
    const need = pedalRequiredAt(s, t);
    const user = this.pedal.user;
    if (need === user) return null;
    // márgenes para no parpadear en cada cambio de pedal entre acordes:
    // "pisa" solo tras 0.2 s de retraso; "suelta" solo si no hay que volver a pisar enseguida
    if (need) return pedalRequiredAt(s, t - 0.2) ? 'press' : null;
    return pedalRequiredAt(s, t - 0.35) || pedalRequiredAt(s, t + 0.35) ? null : 'release';
  }

  #pedalLane(player, t, pps, now) {
    const { ctx } = this;
    const G = this.gutter;
    const song = player?.song;
    const P = C.pedal;

    // fondo del carril
    ctx.fillStyle = '#060918';
    ctx.fillRect(0, 0, G, this.hitY);
    ctx.fillStyle = 'rgba(148,163,184,0.18)';
    ctx.fillRect(G - 1, 0, 1, this.h);
    ctx.save();
    ctx.fillStyle = 'rgba(148,163,184,0.5)';
    ctx.font = '700 10px "Outfit", system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('PEDAL', G / 2, 14);
    ctx.restore();

    // tramos de pedal que caen como las notas
    if (song?.pedal?.length) {
      const end = t + this.opts.lookahead + 0.1;
      for (const s of song.pedal) {
        if (s.start > end) break;
        if (s.end < t - 0.5) continue;
        const yBottom = Math.min(this.hitY, this.hitY - (s.start - t) * pps);
        const yTop = Math.max(18, this.hitY - (s.end - t) * pps);
        if (yBottom - yTop < 2) continue;
        const active = s.start <= t && t < s.end;
        ctx.save();
        ctx.globalAlpha = active ? 1 : 0.8;
        const g = ctx.createLinearGradient(0, yBottom, 0, yTop);
        g.addColorStop(0, P[0]);
        g.addColorStop(1, P[1]);
        ctx.fillStyle = g;
        if (active) {
          ctx.shadowColor = P[0];
          ctx.shadowBlur = 16;
        }
        ctx.beginPath();
        ctx.roundRect(10, yTop, G - 20, yBottom - yTop, 6);
        ctx.fill();
        ctx.shadowBlur = 0;
        // marca de "pisar" (abajo) y "soltar" (arriba)
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.font = '800 9px "Outfit", system-ui';
        ctx.textAlign = 'center';
        if (s.start >= t && yBottom - yTop >= 14) ctx.fillText('Ped', G / 2, yBottom - 4);
        if (yTop > 20) {
          ctx.fillRect(8, yTop, G - 16, 2);
        }
        ctx.restore();
      }
    }

    // indicador del pedal en la zona del teclado
    const mismatch = this.pedalMismatch(player, t);
    const down = this.pedal.user || this.pedal.auto;
    const cx = G / 2;
    const top = this.kbTop + Math.min(10, this.kbH * 0.12);
    const h = Math.max(12, Math.min(this.kbH - 34, 70));
    const w = G - 14;
    ctx.save();
    if (mismatch) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 120);
      ctx.shadowColor = C.good;
      ctx.shadowBlur = 10 + pulse * 16;
    } else if (down) {
      ctx.shadowColor = P[0];
      ctx.shadowBlur = 18;
    }
    const g = ctx.createLinearGradient(0, top, 0, top + h);
    if (down) {
      g.addColorStop(0, P[0]);
      g.addColorStop(1, P[1]);
    } else {
      g.addColorStop(0, '#334155');
      g.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = g;
    // pedal con forma de trapecio, "hundido" si está pisado
    const dy = down ? 4 : 0;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + 3, top + dy);
    ctx.lineTo(cx + w / 2 - 3, top + dy);
    ctx.lineTo(cx + w / 2, top + h);
    ctx.lineTo(cx - w / 2, top + h);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = mismatch ? C.good : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = mismatch ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = down ? '#04101f' : '#94a3b8';
    ctx.font = '800 10px "Outfit", system-ui';
    ctx.textAlign = 'center';
    if (h >= 22) ctx.fillText(this.pedal.auto && !this.pedal.user ? 'AUTO' : 'PED', cx, top + h / 2 + 8);
    if (mismatch && top + h + 18 <= this.h) {
      ctx.fillStyle = C.good;
      ctx.font = '800 15px "Outfit", system-ui';
      ctx.fillText(mismatch === 'press' ? '▼' : '▲', cx, top + h + 18);
    }
    ctx.restore();
  }

  #popups(dt) {
    const { ctx } = this;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 15px "Outfit", system-ui';
    for (const p of this.popups) {
      p.life -= dt * 1.4;
      p.y -= dt * 60;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.fillText(p.text, p.x, p.y);
    }
    this.popups = this.popups.filter((p) => p.life > 0);
    ctx.restore();
  }
}

export function hexA(hex, a) {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}
