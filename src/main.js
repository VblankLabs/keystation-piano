// ─────────────────────────────────────────────────────────────
//  KEYSTATION PIANO — entry point
//  Connects: inputs (MIDI / PC keyboard / mouse) → note router
//            → internal audio & MIDI out (Kontakt/DAW) → render + game
// ─────────────────────────────────────────────────────────────

import './styles.css';
import { CONFIG, noteName } from './config.js';
import { t, getLang, setLang, applyDomI18n } from './i18n.js';
import { AudioEngine } from './audio/engine.js';
import { INSTRUMENTS, getInstrument, instrumentLabel, instrumentGroupLabel } from './audio/instruments.js';
import { MidiIO } from './input/midi.js';
import { ComputerKeyboard } from './input/keyboard.js';
import { Pedal } from './input/pedal.js';
import { Renderer } from './render/renderer.js';
import { Player } from './game/player.js';
import { DEMOS } from './song/demos.js';
import { FIT_MODES, applySongFit, activeOctaveShiftAt, activeHandShiftsAt, nextOctaveRegion } from './song/fit.js';
import { loadSettings, saveSettings } from './ui/settings.js';
import { $, escHtml, fillSelect, toast } from './ui/dom.js';
import { recordSongResult } from './ui/progress.js';
import { setupVelocityUI } from './ui/velocity-ui.js';
import { setupPedalUI } from './ui/pedal-ui.js';
import { setupLibrary, demoTitleAuthor } from './ui/library.js';

const C = CONFIG.colors;
const S = loadSettings();
setLang(S.lang);

// ── core ────────────────────────────────────────────────────
const engine = new AudioEngine();
engine.velocityCurve = 1; // curve is applied upstream (also for MIDI out)
const renderer = new Renderer($('canvas'));
const userSoundPitch = new Map(); // pressedMidi -> soundedMidi (for original-pitch option)

const player = new Player({
  onAutoOn: (n) => {
    const pitch = S.fitOrigPitch ? (n.soundMidi ?? n.midi) : n.midi;
    n._soundedMidi = pitch;
    soundOn(pitch, n.velocity);
    renderer.keyDown(n.midi, handColors(n.hand), 'auto', n.velocity);
  },
  onAutoOff: (n) => {
    const pitch = n._soundedMidi ?? n.midi;
    const heldByUser = [...userSoundPitch.values()].includes(pitch);
    if (!heldByUser) soundOff(pitch);
    renderer.keyUp(n.midi, 'auto');
  },
  onAutoPedal: (down) => {
    pedalState.auto = down;
    applySustain();
  },
  onBeat: (b) => engine.click(b.downbeat),
  onMiss: (n) => renderer.popup(n.midi, t('rateMiss'), C.miss),
  onLoopComplete: ({ clean }) => {
    if (S.loopAutoSpeed && clean && S.speed < 100) {
      const next = Math.min(100, S.speed + 5);
      setSpeed(next);
      toast(t('toastLoopClean', { pct: next }));
    }
  },
  onEnd: (res) => showResults(res),
});
let pendingA = null;

const handColors = (hand) => (hand === 'L' ? C.left : hand === 'X' ? C.other : C.right);

// ── note router ─────────────────────────────────────────────
function soundOn(midi, vel) {
  if (S.internal || !mio.output) engine.noteOn(midi, vel);
  mio.noteOn(midi, vel, S.midiCh);
}
function soundOff(midi) {
  engine.noteOff(midi);
  mio.noteOff(midi, S.midiCh);
}

function userNoteOn(midi, vel) {
  if (!started) return start();
  let colors = C.free;
  const res = player.userNoteOn(midi);
  const pitch = S.fitOrigPitch && res?.note?.soundMidi != null ? res.note.soundMidi : midi;
  userSoundPitch.set(midi, pitch);
  soundOn(pitch, vel);
  if (res?.note) {
    colors = handColors(res.note.hand);
    if (player.mode === 'play') {
      const label = { perfect: t('ratePerfect'), good: t('rateGood'), ok: t('rateOk') }[res.rating];
      renderer.popup(midi, label, { perfect: C.perfect, good: C.good, ok: '#cbd5e1' }[res.rating]);
    }
    if (CONFIG.effects.particles) renderer.burst(midi, '#ffffff', 0.6);
  } else if (res?.wrong) {
    renderer.wrong(midi);
  }
  if (!player.song) renderer.ensureVisible(midi);
  renderer.keyDown(midi, colors, 'user', vel);
}

