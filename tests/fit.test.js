import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { finalizeSong } from '../src/song/song.js';
import { foldMidi, applySongFit, activeOctaveShiftAt, activeHandShiftsAt, nextOctaveRegion } from '../src/song/fit.js';

function makeWideSong() {
  return finalizeSong({
    id: 'test:wide',
    title: 'Wide Anime Arrangement',
    author: 'Test',
    bpm: 120,
    timeSig: [4, 4],
    pedalEvents: [
      { time: 0, down: true },
      { time: 4, down: false },
    ],
    notes: [
      // Bar 1 (t=0..2): low left hand (C1+C2 octave bass!) + normal right hand
      { midi: 24, time: 0.0, duration: 1.0, velocity: 80, hand: 'L' },
      { midi: 36, time: 0.0, duration: 1.0, velocity: 80, hand: 'L' },
      { midi: 60, time: 0.0, duration: 1.0, velocity: 90, hand: 'R' },
      { midi: 28, time: 1.0, duration: 1.0, velocity: 80, hand: 'L' },
      { midi: 64, time: 1.0, duration: 1.0, velocity: 90, hand: 'R' },
      // Bar 2 (t=2..4): high climax in right hand (C6..G6)
      { midi: 48, time: 2.0, duration: 1.0, velocity: 80, hand: 'L' },
      { midi: 84, time: 2.0, duration: 0.5, velocity: 95, hand: 'R' },
      { midi: 88, time: 2.5, duration: 0.5, velocity: 95, hand: 'R' },
      { midi: 91, time: 3.0, duration: 1.0, velocity: 95, hand: 'R' },
    ],
  });
}

describe('Keyboard range fitting (49 keys: 36..84)', () => {
  it('foldMidi moves out-of-range notes cleanly into [36, 84] by octaves', () => {
    assert.equal(foldMidi(24, 36, 84), 36); // C1 -> C2
    assert.equal(foldMidi(21, 36, 84), 45); // A0 -> A2
    assert.equal(foldMidi(96, 36, 84), 84); // C7 -> C6
    assert.equal(foldMidi(91, 36, 84), 79); // G6 -> G5
    assert.equal(foldMidi(60, 36, 84), 60); // already in range
  });

  it('fit mode fits 100% of playable notes inside [36, 84], deduplicates folded octaves, and preserves pedal & soundMidi', () => {
    const s = makeWideSong();
    const sum = applySongFit(s, 'fit', 36, 84);
    assert.equal(sum.mode, 'fit');
    assert(sum.folded > 0);
    // Every learner note must fit inside 49 keys
    for (const n of s.notes) {
      if (n.hand !== 'X') {
        assert(n.midi >= 36 && n.midi <= 84, `note ${n.midi} outside [36,84]`);
      }
    }
    // Folded C1+C2 octave bass at t=0 must deduplicate to a single C2 (36)
    const bassAtZero = s.notes.filter((n) => n.hand === 'L' && n.time === 0 && n.midi === 36);
    assert.equal(bassAtZero.length, 1);
    // Per-hand active octave shifts reflect bar 1 (L shifted +12) and bar 2 (R shifted -12)
    assert.equal(activeHandShiftsAt(s, 0.5).L, 12);
    assert.equal(activeHandShiftsAt(s, 2.5).R, -12);
    assert(s.notes.some((n) => n.octShift !== 0));
    // Pedal segments must still exist after refinalizing
    assert.equal(s.pedal.length, 1);
    // Switching back to original restores all original notes losslessly
    applySongFit(s, 'original', 36, 84);
    assert.equal(s.notes.length, 9);
    assert.equal(s.minMidi, 24);
    assert.equal(s.maxMidi, 91);
  });

  it('dynamic mode detects section octave shifts and provides upcoming cues', () => {
    // Section 1 (bars 1-3, t=0..6): low section (30..65 -> needs -12 shift)
    // Section 2 (bars 4-6, t=6..12): high section (60..95 -> needs +12 shift)
    const notes = [];
    for (let t = 0; t < 6; t += 0.5) {
      notes.push({ midi: 28, time: t, duration: 0.4, velocity: 80, hand: 'L' });
      notes.push({ midi: 60, time: t, duration: 0.4, velocity: 85, hand: 'R' });
    }
    for (let t = 6; t < 12; t += 0.5) {
      notes.push({ midi: 60, time: t, duration: 0.4, velocity: 80, hand: 'L' });
      notes.push({ midi: 92, time: t, duration: 0.4, velocity: 85, hand: 'R' });
    }
    const s = finalizeSong({ id: 'test:dyn', title: 'Dyn', author: 'Test', bpm: 120, timeSig: [4, 4], notes });
    const sum = applySongFit(s, 'dynamic', 36, 84);
    assert.equal(sum.mode, 'dynamic');
    assert(s.octaveRegions.length >= 2, 'should detect at least 2 octave regions');
    assert.equal(activeOctaveShiftAt(s, 0.5), -12);
    assert.equal(activeOctaveShiftAt(s, 8.0), 12);
    const next = nextOctaveRegion(s, 4.0);
    assert(next && next.shift === 12 && next.fromShift === -12);
  });

  it('auto-out mode marks out-of-range notes as accompaniment X without transposing', () => {
    const s = makeWideSong();
    const sum = applySongFit(s, 'auto-out', 36, 84);
    assert.equal(sum.autoOut, 4); // midi 24, 28, 88, 91
    assert.equal(s.minMidi, 24);
    assert.equal(s.maxMidi, 91);
    for (const n of s.notes) {
      if (n.midi < 36 || n.midi > 84) assert.equal(n.hand, 'X');
    }
  });
});
