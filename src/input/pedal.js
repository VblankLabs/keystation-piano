// Pedal de sustain (p. ej. M-Audio SP-2 en la Keystation 49 MK3).
//
// Problemas típicos que corrige:
//  - Pedal "al revés" (polaridad): suena sostenido sin pisar y se corta al pisar.
//    → opción invertir + detección automática + asistente.
//  - El teclado envía el pedal por otro controlador (no CC64).
//    → el asistente "aprende" qué controlador manda tu pedal.
//  - Diferentes canales MIDI → se acepta el pedal en cualquier canal.
//
// Hacia Kontakt / DAW siempre se reenvía como CC64 estándar y con la polaridad
// correcta, así que aunque tu DAW no lo leyera bien, a través de la app sí.

export class Pedal {
  constructor({ cc = 64, invert = false, onChange, onRaw, onSuspectInverted }) {
    this.cc = cc;
    this.invert = invert;
    this.down = false; // estado real (ya corregido)
    this.lastRaw = null; // { cc, value, ch, at }
    this.seenAny = false;
    this.cb = { onChange, onRaw, onSuspectInverted };
    this.learner = null;
  }

  /** Recibe TODOS los Control Change. Devuelve true si era el pedal. */
  handleCC(cc, value, ch) {
    this.lastRaw = { cc, value, ch, at: performance.now() };
    this.cb.onRaw?.(this.lastRaw);
    if (this.learner) {
      this.learner(cc, value, ch);
      return cc === this.cc;
    }
    if (cc !== this.cc) return false;

    // Heurística: si el primer mensaje del pedal es "soltado" sin haberlo pisado
    // antes, casi seguro que está con la polaridad invertida.
    const rawDown = value >= 64;
    if (!this.seenAny) {
      this.seenAny = true;
      if (!this.invert && !rawDown) this.cb.onSuspectInverted?.();
    }
    this.set(rawDown !== this.invert);
    return true;
  }

  set(down) {
    if (down === this.down) return;
    this.down = down;
    this.cb.onChange?.(down);
  }

  setInvert(inv) {
    this.invert = inv;
    this.set(false); // al cambiar la polaridad, se considera suelto
  }

  /**
   * Asistente: espera a que el pedal se pise y se suelte, y deduce
   * controlador y polaridad. `step(name, info)` informa del progreso.
   */
  learn(step, timeoutMs = 15000) {
    return new Promise((resolve) => {
      const noisy = new Map(); // CCs que se mueven sin tocar el pedal (p. ej. rueda)
      let phase = 'quiet';
      let pressed = null;
      let timer;
      const finish = (result) => {
        clearTimeout(timer);
        this.learner = null;
        this.cancelLearn = () => {};
        resolve(result);
      };
      this.cancelLearn = () => finish({ ok: false, reason: 'cancelled' });
      const arm = (ms) => {
        clearTimeout(timer);
        timer = setTimeout(() => finish({ ok: false, reason: phase === 'release' ? 'no-release' : 'nothing' }), ms);
      };

      this.learner = (cc, value) => {
        if (phase === 'quiet') {
          noisy.set(cc, (noisy.get(cc) ?? 0) + 1);
          return;
        }
        if (noisy.get(cc) > 2) return;
        if (phase === 'press') {
          pressed = { cc, value };
          phase = 'release';
          step('release', pressed);
          arm(timeoutMs);
        } else if (phase === 'release' && cc === pressed.cc && value !== pressed.value) {
          const invert = pressed.value < value; // pisado manda menos que suelto → invertido
          finish({ ok: true, cc, invert, pressedValue: pressed.value, releasedValue: value });
        }
      };

      step('quiet');
      timer = setTimeout(() => {
        phase = 'press';
        step('press');
        arm(timeoutMs);
      }, 1500);
    });
  }

  cancelLearn() {}
}
