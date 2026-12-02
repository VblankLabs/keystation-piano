// Lectura de partituras MusicXML (.musicxml / .xml) y MusicXML comprimido (.mxl).
// Es el formato estándar que exportan MuseScore, Sibelius, Finale, Dorico, Audiveris…
//
// Qué se interpreta:
//  - notas, acordes, silencios, varias voces (backup/forward)
//  - ligaduras de prolongación (tie): las notas ligadas se unen en una sola barra
//  - pentagramas: en una parte de piano, pentagrama 1 = mano derecha, 2 = mano izquierda
//  - cambios de tempo y de compás
//  - repeticiones (barras de repetición y casillas 1ª / 2ª)
// Se ignoran: notas de adorno (grace), notas "cue" y percusión.

import { unzipSync, strFromU8 } from 'fflate';
import { finalizeSong } from './song.js';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Acepta ArrayBuffer de .mxl (zip) o de .musicxml/.xml (texto). */
export function songFromMusicXML(buffer, fileName = 'Partitura') {
  const bytes = new Uint8Array(buffer);
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"
  const xml = isZip ? xmlFromMxl(bytes) : new TextDecoder().decode(bytes);
  return parseMusicXML(xml, fileName);
}

function xmlFromMxl(bytes) {
  const files = unzipSync(bytes);
  const container = files['META-INF/container.xml'];
  if (container) {
    const doc = new DOMParser().parseFromString(strFromU8(container), 'application/xml');
    const path = doc.querySelector('rootfile')?.getAttribute('full-path');
    if (path && files[path]) return strFromU8(files[path]);
  }
  const name = Object.keys(files).find((f) => !f.startsWith('META-INF') && /\.(xml|musicxml)$/i.test(f));
  if (!name) throw new Error('El .mxl no contiene ninguna partitura');
  return strFromU8(files[name]);
}

const num = (el, sel, def = 0) => {
  const x = el.querySelector(sel);
  return x ? parseFloat(x.textContent) : def;
};
const kids = (el, tag) => [...el.children].filter((c) => c.tagName === tag);

export function parseMusicXML(xml, fileName = 'Partitura') {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML no válido');
  const root = doc.documentElement;
  if (root.tagName === 'score-timewise') throw new Error('MusicXML "timewise" no soportado; expórtalo como "partwise"');
  if (root.tagName !== 'score-partwise') throw new Error('No es un archivo MusicXML');

  const title =
    root.querySelector('work > work-title')?.textContent?.trim() ||
    root.querySelector('movement-title')?.textContent?.trim() ||
    fileName.replace(/\.(musicxml|xml|mxl)$/i, '');
  const author = root.querySelector('identification > creator[type="composer"]')?.textContent?.trim() || 'Partitura';

  // ── 1. leer cada parte compás a compás (en orden del documento) ──
  // Algunos programas (p. ej. Audiveris) solo escriben <divisions> en la primera parte:
  // las demás heredan el primer valor que aparezca en el documento.
  const defDivisions = parseFloat(root.querySelector('attributes > divisions')?.textContent) || 1;
  const parts = kids(root, 'part')
    .map((p) => readPart(p, defDivisions))
    .filter((p) => p.hasPitches);
  if (!parts.length) throw new Error('La partitura no tiene notas');

  // Alinear compases entre partes por su número (el reconocimiento de PDF a veces
  // se salta compases en una parte). La parte con más compases manda.
  const master = parts.reduce((a, b) => (b.measures.length > a.measures.length ? b : a));
  for (const p of parts) {
    if (p === master || p.measures.length === master.measures.length) continue;
    const byNum = new Map();
    for (const m of p.measures) if (!byNum.has(m.number)) byNum.set(m.number, m);
    p.measures = master.measures.map((ref) => byNum.get(ref.number) ?? { ...ref, notes: [], tempos: [], pedals: [], length: 0 });
  }
  const nMeasures = master.measures.length;

  // duración de cada compás = la más larga entre todas las partes
  const measureLen = [];
  for (let i = 0; i < nMeasures; i++) {
    let len = Math.max(...parts.map((p) => p.measures[i].length));
    if (len <= 0) len = master.measures[i].nominal;
    measureLen.push(len);
  }

  // ── 2. orden de reproducción (repeticiones y casillas) ──
  const order = playbackOrder(master.measures);

  // ── 3. manos ──
  const handOf = assignHands(parts);

  // ── 4. desplegar en el tiempo (en negras) ──
  const notes = [];
  const tempos = []; // { q, bpm }
  const beatsQ = []; // { q, measure, downbeat }
  const pedalQ = []; // { q, down }
  let q = 0;
  order.forEach((mi, k) => {
    const m0 = master.measures[mi];
    for (const p of parts) for (const t of p.measures[mi].tempos) tempos.push({ q: q + t.pos, bpm: t.bpm });
    for (const p of parts) for (const e of p.measures[mi].pedals) pedalQ.push({ q: q + e.pos, down: e.down });
    const unit = 4 / m0.time[1];
    const nBeats = Math.max(1, Math.round(measureLen[mi] / unit));
    for (let b = 0; b < nBeats; b++) beatsQ.push({ q: q + b * unit, measure: k + 1, downbeat: b === 0 });

    parts.forEach((p, pi) => {
      for (const n of p.measures[mi].notes) {
        const start = q + n.start;
        const open = p.openTies.get(n.midi);
        if (n.tieStop && open && Math.abs(open.endQ - start) < 0.01) {
          open.endQ = start + n.dur; // ligadura: alarga la nota anterior
          if (!n.tieStart) p.openTies.delete(n.midi);
          continue;
        }
        const note = { midi: n.midi, startQ: start, endQ: start + n.dur, hand: handOf(pi, n), velocity: 80 };
        notes.push(note);
        if (n.tieStart) p.openTies.set(n.midi, note);
        else p.openTies.delete(n.midi);
      }
    });
    q += measureLen[mi];
  });

  // ── 5. negras → segundos con el mapa de tempo ──
  tempos.sort((a, b) => a.q - b.q);
  if (!tempos.length || tempos[0].q > 0) tempos.unshift({ q: 0, bpm: tempos[0]?.bpm ?? 100 });
  const toSec = makeTempoMap(tempos);

  return finalizeSong({
    id: `xml:${fileName.toLowerCase()}`,
    title,
    author,
    bpm: Math.round(tempos[0].bpm),
    timeSig: parts[0].measures[0]?.time ?? [4, 4],
    beats: beatsQ.map((b) => ({ time: toSec(b.q), measure: b.measure, downbeat: b.downbeat })),
    pedalEvents: pedalQ.map((e) => ({ time: toSec(e.q), down: e.down })),
    notes: notes.map((n) => {
      const time = toSec(n.startQ);
      return {
        midi: n.midi,
        time,
        duration: Math.max(0.05, (toSec(n.endQ) - time) * 0.97),
        velocity: n.hand === 'L' ? 68 : n.velocity,
        hand: n.hand,
      };
    }),
  });
}

