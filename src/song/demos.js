// Canciones de ejemplo (dominio público) escritas con una notación mínima:
//   "C4 D4:2 r:1 C3+E3+G3:4 |"
//   NOTA[:pulsos]   r = silencio   + = acorde   | = barra (se ignora)
// Añadir una canción = añadir un objeto a DEMOS.

import { finalizeSong } from './song.js';

const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function parseNote(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error('Nota inválida: ' + name);
  return (parseInt(m[3]) + 1) * 12 + PITCH[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

function voice(text, hand, bpm, velocity = 80) {
  const spb = 60 / bpm;
  const notes = [];
  let beat = 0;
  for (const tok of text.split(/\s+/).filter((t) => t && t !== '|')) {
    const [what, len = '1'] = tok.split(':');
    const beats = parseFloat(len);
    if (what !== 'r') {
      for (const n of what.split('+')) {
        notes.push({ midi: parseNote(n), time: beat * spb, duration: beats * spb * 0.95, velocity, hand });
      }
    }
    beat += beats;
  }
  return notes;
}

// pedal: cada cuántos pulsos se cambia el pedal (pedal "sincopado": se pisa justo
// después de cada acorde y se suelta al llegar el siguiente). 0 = sin pedal.
function pedalEvery(beats, bpm, totalBeats) {
  const spb = 60 / bpm;
  const ev = [];
  for (let b = 0; b < totalBeats; b += beats) {
    ev.push({ time: b * spb + 0.12, down: true }, { time: (b + beats) * spb - 0.02, down: false });
  }
  return ev;
}

function make({ id, title, author, level, bpm, timeSig = [4, 4], right = '', left = '', pedal = 0 }) {
  return () => {
    const notes = [...voice(right, 'R', bpm, 84), ...voice(left, 'L', bpm, 66)];
    const totalBeats = Math.ceil(Math.max(...notes.map((n) => n.time + n.duration)) / (60 / bpm));
    return finalizeSong({
      id: id ? `demo:${id}` : undefined,
      title,
      author,
      level,
      bpm,
      timeSig,
      notes,
      pedalEvents: pedal ? pedalEvery(pedal, bpm, totalBeats) : [],
    });
  };
}

export const DEMOS = [
  {
    id: 'scale',
    title: 'Escala de Do mayor',
    author: 'Ejercicio',
    level: 1,
    build: make({
      id: 'scale', title: 'Escala de Do mayor', author: 'Ejercicio', bpm: 80,
      right: 'C4 D4 E4 F4 | G4 A4 B4 C5 | B4 A4 G4 F4 | E4 D4 C4 r',
      left: 'r:16 | C3 D3 E3 F3 | G3 A3 B3 C4 | B3 A3 G3 F3 | E3 D3 C3:2',
    }),
  },
  {
    id: 'twinkle',
    title: 'Estrellita, ¿dónde estás?',
    author: 'Tradicional',
    level: 1,
    build: make({
      id: 'twinkle', title: 'Estrellita, ¿dónde estás?', author: 'Tradicional', bpm: 92,
      right: `C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 |
              G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 |
              C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2`,
      left: `C3:4 | F3:2 C3:2 | F3:2 C3:2 | G2:2 C3:2 |
             C3:2 F3:2 | C3:2 G2:2 | C3:2 F3:2 | C3:2 G2:2 |
             C3:4 | F3:2 C3:2 | F3:2 C3:2 | G2:2 C3:2`,
    }),
  },
  {
    id: 'ode',
    title: 'Oda a la Alegría',
    author: 'L. v. Beethoven',
    level: 2,
    build: make({
      id: 'ode', title: 'Oda a la Alegría', author: 'L. v. Beethoven', bpm: 100,
      right: `E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 |
              E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2 |
              D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4 | C4 D4 G3:2 |
              E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2`,
      left: `C3+G3:4 | G2+G3:4 | C3+G3:4 | G2+G3:2 G2+F3:2 |
             C3+G3:4 | G2+G3:4 | C3+G3:4 | G2+F3:2 C3+E3:2 |
             G2+G3:4 | C3+G3:4 | G2+G3:4 | C3+E3:2 G2+D3:2 |
             C3+G3:4 | G2+G3:4 | C3+G3:4 | G2+F3:2 C3+E3:2`,
    }),
  },
  {
    id: 'elise',
    title: 'Para Elisa (tema)',
    author: 'L. v. Beethoven',
    level: 3,
    build: make({
      id: 'elise', title: 'Para Elisa (tema)', author: 'L. v. Beethoven', bpm: 132, timeSig: [3, 8],
      right: `E5:.5 D#5:.5 |
              E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 | A4:1 r:.5 C4:.5 E4:.5 A4:.5 |
              B4:1 r:.5 E4:.5 G#4:.5 B4:.5 | C5:1 r:.5 E4:.5 E5:.5 D#5:.5 |
              E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 | A4:1 r:.5 C4:.5 E4:.5 A4:.5 |
              B4:1 r:.5 E4:.5 C5:.5 B4:.5 | A4:3`,
      left: `r:1 | r:3 |
             A2:.5 E3:.5 A3:.5 r:1.5 | E2:.5 E3:.5 G#3:.5 r:1.5 | A2:.5 E3:.5 A3:.5 r:1.5 |
             r:3 | A2:.5 E3:.5 A3:.5 r:1.5 | E2:.5 E3:.5 G#3:.5 r:1.5 | A2:.5 E3:.5 A3:2`,
    }),
  },
  {
    id: 'canon',
    title: 'Canon (progresión)',
    author: 'J. Pachelbel',
    level: 2,
    build: make({
      id: 'canon', title: 'Canon (progresión)', author: 'J. Pachelbel', bpm: 72,
      right: `F#4+A4+D5:2 E4+A4+C#5:2 | D4+F#4+B4:2 C#4+F#4+A4:2 | B3+D4+G4:2 B3+D4+F#4:2 | B3+D4+G4:2 C#4+E4+A4:2 |
              F#5 E5 D5 C#5 | B4 A4 B4 C#5 | D5 C#5 B4 A4 | G4 F#4 G4 E4 | D4+F#4+A4+D5:4`,
      left: `D3:2 A2:2 | B2:2 F#2:2 | G2:2 D2:2 | G2:2 A2:2 |
             D3:2 A2:2 | B2:2 F#2:2 | G2:2 D2:2 | G2:2 A2:2 | D2+A2+D3:4`,
      pedal: 2, // cambio de pedal en cada acorde (cada 2 pulsos)
    }),
  },
];
