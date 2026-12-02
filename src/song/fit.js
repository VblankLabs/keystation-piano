// Adaptación de canciones al rango físico del teclado (p. ej. Keystation 49: Do2..Do6).
//
// Modos soportados:
//  - 'fit'      : Encaja TODA la canción en tus teclas moviendo zonas/compases por mano ±octava
//                 (y plegando notas extremas sueltas). Evita duplicados al plegar octavas.
//  - 'dynamic'  : Mantiene las notas reales y calcula cambios de octava por secciones para usar
//                 los botones OCT -/+ de la Keystation (con avisos anticipados en pantalla).
//                 Las notas imposibles (>4 octavas simultáneas) pasan a acompañamiento auto.
//  - 'octave'   : Un único desplazamiento fijo de octava para toda la canción.
//  - 'auto-out' : Mantiene las notas originales; lo que no cabe en tu teclado lo toca la app.
//  - 'original' : Sin modificar nada.

import { bestOctaveFit, finalizeSong } from './song.js';

export const FIT_MODES = [
  { value: 'fit', label: 'Encajar todo (por zonas)' },
  { value: 'dynamic', label: 'Octava dinámica (OCT -/+)' },
  { value: 'octave', label: 'Mejor octava fija' },
  { value: 'auto-out', label: 'Auto-tocar fuera de rango' },
  { value: 'original', label: 'Original (sin cambios)' },
];

/** Pliega una nota MIDI en múltiplos de 12 hasta meterla en [low, high]. */
export function foldMidi(midi, low, high) {
  let m = midi;
  while (m < low && m + 12 <= high) m += 12;
  while (m > high && m - 12 >= low) m -= 12;
  return Math.max(low, Math.min(high, m));
}

/** Devuelve el índice de compás/tramo para un instante `t` (usa downbeats o bloques de 2 s). */
function buildMeasureStarts(song) {
  const downs = (song.beats ?? []).filter((b) => b.downbeat).map((b) => b.time);
  if (downs.length >= 2) return downs;
  const arr = [];
  const dur = Math.max(2, song.duration || 2);
  for (let t = 0; t <= dur; t += 2) arr.push(t);
  return arr;
}

function measureIndexAt(starts, t) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    starts[mid] <= t + 0.01 ? (lo = mid) : (hi = mid - 1);
  }
  return lo;
}

/**
 * Calcula regiones de octava dinámicas [{ time, shift }] mediante programación dinámica
 * para minimizar notas fuera de rango sin cambiar de octava frenéticamente.
 */
export function computeDynamicOctaves(notes, measureStarts, low, high) {
  const candidates = [-24, -12, 0, 12, 24];
  const nM = Math.max(1, measureStarts.length);
  const buckets = Array.from({ length: nM }, () => []);
  for (const n of notes) {
    if (n.hand === 'X') continue;
    buckets[measureIndexAt(measureStarts, n.time)].push(n.midi);
  }

  // Coste por compás y candidato + penalización por cambiar de octava
  const SWITCH_COST = 4.5;
  const dp = Array.from({ length: nM }, () => new Array(candidates.length).fill(Infinity));
  const prev = Array.from({ length: nM }, () => new Array(candidates.length).fill(0));

  for (let m = 0; m < nM; m++) {
    const midis = buckets[m];
    for (let c = 0; c < candidates.length; c++) {
      const s = candidates[c];
      let out = 0;
      for (const midi of midis) if (midi < low + s || midi > high + s) out++;
      const emitCost = out * 10 + Math.abs(s / 12) * 0.25;
      if (m === 0) {
        dp[0][c] = emitCost;
      } else {
        let bestVal = Infinity;
        let bestP = 0;
        for (let p = 0; p < candidates.length; p++) {
          const trans = p === c ? 0 : SWITCH_COST + Math.abs(candidates[c] - candidates[p]) * 0.05;
          const v = dp[m - 1][p] + trans + emitCost;
          if (v < bestVal) {
            bestVal = v;
            bestP = p;
          }
        }
        dp[m][c] = bestVal;
        prev[m][c] = bestP;
      }
    }
  }

  // Reconstrucción del camino óptimo
  const chosen = new Array(nM).fill(0);
  let bestLast = 0;
  for (let c = 1; c < candidates.length; c++) {
    if (dp[nM - 1][c] < dp[nM - 1][bestLast]) bestLast = c;
  }
  chosen[nM - 1] = bestLast;
  for (let m = nM - 2; m >= 0; m--) chosen[m] = prev[m + 1][chosen[m + 1]];

  // Comprimir en lista de cambios [{ time, shift }]
  const regions = [];
  for (let m = 0; m < nM; m++) {
    const shift = candidates[chosen[m]];
    if (!regions.length || regions.at(-1).shift !== shift) {
      regions.push({ time: m === 0 ? 0 : measureStarts[m], shift });
    }
  }
  return regions;
}

