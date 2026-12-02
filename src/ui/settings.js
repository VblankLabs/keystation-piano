// Ajustes del usuario: valores por defecto + guardado en el navegador.

import { CONFIG } from '../config.js';
import { DEFAULT_VELOCITY } from '../input/velocity.js';
import { detectLang } from '../i18n.js';

const KEY = 'keystation-piano/settings';

export const DEFAULTS = {
  lang: detectLang(),
  instrument: 'grand',
  keyboard: CONFIG.defaultKeyboard,
  vel: { ...DEFAULT_VELOCITY }, // curva de fuerza de las teclas (ver input/velocity.js)
  pcVelocity: CONFIG.computerKeyboard.velocity, // fuerza del teclado del ordenador y ratón
  volume: 0.85,
  reverb: 0.22,
  midiIn: '',
  midiOut: '',
  midiCh: 0,
  internal: true,
  lookahead: CONFIG.lookahead,
  leadIn: CONFIG.leadIn,
  noteNames: true,
  keyLabels: false,
  particles: true,
  beams: true,
  mode: 'wait',
  hands: 'both',
  speed: 100,
  fitMode: 'fit', // 'fit' | 'dynamic' | 'octave' | 'auto-out' | 'original'
  fitOrigPitch: false, // true = al encajar por zonas, suena la octava original
  loopAutoSpeed: false,
  metronome: false,
  // pedal de sustain
  pedalCC: 64, // controlador que manda tu pedal (64 es el estándar)
  pedalInvert: false, // true si tu pedal funciona al revés
  pedalAuto: false, // true = la app pisa el pedal de las canciones por ti
};

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const saved = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const savedVel = saved.vel && typeof saved.vel === 'object' && !Array.isArray(saved.vel) ? saved.vel : {};
    const s = { ...DEFAULTS, ...saved, vel: { ...DEFAULTS.vel, ...savedVel } };
    // ajuste antiguo de "Sensibilidad" → nuevo preset
    if (saved.velocityCurve && !saved.vel) {
      if (saved.velocityCurve < 1) Object.assign(s.vel, { preset: 'suave', inMax: 100, curve: 0.3, outMin: 20 });
      if (saved.velocityCurve > 1) Object.assign(s.vel, { preset: 'dura', curve: -0.4 });
    }
    delete s.velocityCurve;
    delete s.vel.label;
    return s;
  } catch {
    return { ...DEFAULTS, vel: { ...DEFAULTS.vel } };
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* modo privado: no pasa nada */
  }
}