function readPart(part, defDivisions = 1) {
  let divisions = defDivisions;
  let time = [4, 4];
  let staves = 1;
  let maxStaff = 1;
  let hasPitches = false;
  const measures = [];

  for (const m of kids(part, 'measure')) {
    let cursor = 0;
    let maxCursor = 0;
    let lastStart = 0;
    const notes = [];
    const tempos = [];
    const pedals = []; // marcas de pedal: Ped. / *
    const barlines = kids(m, 'barline');

    for (const el of m.children) {
      switch (el.tagName) {
        case 'attributes': {
          divisions = num(el, 'divisions', divisions) || divisions;
          const tm = el.querySelector('time');
          if (tm) time = [num(tm, 'beats', 4), num(tm, 'beat-type', 4)];
          staves = num(el, 'staves', staves);
          break;
        }
        case 'backup':
          cursor = Math.max(0, cursor - num(el, 'duration') / divisions);
          break;
        case 'forward':
          cursor += num(el, 'duration') / divisions;
          break;
        case 'direction':
        case 'sound': {
          const s = el.tagName === 'sound' ? el : el.querySelector('sound');
          let bpm = s?.getAttribute('tempo') ? parseFloat(s.getAttribute('tempo')) : null;
          if (!bpm) {
            const mm = el.querySelector('metronome');
            const per = mm && num(mm, 'per-minute');
            if (per) {
              const unit = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25 }[mm.querySelector('beat-unit')?.textContent] ?? 1;
              bpm = per * unit * (mm.querySelector('beat-unit-dot') ? 1.5 : 1);
            }
          }
          if (bpm > 0) tempos.push({ pos: cursor, bpm });
          // pedal: <pedal type="start|stop|change"/> o <sound damper-pedal="yes|no"/>
          for (const pd of el.tagName === 'direction' ? el.querySelectorAll('direction-type > pedal') : []) {
            const type = pd.getAttribute('type');
            if (type === 'start' || type === 'resume') pedals.push({ pos: cursor, down: true });
            else if (type === 'stop' || type === 'discontinue') pedals.push({ pos: cursor, down: false });
            else if (type === 'change') pedals.push({ pos: cursor, down: false }, { pos: cursor + 0.05, down: true });
          }
          const damper = s?.getAttribute('damper-pedal');
          if (damper) pedals.push({ pos: cursor, down: damper === 'yes' || parseFloat(damper) >= 50 });
          break;
        }
        case 'note': {
          if (el.querySelector('grace') || el.querySelector('cue')) break;
          const dur = num(el, 'duration') / divisions;
          if (!Number.isFinite(dur) || dur <= 0) break;
          const chord = !!el.querySelector('chord');
          const start = chord ? lastStart : cursor;
          const pitch = el.querySelector('pitch');
          if (pitch) {
            const step = STEP[pitch.querySelector('step')?.textContent?.trim()?.toUpperCase()];
            if (step !== undefined) {
              hasPitches = true;
              const midi = Math.max(
                0,
                Math.min(127, (num(pitch, 'octave', 4) + 1) * 12 + step + Math.round(num(pitch, 'alter', 0))),
              );
              const ties = [...el.querySelectorAll(':scope > tie, notations > tied')].map((t) => t.getAttribute('type'));
              const staff = num(el, 'staff', 1);
              maxStaff = Math.max(maxStaff, staff);
              notes.push({
                midi,
                start,
                dur,
                staff,
                tieStart: ties.includes('start'),
                tieStop: ties.includes('stop'),
              });
            }
          }
          if (!chord) {
            lastStart = cursor;
            cursor += dur;
          }
          break;
        }
      }
      maxCursor = Math.max(maxCursor, cursor);
    }

    const rep = (dir) => barlines.find((b) => b.querySelector(`repeat[direction="${dir}"]`));
    const back = rep('backward');
    const ending = barlines.map((b) => b.querySelector('ending')).filter(Boolean);
    measures.push({
      number: m.getAttribute('number') ?? String(measures.length + 1),
      notes,
      tempos,
      pedals,
      time: [...time],
      staves,
      length: maxCursor,
      nominal: time[0] * (4 / time[1]),
      repeatForward: !!rep('forward'),
      repeatBackward: back ? parseInt(back.querySelector('repeat').getAttribute('times') || '2') : 0,
      endingStart: ending.find((e) => e.getAttribute('type') === 'start')?.getAttribute('number'),
      endingStop: ending.some((e) => e.getAttribute('type') !== 'start'),
    });
  }
  // si no declara <staves> pero usa <staff>2</staff>, es una parte de piano
  return { measures, hasPitches, staves: Math.max(staves, maxStaff), openTies: new Map() };
}