/** Desplazamiento de octava activo (en semitonos) en el instante `t`. */
export function activeOctaveShiftAt(song, t) {
  const regs = song?.octaveRegions;
  if (!regs?.length) return 0;
  let cur = regs[0].shift;
  for (const r of regs) {
    if (r.time <= t + 0.001) cur = r.shift;
    else break;
  }
  return cur;
}

/** Próximo cambio de octava (si existe en el futuro). */
export function nextOctaveRegion(song, t) {
  const regs = song?.octaveRegions;
  if (!regs || regs.length < 2) return null;
  for (let i = 1; i < regs.length; i++) {
    if (regs[i].time > t) return { ...regs[i], fromShift: regs[i - 1].shift };
  }
  return null;
}

/** Desplazamiento de octava activo por mano { R, L } (en semitonos) en modo 'fit'. */
export function activeHandShiftsAt(song, t) {
  const hr = song?.handOctaveRegions;
  if (!hr) return { R: song?.transpose ?? 0, L: song?.transpose ?? 0 };
  const at = (list) => {
    if (!list?.length) return 0;
    let cur = list[0].shift;
    for (const r of list) {
      if (r.time <= t + 0.001) cur = r.shift;
      else break;
    }
    return cur;
  };
  return { R: at(hr.R), L: at(hr.L) };
}

/**
 * Aplica el modo de adaptación elegido sobre `song` de forma totalmente reversible
 * (guarda una copia inmutable `_origNotes` la primera vez).
 * Devuelve un resumen `{ mode, shifted, folded, autoOut, regions }`.
 */