function userNoteOff(midi) {
  const pitch = userSoundPitch.get(midi) ?? midi;
  userSoundPitch.delete(midi);
  const heldByAuto = [...player.autoActive.values()].some((n) => (n._soundedMidi ?? n.midi) === pitch);
  if (!heldByAuto) soundOff(pitch);
  renderer.keyUp(midi, 'user');
}

// ── sustain pedal ───────────────────────────────────────────
const pedalState = { midi: false, kbd: false, mouse: false, auto: false, on: false };
function applySustain() {
  const user = pedalState.midi || pedalState.kbd || pedalState.mouse;
  renderer.pedal.user = user;
  renderer.pedal.auto = pedalState.auto;
  const on = user || pedalState.auto;
  if (on === pedalState.on) return;
  pedalState.on = on;
  engine.setSustain(on);
  mio.cc(64, on ? 127 : 0, S.midiCh);
  $('pillSustain').classList.toggle('on', on);
}

const pedal = new Pedal({
  cc: S.pedalCC,
  invert: S.pedalInvert,
  onChange: (down) => {
    pedalState.midi = down;
    applySustain();
    pedalUI?.refresh();
  },
  onRaw: (raw) => pedalUI?.updateMonitor(raw),
  onSuspectInverted: () =>
    toast(t('toastPedalSuspect'), {
      label: t('toastPedalInvertBtn'),
      run: () => pedalUI?.setPedalInvert(true),
    }),
});

// ── inputs ──────────────────────────────────────────────────
const mio = new MidiIO({
  onNoteOn: (m, v) => {
    flashMidiChip();
    userNoteOn(m, velocityUI.applyVelocity(v));
  },
  onNoteOff: userNoteOff,
  onControl: (cc, val, ch) => {
    if (!pedal.handleCC(cc, val, ch)) mio.cc(cc, val, S.midiCh);
  },
  onPitchBend: (lsb, msb) => mio.pitchBend(lsb, msb, S.midiCh),
  onDevicesChanged: refreshMidiUI,
});

const refreshPcOctavePill = () => {
  const o = pcKeys.octave;
  $('pillOctave').textContent = t('pcOctave', { oct: `${o > 0 ? '+' : ''}${o}` });
};
const pcKeys = new ComputerKeyboard({
  onNoteOn: userNoteOn,
  onNoteOff: userNoteOff,
  onSustain: (on) => {
    pedalState.kbd = on;
    applySustain();
  },
  onOctave: () => refreshPcOctavePill(),
});
renderer.labelFor = (m) => pcKeys.labelFor(m);

// mouse / touch on drawn keyboard
{
  const canvas = $('canvas');
  const active = new Map();
  const noteAt = (e) => {
    const r = canvas.getBoundingClientRect();
    const y = e.clientY - r.top;
    if (y < renderer.kbTop) return null;
    return renderer.layout.hit(e.clientX - r.left, y, renderer.kbTop, renderer.kbH);
  };
  canvas.addEventListener('pointerdown', (e) => {
    const r0 = canvas.getBoundingClientRect();
    if (e.clientX - r0.left < renderer.gutter && e.clientY - r0.top >= renderer.kbTop) {
      const pid = e.pointerId;
      canvas.setPointerCapture(pid);
      pedalState.mouse = true;
      applySustain();
      const release = (ev) => {
        if (ev && ev.pointerId !== pid) return;
        pedalState.mouse = false;
        applySustain();
        canvas.removeEventListener('pointerup', release);
        canvas.removeEventListener('pointercancel', release);
        canvas.removeEventListener('lostpointercapture', release);
      };
      canvas.addEventListener('pointerup', release);
      canvas.addEventListener('pointercancel', release);
      canvas.addEventListener('lostpointercapture', release);
      return;
    }
    const m = noteAt(e);
    if (m == null) return;
    canvas.setPointerCapture(e.pointerId);
    const r = canvas.getBoundingClientRect();
    const frac = Math.min(1, (e.clientY - r.top - renderer.kbTop) / renderer.kbH);
    const vel = Math.max(1, Math.min(127, Math.round(S.pcVelocity * (0.75 + 0.35 * frac))));
    active.set(e.pointerId, m);
    userNoteOn(m, vel);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!active.has(e.pointerId)) return;
    const m = noteAt(e);
    const prev = active.get(e.pointerId);
    if (m != null && m !== prev) {
      userNoteOff(prev);
      active.set(e.pointerId, m);
      userNoteOn(m, S.pcVelocity);
    }
  });
  const up = (e) => {
    if (!active.has(e.pointerId)) return;
    userNoteOff(active.get(e.pointerId));
    active.delete(e.pointerId);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  window.addEventListener('blur', () => {
    for (const midi of active.values()) userNoteOff(midi);
    active.clear();
    if (pedalState.mouse) {
      pedalState.mouse = false;
      applySustain();
    }
  });
}

