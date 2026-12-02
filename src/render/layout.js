// Geometría del teclado: posición y ancho de cada tecla en píxeles.

import { isBlack } from '../config.js';

// Desplazamiento real de las teclas negras (fracción del ancho de una blanca)
const BLACK_OFFSET = { 1: -0.1, 3: 0.1, 6: -0.12, 8: 0, 10: 0.12 };

export class KeyLayout {
  constructor(low, high, width, x0 = 0) {
    // el rango siempre empieza y termina en tecla blanca
    this.low = isBlack(low) ? low - 1 : low;
    this.high = isBlack(high) ? high + 1 : high;
    this.width = width;
    this.keys = new Map();
    const whites = [];
    for (let m = this.low; m <= this.high; m++) if (!isBlack(m)) whites.push(m);
    this.whiteCount = whites.length;
    const ww = width / whites.length;
    const bw = ww * 0.6;
    this.whiteW = ww;
    this.blackW = bw;
    let wi = 0;
    for (let m = this.low; m <= this.high; m++) {
      if (!isBlack(m)) {
        this.keys.set(m, { x: x0 + wi * ww, w: ww, black: false });
        wi++;
      } else {
        const x = x0 + wi * ww - bw / 2 + BLACK_OFFSET[m % 12] * ww;
        this.keys.set(m, { x, w: bw, black: true });
      }
    }
  }

  has(midi) {
    return this.keys.has(midi);
  }
  key(midi) {
    return this.keys.get(midi);
  }
  center(midi) {
    const k = this.keys.get(midi);
    return k ? k.x + k.w / 2 : -100;
  }

  /** Nota bajo una coordenada x/y del teclado (para tocar con el ratón). */
  hit(x, y, kbTop, kbH) {
    const blackH = kbH * 0.62;
    if (y - kbTop < blackH) {
      for (const [m, k] of this.keys) if (k.black && x >= k.x && x <= k.x + k.w) return m;
    }
    for (const [m, k] of this.keys) if (!k.black && x >= k.x && x < k.x + k.w) return m;
    return null;
  }
}