export function applySongFit(song, mode, low, high) {
  if (!song) return null;
  if (!song._origNotes) {
    song._origNotes = song.notes.map((n) => ({
      midi: n.midi,
      time: n.time,
      duration: n.duration,
      velocity: n.velocity,
      hand: n.hand,
      track: n.track,
    }));
  }

  const base = song._origNotes.map((n) => ({ ...n, origMidi: n.midi, soundMidi: n.midi, octShift: 0 }));
  const measureStarts = buildMeasureStarts(song);
  let notes = base;
  let shifted = 0;
  let folded = 0;
  let autoOut = 0;
  let regions = null;
  let handOctaveRegions = null;

  if (mode === 'octave') {
    shifted = bestOctaveFit({ notes: base }, low, high);
    if (shifted) {
      for (const n of notes) {
        n.midi += shifted;
        n.soundMidi = n.midi;
        n.octShift = Math.round((n.midi - n.origMidi) / 12);
      }
    }
  } else if (mode === 'auto-out') {
    for (const n of notes) {
      if (n.hand !== 'X' && (n.midi < low || n.midi > high)) {
        n.hand = 'X';
        autoOut++;
      }
    }
  } else if (mode === 'dynamic') {
    regions = computeDynamicOctaves(base, measureStarts, low, high);
    for (const n of notes) {
      if (n.hand === 'X') continue;
      const shift = activeOctaveShiftAt({ octaveRegions: regions }, n.time);
      if (n.midi < low + shift || n.midi > high + shift) {
        n.hand = 'X';
        autoOut++;
      }
    }
  } else if (mode === 'fit') {
    shifted = bestOctaveFit({ notes: base }, low, high);
    for (const n of notes) {
      n.midi += shifted;
      n.soundMidi = n.midi; // por defecto la octava base global sí se aplica al sonido
      n.octShift = Math.round((n.midi - n.origMidi) / 12);
    }

    handOctaveRegions = {
      R: [{ time: 0, shift: shifted }],
      L: [{ time: 0, shift: shifted }],
    };

    // Comprobar si ya caben todas las notas tocables tras el desplazamiento global
    const hasOutliers = notes.some((n) => n.hand !== 'X' && (n.midi < low || n.midi > high));
    if (hasOutliers) {
      // Adaptación por zonas (mano + compás) manteniendo la forma musical de cada frase
      const nM = Math.max(1, measureStarts.length);
      for (const hand of ['R', 'L']) {
        const byMeasure = Array.from({ length: nM }, () => []);
        for (const n of notes) {
          if (n.hand === hand) byMeasure[measureIndexAt(measureStarts, n.time)].push(n);
        }
        const hRegs = [];
        let prevShift = 0;
        for (let m = 0; m < nM; m++) {
          const group = byMeasure[m];
          if (!group.length) continue;
          const needsFix = group.some((n) => n.midi + prevShift < low || n.midi + prevShift > high);
          let bestS = prevShift;
          if (needsFix || prevShift !== 0) {
            let bestScore = -Infinity;
            for (const oct of [-3, -2, -1, 0, 1, 2, 3]) {
              const s = oct * 12;
              const inRange = group.filter((n) => n.midi + s >= low && n.midi + s <= high).length;
              // Prioriza meter todas las notas; en empate prefiere 0 (original) y luego continuidad
              const score = inRange * 100 - Math.abs(oct) * 2 - (s === prevShift ? 0 : 0.8);
              if (score > bestScore) {
                bestScore = score;
                bestS = s;
              }
            }
          }
          prevShift = bestS;
          const totalShift = shifted + bestS;
          if (!hRegs.length || hRegs.at(-1).shift !== totalShift) {
            hRegs.push({ time: m === 0 ? 0 : measureStarts[m], shift: totalShift });
          }
          for (const n of group) {
            const origAfterBase = n.midi;
            const moved = foldMidi(n.midi + bestS, low, high);
            if (moved !== origAfterBase) folded++;
            n.midi = moved;
            n.octShift = Math.round((n.midi - n.origMidi) / 12);
          }
        }
        if (hRegs.length) handOctaveRegions[hand] = hRegs;
      }

      // Deduplicar octavas plegadas que hayan caído sobre la misma tecla y mismo instante
      notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
      const deduped = [];
      for (const n of notes) {
        const dup =
          n.hand !== 'X' &&
          deduped.findLast(
            (o) => o.hand !== 'X' && o.midi === n.midi && Math.abs(o.time - n.time) < 0.03,
          );
        if (dup) {
          dup.duration = Math.max(dup.duration, n.duration);
          dup.velocity = Math.max(dup.velocity, n.velocity);
          if (Math.abs(n.octShift) < Math.abs(dup.octShift)) {
            dup.octShift = n.octShift;
            dup.soundMidi = n.soundMidi;
          }
          continue;
        }
        deduped.push(n);
      }
      notes = deduped;
    }
  }

  song.notes = notes;
  song.transpose = shifted;
  song.fitMode = mode;
  song.octaveRegions = regions;
  song.handOctaveRegions = handOctaveRegions;
  song.fitSummary = { mode, shifted, folded, autoOut, regions: regions?.length ?? 0 };
  finalizeSong(song);
  return song.fitSummary;
}