// ── startup ─────────────────────────────────────────────────
let started = false;
async function start() {
  if (started) return;
  started = true;
  $('splash').classList.remove('show');
  await engine.resume();
  await mio.init(S.midiIn || CONFIG.preferredMidiInput, S.midiOut);
  refreshMidiUI();
  await loadInstrument(S.instrument);
}
$('btnStart').onclick = start;
window.addEventListener(
  'keydown',
  (e) => {
    if (started || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(Shift|Control|Alt|Meta|F\d+|Tab)$/.test(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    start();
  },
  { capture: true },
);

let instLoadSeq = 0;
async function loadInstrument(id) {
  const def = getInstrument(id);
  const seq = ++instLoadSeq;
  S.instrument = def.id;
  saveSettings(S);
  const name = instrumentLabel(def);
  $('pillInstrument').textContent = name;
  if (!engine.isLoaded(def.id)) {
    $('loaderText').textContent = t('loadingInst', { name });
    $('loaderFill').style.width = '0%';
    $('loader').classList.add('show');
  }
  engine.onLoadProgress = (p) => {
    if (seq === instLoadSeq && p.total) $('loaderFill').style.width = `${(p.loaded / p.total) * 100}%`;
  };
  try {
    await engine.load(def.id);
  } catch (e) {
    console.error(e);
    if (seq === instLoadSeq) toast(t('toastInstFail', { name }));
  }
  if (seq === instLoadSeq) $('loader').classList.remove('show');
}

// ── songs & range adaptation ────────────────────────────────
function physRange() {
  const kb = CONFIG.keyboards[S.keyboard] ?? CONFIG.keyboards[49];
  return [kb.low, kb.high];
}

function applyRange() {
  const [pl, ph] = physRange();
  const s = player.song;
  if (!s) return renderer.setRange(pl, ph, pl, ph);
  if (s.fitMode === 'fit') {
    renderer.setRange(pl, ph, pl, ph);
  } else if (s.fitMode === 'dynamic') {
    const sh = activeOctaveShiftAt(s, player.t);
    renderer.setRange(Math.min(pl + sh, s.minMidi), Math.max(ph + sh, s.maxMidi), pl + sh, ph + sh);
  } else {
    renderer.setRange(Math.min(pl, s.minMidi), Math.max(ph, s.maxMidi), pl, ph);
  }
}

function silenceAll() {
  userSoundPitch.clear();
  renderer.clearKeys();
  engine.allNotesOff();
  mio.allNotesOff();
  if (pedalState.on) {
    engine.setSustain(true);
    mio.cc(64, 127, S.midiCh);
  }
}

function describeFit(sum) {
  if (!sum) return null;
  const octStr = (semi) => `${semi > 0 ? '+' : ''}${semi / 12}`;
  if (sum.mode === 'fit') {
    if (sum.folded) {
      const base = sum.shifted ? t('toastFitBase', { oct: octStr(sum.shifted) }) : '';
      return t('toastFitFolded', { kb: S.keyboard, base, folded: sum.folded });
    }
    if (sum.shifted) return t('toastFitShifted', { oct: octStr(sum.shifted), kb: S.keyboard });
  } else if (sum.mode === 'dynamic') {
    if (sum.regions > 1) return t('toastFitDyn', { n: sum.regions - 1 });
    if (sum.autoOut) return t('toastFitDynAuto', { n: sum.autoOut });
  } else if (sum.mode === 'octave' && sum.shifted) {
    return t('toastFitOct', { oct: octStr(sum.shifted) });
  } else if (sum.mode === 'auto-out' && sum.autoOut) {
    return t('toastFitAutoOut', { n: sum.autoOut, kb: S.keyboard });
  }
  return null;
}

function applyFitToCurrent(showToast = true) {
  const s = player.song;
  if (!s) return;
  const [pl, ph] = physRange();
  player.seek(player.t);
  renderer.autoKeys.clear();
  const sum = applySongFit(s, S.fitMode, pl, ph);
  player.seek(player.t);
  applyRange();
  const msg = describeFit(sum);
  if (showToast && msg) toast(msg);
}

function updateSongTitle() {
  const s = player.song;
  if (!s) {
    $('songTitle').textContent = t('freeMode');
    return;
  }
  if (s.demoId) {
    const demo = DEMOS.find((d) => d.id === s.demoId);
    if (demo) {
      const meta = demoTitleAuthor(demo);
      s.title = meta.title;
      s.author = meta.author;
    }
  }
  $('songTitle').textContent = `${s.title} · ${s.author}`;
}

function loadSong(song) {
  silenceAll();
  const [pl, ph] = physRange();
  const sum = applySongFit(song, S.fitMode, pl, ph);
  player.load(song);
  player.loop = null;
  pendingA = null;
  player.resetStats();
  renderer.freeMode = false;
  applyRange();
  document.body.classList.remove('no-song');
  updateSongTitle();
  $('timeTot').textContent = fmt(song.duration);
  $('btnTracks').style.display = song.tracks && song.tracks.length >= 2 ? '' : 'none';
  updateLoopUI();
  closeAll();
  const msg = describeFit(sum);
  if (msg) toast(msg);
}

function freeMode() {
  player.pause();
  player.song = null;
  player.loop = null;
  pendingA = null;
  renderer.freeMode = true;
  silenceAll();
  applyRange();
  updateLoopUI();
  $('btnTracks').style.display = 'none';
  $('pillOctaveCue').classList.remove('on', 'urgent', 'shifted');
  document.body.classList.add('no-song');
  updateSongTitle();
  closeAll();
}

// ── UI modules ──────────────────────────────────────────────
function closeAll() {
  pedal.cancelLearn();
  velocityUI?.cancelCalibration();
  ['library', 'results', 'omrHelp', 'pedalWizard', 'pedalHelp', 'velWizard', 'tracksModal'].forEach((id) =>
    $(id).classList.remove('show'),
  );
  $('settings').classList.remove('show');
}

const velocityUI = setupVelocityUI({ S, mio, closeAll });
const pedalUI = setupPedalUI({ S, pedal, mio, player, closeAll });
const library = setupLibrary({
  onLoadSong: loadSong,
  onFreeMode: freeMode,
  closeAll,
  getCurrentSong: () => player.song,
});

// ── practice controls ───────────────────────────────────────
function bindSeg(id, value, onChange) {
  const seg = $(id);
  const set = (v) => {
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.v === v));
  };
  seg.querySelectorAll('button').forEach(
    (b) =>
      (b.onclick = () => {
        set(b.dataset.v);
        onChange(b.dataset.v);
      }),
  );
  set(value);
  return set;
}

