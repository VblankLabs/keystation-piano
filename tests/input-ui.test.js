import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mapVelocity, DEFAULT_VELOCITY, VELOCITY_PRESETS } from '../src/input/velocity.js';
import { Pedal } from '../src/input/pedal.js';
import { KeyLayout } from '../src/render/layout.js';
import { loadSettings, saveSettings, DEFAULTS } from '../src/ui/settings.js';
import { recordSongResult, loadProgressMap } from '../src/ui/progress.js';

// Mock localStorage for Node
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

beforeEach(() => store.clear());

describe('Velocity curve', () => {
  it('preserves linearity on normal preset and honors fixed mode', () => {
    assert.equal(mapVelocity(1, DEFAULT_VELOCITY), 1);
    assert.equal(mapVelocity(64, DEFAULT_VELOCITY), 64);
    assert.equal(mapVelocity(127, DEFAULT_VELOCITY), 127);
    assert.equal(mapVelocity(20, { ...DEFAULT_VELOCITY, fixed: true, fixedValue: 95 }), 95);
  });

  it('boosts soft playing with muy-suave preset and respects outMin/outMax', () => {
    const soft = VELOCITY_PRESETS['muy-suave'];
    assert(mapVelocity(50, soft) > 90);
    assert.equal(mapVelocity(1, soft), soft.outMin);
    assert.equal(mapVelocity(127, soft), soft.outMax);
  });
});

describe('Pedal', () => {
  it('handles normal and inverted polarity and detects suspect inverted pedal', () => {
    let down = false;
    let suspected = false;
    const p = new Pedal({
      cc: 64,
      invert: false,
      onChange: (d) => (down = d),
      onSuspectInverted: () => (suspected = true),
    });
    // Non-pedal CC is ignored
    assert.equal(p.handleCC(1, 100, 0), false);
    // First CC64 = 0 triggers suspect-inverted heuristic
    assert.equal(p.handleCC(64, 0, 0), true);
    assert.equal(suspected, true);
    assert.equal(down, false);

    p.setInvert(true);
    p.handleCC(64, 0, 0);
    assert.equal(down, true);
    p.handleCC(64, 127, 0);
    assert.equal(down, false);
  });
});

describe('KeyLayout', () => {
  it('maps white and black keys and hit-tests black keys over white keys', () => {
    const layout = new KeyLayout(36, 84, 700, 46);
    assert.equal(layout.low, 36);
    assert.equal(layout.high, 84);
    const c4 = layout.key(60);
    const cs4 = layout.key(61);
    assert.equal(c4.black, false);
    assert.equal(cs4.black, true);
    // Clicking near top of C#4 hits C#4 (61); clicking near bottom hits white key underneath
    assert.equal(layout.hit(cs4.x + cs4.w / 2, 110, 100, 100), 61);
    assert.notEqual(layout.hit(cs4.x + cs4.w / 2, 190, 100, 100), 61);
  });
});

describe('Settings & Progress persistence', () => {
  it('handles corrupted localStorage gracefully and migrates legacy velocityCurve', () => {
    localStorage.setItem('keystation-piano/settings', 'null');
    assert.equal(loadSettings().instrument, DEFAULTS.instrument);

    localStorage.setItem('keystation-piano/settings', JSON.stringify({ velocityCurve: 0.6 }));
    const migrated = loadSettings();
    assert.equal(migrated.vel.preset, 'suave');
    assert.equal(migrated.velocityCurve, undefined);

    saveSettings({ ...DEFAULTS, leadIn: 4 });
    assert.equal(loadSettings().leadIn, 4);
  });

  it('records best song progress and detects new records', () => {
    const song = { id: 'demo:scale', title: 'Escala', author: 'Ejercicio' };
    assert.equal(recordSongResult(song, { mode: 'listen', stars: 5, accuracy: 1, score: 0 }), false);
    assert.equal(recordSongResult(song, { mode: 'play', stars: 3, accuracy: 0.78, score: 500 }), true);
    assert.equal(recordSongResult(song, { mode: 'play', stars: 2, accuracy: 0.6, score: 300 }), false);
    assert.equal(recordSongResult(song, { mode: 'play', stars: 5, accuracy: 0.96, score: 900 }), true);

    const saved = loadProgressMap()['demo:scale'];
    assert.equal(saved.stars, 5);
    assert.equal(saved.accuracy, 96);
    assert.equal(saved.plays, 3);
  });
});
