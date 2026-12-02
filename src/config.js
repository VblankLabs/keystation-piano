// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN CENTRAL
//  Casi todo lo que quieras ajustar (colores, rangos, teclas,
//  tiempos) está aquí. Cambia un valor, guarda y Vite recarga.
// ─────────────────────────────────────────────────────────────

export const CONFIG = {
  // Rango físico de tu teclado. Keystation 49 MK3 sin octavas
  // desplazadas = C2..C6 → MIDI 36..84.
  keyboards: {
    49: { low: 36, high: 84, label: '49 teclas (Keystation 49 MK3)' },
    61: { low: 36, high: 96, label: '61 teclas' },
    76: { low: 28, high: 103, label: '76 teclas' },
    88: { low: 21, high: 108, label: '88 teclas (piano completo)' },
  },
  defaultKeyboard: 49,

  // Nombre (o parte) del puerto MIDI que se selecciona solo al conectar.
  preferredMidiInput: 'keystation',

  // Segundos de música visibles cayendo antes de la línea de golpeo.
  lookahead: 3.2,
  // Segundos de cuenta atrás antes de la primera nota.
  leadIn: 2.5,
  // Ventana (s) para contar una nota como acertada en modo "Tiempo real".
  hitWindow: { perfect: 0.08, good: 0.18, late: 0.3 },
  // En modo "Esperar", cuántos segundos antes de la nota se acepta tocarla.
  waitEarlyWindow: 0.35,

  // Teclado del ordenador (usa event.code → independiente del idioma).
  computerKeyboard: {
    baseOctaveNote: 48, // C3: nota de la tecla "Z"
    velocity: 96,
    // fila inferior: Z S X D C V G B H N J M , L . ; /
    lower: ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'],
    // fila superior empieza una octava más arriba: Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0 P
    upper: ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP', 'BracketLeft', 'Equal', 'BracketRight'],
    sustainKey: 'ShiftLeft',
    octaveDown: 'ArrowLeft',
    octaveUp: 'ArrowRight',
  },

  // Colores (también se usan en CSS vía variables).
  colors: {
    right: ['#38bdf8', '#6366f1'], // mano derecha: degradado cian → índigo
    left: ['#f472b6', '#f97316'],  // mano izquierda: rosa → naranja
    free: ['#a78bfa', '#22d3ee'],  // notas que tocas libremente
    other: ['#94a3b8', '#64748b'], // acompañamiento de otros instrumentos (voz, violín…)
    pedal: ['#34d399', '#0d9488'], // pedal de sustain
    hitLine: '#7dd3fc',
    perfect: '#4ade80',
    good: '#facc15',
    miss: '#f87171',
  },

  effects: {
    particles: true,
    particlesPerHit: 22,
    keyGlow: true,
    lightBeams: true,
    maxParticles: 900,
  },
};

import { isSpanish } from './i18n.js';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTE_NAMES_ES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export const isBlack = (midi) => [1, 3, 6, 8, 10].includes(midi % 12);
export const noteName = (midi, es = isSpanish()) =>
  (es ? NOTE_NAMES_ES : NOTE_NAMES)[midi % 12] + (Math.floor(midi / 12) - 1);