bindSeg('segMode', S.mode, (v) => {
  S.mode = v;
  player.setMode(v);
  player.resetStats();
  renderer.clearKeys();
  saveSettings(S);
});
bindSeg('segHands', S.hands, (v) => {
  S.hands = v;
  player.setHands(v);
  renderer.clearKeys();
  saveSettings(S);
});
player.mode = S.mode;
player.hands = S.hands;

function setSpeed(pct) {
  pct = Math.max(25, Math.min(150, pct));
  S.speed = pct;
  player.speed = pct / 100;
  $('speed').value = pct;
  $('speedVal').textContent = pct + '%';
  saveSettings(S);
}
$('speed').oninput = (e) => setSpeed(+e.target.value);
setSpeed(S.speed);

function setMetronome(on) {
  S.metronome = on;
  player.metronome = on;
  $('btnMetro').classList.toggle('active', on);
  saveSettings(S);
}
$('btnMetro').onclick = () => setMetronome(!S.metronome);
setMetronome(S.metronome);

$('btnPlay').onclick = () => togglePlay();
$('btnRestart').onclick = () => {
  renderer.clearKeys();
  player.restart();
};
function togglePlay() {
  if (!player.song) return;
  start();
  player.toggle();
  if (!player.playing) renderer.autoKeys.clear();
}

