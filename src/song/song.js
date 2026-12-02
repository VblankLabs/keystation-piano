// Formato interno de canción + carga de archivos .mid
//
// song = {
//   title, author, bpm, timeSig: [num, den],
//   notes: [{ id, midi, time, duration, velocity, hand: 'L' | 'R' }],  (ordenadas por tiempo)
//   beats: [{ time, measure, downbeat }],
//   duration
// }

import ToneMidi from '@tonejs/midi';
const { Midi } = ToneMidi; // el paquete es CommonJS

export function finalizeSong(song) {
  song.notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  let duration = 0;
  let minMidi = Infinity;
  let maxMidi = -Infinity;
  for (let i = 0; i < song.notes.length; i++) {
    const n = song.notes[i];
    n.id = i;
    const end = n.time + n.duration;
    if (end > duration) duration = end;
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
  }
  song.duration = duration;
  if (!song.beats) song.beats = makeBeats(song.bpm, song.timeSig[0], song.duration);
  song.minMidi = song.notes.length ? minMidi : 60;
  song.maxMidi = song.notes.length ? maxMidi : 60;
  song.transpose = song.transpose ?? 0;
  if (song.pedalEvents || !song.pedal) {
    song.pedal = pedalSegments(song.pedalEvents ?? [], song.duration);
    delete song.pedalEvents;
  }
  return song;
}

/**
 * Convierte eventos de pedal [{ time, down }] en tramos [{ start, end }]
 * (cuándo hay que tener el pedal pisado).
 */
export function pedalSegments(events, duration) {
  const ev = [...events].sort((a, b) => a.time - b.time || (a.down ? 1 : -1)); // a igual tiempo: primero soltar
  const segs = [];
  let start = null;
  for (const e of ev) {
    if (e.down && start === null) start = e.time;
    else if (!e.down && start !== null) {
      if (e.time - start > 0.03) segs.push({ start, end: e.time });
      start = null;
    }
  }
  if (start !== null) segs.push({ start, end: Math.max(start + 0.1, duration) });
  return segs;
}

/** ¿Hay que tener el pedal pisado en el instante t? */
export function pedalRequiredAt(song, t) {
  for (const s of song?.pedal ?? []) {
    if (s.start > t) break;
    if (t < s.end) return true;
  }
  return false;
}

function makeBeats(bpm, perMeasure, duration) {
  const beats = [];
  const spb = 60 / bpm;
  for (let i = 0, t = 0; t <= duration + spb; i++, t = i * spb) {
    beats.push({ time: t, measure: Math.floor(i / perMeasure) + 1, downbeat: i % perMeasure === 0 });
  }
  return beats;
}

/** Transpone una canción en semitonos (p. ej. ±12 para que quepa en 49 teclas). */
export function transposeSong(song, semitones) {
  for (const n of song.notes) n.midi += semitones;
  song.transpose += semitones;
  song.minMidi += semitones;
  song.maxMidi += semitones;
}

/** Busca el desplazamiento de octava que mete más notas dentro del rango del teclado. */
export function bestOctaveFit(song, low, high) {
  let best = 0;
  let bestCount = -1;
  for (let oct = -3; oct <= 3; oct++) {
    const s = oct * 12;
    const count = song.notes.filter((n) => n.hand !== 'X' && n.midi + s >= low && n.midi + s <= high).length;
    if (count > bestCount || (count === bestCount && Math.abs(oct) < Math.abs(best / 12))) {
      bestCount = count;
      best = s;
    }
  }
  return best;
}

/** Convierte un ArrayBuffer de un archivo .mid al formato interno. */
export function songFromMidi(buffer, fileName = 'MIDI', trackRoles = null) {
  const midi = new Midi(buffer);
  const rawTracks = midi.tracks.filter((t) => t.notes.length > 0 && t.channel !== 9 && !t.instrument.percussion);

  // Asignación por defecto: con 2+ pistas, la de tono medio más alto = R, la más grave = L, resto auto/X
  const avg = (t) => t.notes.reduce((s, n) => s + n.midi, 0) / t.notes.length;
  const order = rawTracks.map((t, i) => ({ i, avg: avg(t) })).sort((a, b) => b.avg - a.avg);
  const defaultRole = (idx) => {
    if (rawTracks.length === 1) return 'split';
    if (idx === order[0].i) return 'R';
    if (idx === order.at(-1).i) return 'L';
    return rawTracks.length > 2 ? 'X' : 'split';
  };

  const tracksMeta = rawTracks.map((t, i) => {
    const role = trackRoles?.[i] ?? defaultRole(i);
    return {
      index: i,
      name: t.name?.trim() || t.instrument?.name || `Pista ${i + 1}`,
      instrument: t.instrument?.name || '',
      noteCount: t.notes.length,
      avgMidi: Math.round(avg(t)),
      role, // 'R' | 'L' | 'split' | 'X' | 'off'
    };
  });

  const notes = [];
  rawTracks.forEach((t, i) => {
    const role = tracksMeta[i].role;
    if (role === 'off') return;
    for (const n of t.notes) {
      const hand = role === 'split' ? (n.midi >= 60 ? 'R' : 'L') : role;
      notes.push({ ...toNote(n, hand), track: i });
    }
  });

  const ts = midi.header.timeSignatures[0]?.timeSignature ?? [4, 4];
  const bpm = midi.header.tempos[0]?.bpm ?? 120;

  // pulsos reales usando el mapa de tempo del archivo
  const ppq = midi.header.ppq;
  const ticksPerBeat = ppq * (4 / ts[1]);
  let lastTick = 0;
  for (const t of rawTracks) {
    for (const n of t.notes) {
      const end = n.ticks + (n.durationTicks || 0);
      if (end > lastTick) lastTick = end;
    }
  }
  const beats = [];
  if (lastTick > 0 && ticksPerBeat > 0) {
    for (let i = 0, tick = 0; tick <= lastTick + ticksPerBeat; i++, tick = i * ticksPerBeat) {
      beats.push({ time: midi.header.ticksToSeconds(tick), measure: Math.floor(i / ts[0]) + 1, downbeat: i % ts[0] === 0 });
    }
  }

  // pedal de sustain (CC64) de cualquier pista
  const pedalEvents = midi.tracks.flatMap((t) =>
    (t.controlChanges[64] ?? []).map((cc) => ({ time: cc.time, down: cc.value >= 0.5 })),
  );

  const song = finalizeSong({
    id: `midi:${fileName.toLowerCase()}`,
    title: midi.name || fileName.replace(/\.midi?$/i, ''),
    author: 'Archivo MIDI',
    bpm: Math.round(bpm),
    timeSig: ts,
    beats,
    notes,
    pedalEvents,
    tracks: tracksMeta,
  });
  // Guarda buffer original para reasignar pistas sin perder notas silenciadas
  song._midiBuffer = buffer;
  song._fileName = fileName;
  return song;
}

const toNote = (n, hand) => ({
  midi: n.midi,
  time: n.time,
  duration: Math.max(0.05, n.duration),
  velocity: Math.max(1, Math.min(127, Math.round(n.velocity * 127))),
  hand,
});