/** Despliega repeticiones y casillas de 1ª/2ª vez → lista de índices de compás. */
function playbackOrder(ms) {
  const order = [];
  const done = new Set();
  let start = 0;
  let pass = 1;
  let i = 0;
  while (i < ms.length && order.length < 10000) {
    const m = ms[i];
    if (m.repeatForward && pass === 1) start = i;
    if (m.endingStart) {
      const nums = m.endingStart.split(/[,\s]+/).map(Number);
      if (!nums.includes(pass)) {
        // saltar esta casilla hasta su final
        let j = i;
        while (j < ms.length - 1 && !ms[j].endingStop) j++;
        i = j + 1;
        continue;
      }
    }
    order.push(i);
    if (m.repeatBackward && !done.has(i)) {
      if (pass < m.repeatBackward) {
        pass++;
        i = start;
        continue;
      }
      done.add(i);
      pass = 1;
      start = i + 1;
    }
    i++;
  }
  return order;
}

function assignHands(parts) {
  const avg = (p) => {
    const all = p.measures.flatMap((m) => m.notes);
    return all.reduce((s, n) => s + n.midi, 0) / Math.max(1, all.length);
  };
  // parte de piano con dos pentagramas → por pentagrama
  if (parts.length === 1 && parts[0].staves >= 2) return (_, n) => (n.staff >= 2 ? 'L' : 'R');
  if (parts.length === 1) return (_, n) => (n.midi >= 60 ? 'R' : 'L');
  // si hay una parte de piano (2 pentagramas), las demás (voz, violín…) son
  // acompañamiento 'X': las toca la app y no cuentan para el alumno
  const piano = parts.findIndex((p) => p.staves >= 2);
  if (piano >= 0) return (pi, n) => (pi === piano ? (n.staff >= 2 ? 'L' : 'R') : 'X');
  // varias partes: la más aguda es la derecha, la más grave la izquierda
  const ranked = parts.map((p, i) => ({ i, a: avg(p) })).sort((x, y) => y.a - x.a);
  const top = ranked[0].i;
  const bottom = ranked.at(-1).i;
  return (pi, n) => {
    if (parts[pi].staves >= 2) return n.staff >= 2 ? 'L' : 'R';
    if (pi === top) return 'R';
    if (pi === bottom) return 'L';
    return n.midi >= 60 ? 'R' : 'L';
  };
}

function makeTempoMap(tempos) {
  // segundos acumulados al inicio de cada tramo de tempo
  const segs = [];
  let sec = 0;
  for (let i = 0; i < tempos.length; i++) {
    segs.push({ q: tempos[i].q, sec, spq: 60 / tempos[i].bpm });
    if (i + 1 < tempos.length) sec += (tempos[i + 1].q - tempos[i].q) * (60 / tempos[i].bpm);
  }
  return (q) => {
    let s = segs[0];
    for (const x of segs) if (x.q <= q) s = x;
    return s.sec + (q - s.q) * s.spq;
  };
}