// A-B loop + progressive speed
$('btnLoopA').onclick = () => {
  if (!player.song) return;
  pendingA = Math.max(0, Math.min(player.t, player.song.duration));
  player.loop = null;
  updateLoopUI();
  toast(t('toastLoopA'));
};
$('btnLoopB').onclick = () => {
  if (!player.song || pendingA == null) return toast(t('toastLoopNeedA'));
  const b = Math.min(player.t, player.song.duration);
  if (b - pendingA < 0.5) return toast(t('toastLoopOrder'));
  player.loop = { a: pendingA, b };
  pendingA = null;
  player.seek(player.loop.a);
  updateLoopUI();
};
$('btnLoopAuto').classList.toggle('active', !!S.loopAutoSpeed);
$('btnLoopAuto').onclick = () => {
  S.loopAutoSpeed = !S.loopAutoSpeed;
  $('btnLoopAuto').classList.toggle('active', S.loopAutoSpeed);
  saveSettings(S);
  toast(t(S.loopAutoSpeed ? 'toastLoopAutoOn' : 'toastLoopAutoOff'));
};
$('btnLoopClear').onclick = () => {
  player.loop = null;
  pendingA = null;
  updateLoopUI();
};
function updateLoopUI() {
  const el = $('seekLoop');
  const s = player.song;
  $('btnLoopA').classList.toggle('active', pendingA != null || !!player.loop);
  $('btnLoopB').classList.toggle('active', !!player.loop);
  if (!s || s.duration <= 0 || (!player.loop && pendingA == null)) return (el.style.display = 'none');
  const a = player.loop?.a ?? pendingA;
  const b = player.loop?.b ?? a;
  el.style.display = 'block';
  el.style.left = (a / s.duration) * 100 + '%';
  el.style.width = Math.max(0.5, ((b - a) / s.duration) * 100) + '%';
}

$('selFit').onchange = (e) => {
  S.fitMode = e.target.value;
  saveSettings(S);
  applyFitToCurrent(true);
};

// seekbar
{
  const bar = $('seekbar');
  let drag = false;
  const seekTo = (e) => {
    if (!player.song) return;
    const r = bar.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    player.seek(f * player.song.duration);
    renderer.autoKeys.clear();
  };
  bar.addEventListener('pointerdown', (e) => {
    drag = true;
    bar.setPointerCapture(e.pointerId);
    seekTo(e);
  });
  bar.addEventListener('pointermove', (e) => drag && seekTo(e));
  const endDrag = () => (drag = false);
  bar.addEventListener('pointerup', endDrag);
  bar.addEventListener('pointercancel', endDrag);
  bar.addEventListener('lostpointercapture', endDrag);
}

// ── general settings & language ─────────────────────────────
function refreshDynamicSelects() {
  fillSelect(
    $('selFit'),
    FIT_MODES.map((m) => ({ value: m.value, label: t(`fitModes.${m.value}`) })),
    S.fitMode || 'fit',
  );
  fillSelect(
    $('selInstrument'),
    INSTRUMENTS.map((i) => ({ value: i.id, label: instrumentLabel(i), group: instrumentGroupLabel(i.group) })),
    S.instrument,
  );
  fillSelect(
    $('selKeyboard'),
    Object.keys(CONFIG.keyboards).map((k) => ({ value: k, label: t(`kbSizes.${k}`) })),
    String(S.keyboard),
  );
  fillSelect(
    $('selMidiCh'),
    Array.from({ length: 16 }, (_, i) => ({ value: i, label: t('channelLabel', { n: i + 1 }) })),
    String(S.midiCh),
  );
  $('pillInstrument').textContent = instrumentLabel(getInstrument(S.instrument));
}

function applyLanguage(lang) {
  S.lang = setLang(lang);
  saveSettings(S);
  applyDomI18n();
  $('btnLang').textContent = S.lang.toUpperCase();
  $('selLang').value = S.lang;
  refreshDynamicSelects();
  refreshMidiUI();
  refreshPcOctavePill();
  updateSongTitle();
  velocityUI.refreshI18n();
  pedalUI.refresh();
  library.render();
  // force HUD pill refresh on next frame
  delete hudCache.pillOctaveCue;
  delete hudCache.pillPedalHint;
}

$('btnLang').onclick = () => applyLanguage(getLang() === 'es' ? 'en' : 'es');
$('selLang').onchange = (e) => applyLanguage(e.target.value);

$('selInstrument').onchange = (e) => loadInstrument(e.target.value);

$('selKeyboard').onchange = (e) => {
  S.keyboard = +e.target.value;
  saveSettings(S);
  if (player.song) applyFitToCurrent(true);
  else applyRange();
};
$('chkFitOrigPitch').checked = !!S.fitOrigPitch;
$('chkFitOrigPitch').onchange = (e) => {
  S.fitOrigPitch = e.target.checked;
  saveSettings(S);
};

$('selMidiCh').onchange = (e) => {
  mio.allNotesOff();
  S.midiCh = +e.target.value;
  saveSettings(S);
};

$('volume').value = S.volume * 100;
engine.setVolume(S.volume);
$('volume').oninput = (e) => {
  S.volume = e.target.value / 100;
  engine.setVolume(S.volume);
  saveSettings(S);
};
$('reverb').value = S.reverb * 100;
engine.setReverb(S.reverb);
$('reverb').oninput = (e) => {
  S.reverb = e.target.value / 100;
  engine.setReverb(S.reverb);
  saveSettings(S);
};

$('chkInternal').checked = S.internal;
$('chkInternal').onchange = (e) => {
  S.internal = e.target.checked;
  if (!S.internal) engine.allNotesOff();
  saveSettings(S);
  refreshOutputPill();
};

$('lookahead').value = S.lookahead * 10;
renderer.opts.lookahead = S.lookahead;
$('lookahead').oninput = (e) => {
  S.lookahead = e.target.value / 10;
  renderer.opts.lookahead = S.lookahead;
  saveSettings(S);
};

$('selLeadIn').value = String(S.leadIn ?? CONFIG.leadIn);
player.leadIn = Number($('selLeadIn').value);
$('selLeadIn').onchange = (e) => {
  S.leadIn = Number(e.target.value);
  player.leadIn = S.leadIn;
  saveSettings(S);
};

const bindCheck = (id, key, apply) => {
  $(id).checked = S[key];
  apply(S[key]);
  $(id).onchange = (e) => {
    S[key] = e.target.checked;
    apply(S[key]);
    saveSettings(S);
  };
};
bindCheck('chkNames', 'noteNames', (v) => (renderer.opts.noteNames = v));
bindCheck('chkKeyLabels', 'keyLabels', (v) => (renderer.opts.keyLabels = v));
bindCheck('chkParticles', 'particles', (v) => (CONFIG.effects.particles = v));
bindCheck('chkBeams', 'beams', (v) => (CONFIG.effects.lightBeams = v));

function refreshMidiUI() {
  const ins = mio.inputs;
  fillSelect(
    $('selMidiIn'),
    [{ value: '', label: ins.length ? t('midiNone') : t('midiNotFound') }, ...ins.map((i) => ({ value: i.id, label: i.name }))],
    mio.input?.id ?? '',
  );
  const outs = mio.outputs;
  fillSelect(
    $('selMidiOut'),
    [{ value: '', label: t('midiOutNone') }, ...outs.map((o) => ({ value: o.id, label: o.name }))],
    mio.output?.id ?? '',
  );
  const chip = $('midiChip');
  chip.classList.toggle('on', !!mio.input);
  $('midiName').textContent = mio.input ? mio.input.name : mio.supported ? t('noMidi') : t('midiUnsupported');
  $('midiNote').innerHTML = !mio.supported
    ? t('midiNoteUnsupported')
    : mio.input
      ? t('midiNoteConnected', { name: escHtml(mio.input.name) })
      : t('midiNoteDisconnected');
  refreshOutputPill();
}
$('selMidiIn').onchange = (e) => {
  mio.selectInput(e.target.value);
  S.midiIn = mio.input?.name ?? '';
  mio.preferredInput = S.midiIn || CONFIG.preferredMidiInput;
  saveSettings(S);
};
$('selMidiOut').onchange = (e) => {
  mio.selectOutput(e.target.value);
  S.midiOut = mio.output?.name ?? '';
  mio.preferredOutput = S.midiOut;
  saveSettings(S);
  refreshOutputPill();
};
function refreshOutputPill() {
  const out = mio.output;
  $('pillOutput').textContent = out ? `→ ${out.name}${S.internal ? ' ' + t('internalPlus') : ''}` : t('internalSound');
}

let chipTimer;
function flashMidiChip() {
  const chip = $('midiChip');
  chip.classList.add('activity');
  clearTimeout(chipTimer);
  chipTimer = setTimeout(() => chip.classList.remove('activity'), 120);
}

// ── panels & results ────────────────────────────────────────
$('btnLibrary').onclick = () => {
  closeAll();
  library.render();
  $('library').classList.add('show');
};
$('btnSettings').onclick = () => {
  $('settings').classList.toggle('show');
  velocityUI.redrawGraph();
};
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeAll));
document.querySelectorAll('.overlay').forEach((o) =>
  o.addEventListener('pointerdown', (e) => e.target === o && o.id !== 'splash' && closeAll()),
);
$('btnFullscreen').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

function showResults(r) {
  const titles = t('resTitles');
  const isListen = r.mode === 'listen';
  const isNewBest = !isListen && recordSongResult(player.song, r, { speed: S.speed, hands: S.hands });
  if (isNewBest) library.render();
  $('stars').style.display = isListen ? 'none' : '';
  document.querySelector('.res-grid').style.display = isListen ? 'none' : '';
  $('resBest').classList.toggle('show', isNewBest);
  if (!isListen) {
    $('stars').innerHTML = [1, 2, 3, 4, 5].map((i) => `<span class="${i <= r.stars ? 'on' : 'off'}">★</span>`).join('');
    $('resTitle').textContent = titles[r.stars - 1];
    $('resAcc').textContent = Math.round(r.accuracy * 100) + '%';
    $('resCombo').textContent = r.maxCombo;
    $('resScore').textContent = Math.round(r.score);
    $('resDetail').textContent = t('resDetail', r);
  } else {
    $('resTitle').textContent = t('resListenTitle');
    $('resDetail').textContent = t('resListenDesc');
  }
  $('results').classList.add('show');
}
$('btnResRetry').onclick = () => {
  closeAll();
  renderer.clearKeys();
  player.restart();
  player.play();
};
$('btnResLib').onclick = () => {
  closeAll();
  library.render();
  $('library').classList.add('show');
};

// ── keyboard shortcuts ──────────────────────────────────────
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) && e.code !== 'Escape') return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) togglePlay();
  } else if (e.code === 'Backspace' || e.code === 'Home') {
    e.preventDefault();
    $('btnRestart').click();
  } else if (e.code === 'Escape') closeAll();
  else if (e.code === 'ArrowUp') {
    e.preventDefault();
    setSpeed(S.speed + 5);
  } else if (e.code === 'ArrowDown') {
    e.preventDefault();
    setSpeed(S.speed - 5);
  } else if (e.ctrlKey && (e.code === 'ArrowLeft' || e.code === 'ArrowRight') && player.song) {
    e.preventDefault();
    renderer.clearKeys();
    player.seek(player.t + (e.code === 'ArrowRight' ? 5 : -5));
  } else if (e.code === 'Enter' && !e.repeat && !$('library').classList.contains('show')) {
    $('btnLibrary').click();
  }
});
document.addEventListener('click', (e) => e.target.closest('button')?.blur());

// ── main loop ───────────────────────────────────────────────
const fmt = (s) => {
  s = Math.max(0, s);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};
let last = performance.now();
let pedalHintSince = 0;
const hudCache = {};
function setText(id, v) {
  if (hudCache[id] === v) return false;
  hudCache[id] = v;
  $(id).textContent = v;
  return true;
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  player.update(dt);
  renderer.draw(dt, player);

  document.body.classList.toggle('playing', player.playing);
  $('pillWaiting').classList.toggle('on', player.waiting);
  const mismatch = renderer.pedalMismatch(player, player.t);
  pedalHintSince = mismatch ? pedalHintSince || now : 0;
  const showHint = mismatch && now - pedalHintSince > 120;
  $('pillPedalHint').classList.toggle('on', !!showHint);
  if (showHint) setText('pillPedalHint', t(mismatch === 'press' ? 'pressPedal' : 'releasePedal'));

  // persistent live octave indicator across all modes
  const cueEl = $('pillOctaveCue');
  const fmtOct = (semi) => {
    const o = Math.round(semi / 12);
    return o === 0 ? '0' : `${o > 0 ? '+' : ''}${o}`;
  };
  if (player.song) {
    const s = player.song;
    const [pl, ph] = physRange();
    cueEl.classList.add('on');
    if (s.fitMode === 'dynamic' && s.octaveRegions?.length) {
      const curShift = activeOctaveShiftAt(s, player.t);
      renderer.setPhysicalWindow(pl + curShift, ph + curShift);
      const nextReg = nextOctaveRegion(s, player.t);
      const dtNext = nextReg ? nextReg.time - player.t : Infinity;
      const lo = noteName(Math.max(0, pl + curShift));
      const hi = noteName(Math.min(127, ph + curShift));
      if (nextReg && dtNext > 0 && dtNext <= 3.0) {
        const up = nextReg.shift > nextReg.fromShift;
        const secs = Math.ceil(dtNext);
        cueEl.classList.add('urgent');
        cueEl.classList.remove('shifted');
        setText('pillOctaveCue', `${up ? t('octPressUp') : t('octPressDown')} → ${fmtOct(nextReg.shift)} (${secs} s)`);
      } else {
        cueEl.classList.remove('urgent');
        cueEl.classList.toggle('shifted', curShift !== 0);
        setText('pillOctaveCue', t('octKeystation', { oct: fmtOct(curShift), lo, hi }));
      }
    } else if (s.fitMode === 'fit') {
      const hs = activeHandShiftsAt(s, player.t);
      const lo = noteName(pl);
      const hi = noteName(ph);
      const shifted = hs.L !== 0 || hs.R !== 0;
      cueEl.classList.remove('urgent');
      cueEl.classList.toggle('shifted', shifted);
      if (!shifted) setText('pillOctaveCue', t('octOriginal', { lo, hi }));
      else if (hs.L === hs.R) setText('pillOctaveCue', t('octSame', { oct: fmtOct(hs.R), lo, hi }));
      else setText('pillOctaveCue', t('octHands', { l: fmtOct(hs.L), r: fmtOct(hs.R), lo, hi }));
    } else if (s.fitMode === 'octave') {
      const sh = s.transpose || 0;
      const lo = noteName(pl);
      const hi = noteName(ph);
      cueEl.classList.remove('urgent');
      cueEl.classList.toggle('shifted', sh !== 0);
      setText('pillOctaveCue', sh ? t('octFixed', { oct: fmtOct(sh), lo, hi }) : t('octOriginal', { lo, hi }));
    } else {
      cueEl.classList.remove('urgent', 'shifted');
      setText('pillOctaveCue', t('octKeyboard', { lo: noteName(pl), hi: noteName(ph) }));
    }
  } else {
    cueEl.classList.remove('on', 'urgent', 'shifted');
  }

  if (player.song) {
    const p = player.progress * 100 + '%';
    $('seekFill').style.width = p;
    $('seekThumb').style.left = p;
    setText('timeCur', fmt(player.t));
    setText('score', String(Math.round(player.stats.score)));
    setText('acc', Math.round(player.accuracy * 100) + '%');
    if (setText('combo', String(player.stats.combo)) && player.stats.combo > 0) {
      const box = $('comboBox');
      box.classList.remove('pop');
      void box.offsetWidth;
      box.classList.add('pop');
    }
  }
  requestAnimationFrame(frame);
}

// ── init & PWA ──────────────────────────────────────────────
applyLanguage(S.lang);
freeMode();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

window.app = { engine, renderer, player, mio, S, loadSong, DEMOS, applyLanguage };
