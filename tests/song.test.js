import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ToneMidi from '@tonejs/midi';
import { DEMOS } from '../src/song/demos.js';
import { finalizeSong, transposeSong, bestOctaveFit, pedalSegments, pedalRequiredAt, songFromMidi } from '../src/song/song.js';

const { Midi } = ToneMidi;

describe('Song & Demos', () => {
  it('builds all built-in demo songs cleanly with valid bounds and ids', () => {
    for (const d of DEMOS) {
      const s = d.build();
      assert.equal(s.id, `demo:${d.id}`);
      assert(s.notes.length > 0);
      assert(s.duration > 0);
      assert(s.minMidi >= 21 && s.maxMidi <= 108);
    }
  });

  it('handles empty song finalizeSong without Infinity or stack overflow', () => {
    const s = finalizeSong({ title: 'Empty', author: 'Test', bpm: 120, timeSig: [4, 4], notes: [] });
    assert.equal(s.duration, 0);
    assert.equal(s.minMidi, 60);
    assert.equal(s.maxMidi, 60);
  });

  it('finds best octave fit and transposes symmetrically', () => {
    const s = finalizeSong({
      title: 'High',
      author: 'Test',
      bpm: 120,
      timeSig: [4, 4],
      notes: [
        { midi: 88, time: 0, duration: 0.5, velocity: 80, hand: 'R' },
        { midi: 92, time: 0.5, duration: 0.5, velocity: 80, hand: 'R' },
      ],
    });
    const fit = bestOctaveFit(s, 36, 84);
    assert.equal(fit, -12);
    transposeSong(s, fit);
    assert.equal(s.minMidi, 76);
    assert.equal(s.maxMidi, 80);
    transposeSong(s, -fit);
    assert.equal(s.minMidi, 88);
    assert.equal(s.transpose, 0);
  });

  it('computes pedal segments and required state accurately', () => {
    const segs = pedalSegments(
      [
        { time: 1.0, down: true },
        { time: 2.0, down: false },
        { time: 2.0, down: true },
        { time: 3.0, down: false },
      ],
      4.0,
    );
    assert.equal(segs.length, 2);
    const song = { pedal: segs };
    assert.equal(pedalRequiredAt(song, 0.5), false);
    assert.equal(pedalRequiredAt(song, 1.5), true);
    assert.equal(pedalRequiredAt(song, 2.5), true);
    assert.equal(pedalRequiredAt(song, 3.5), false);
  });

  it('parses multi-track MIDI with custom track roles and clamps velocity >= 1', () => {
    const midi = new Midi();
    const tHigh = midi.addTrack();
    tHigh.name = 'Melody';
    tHigh.addNote({ midi: 72, time: 0, duration: 0.5, velocity: 0.01 });
    const tMid = midi.addTrack();
    tMid.name = 'Strings';
    tMid.addNote({ midi: 60, time: 0, duration: 0.5, velocity: 0.7 });
    const tLow = midi.addTrack();
    tLow.name = 'Bass';
    tLow.addNote({ midi: 48, time: 0, duration: 0.5, velocity: 0.8 });

    const buf = midi.toArray().buffer;
    const def = songFromMidi(buf, 'trio.mid');
    assert.equal(def.tracks.length, 3);
    assert.equal(def.tracks[0].role, 'R');
    assert.equal(def.tracks[1].role, 'X');
    assert.equal(def.tracks[2].role, 'L');
    assert(def.beats.length > 0);
    assert.equal(def.notes.find((n) => n.midi === 72).velocity, 1);

    // Custom role assignment: mute strings, swap hands
    const custom = songFromMidi(buf, 'trio.mid', ['L', 'off', 'R']);
    assert.equal(custom.notes.length, 2);
    assert.equal(custom.notes.find((n) => n.midi === 72).hand, 'L');
    assert.equal(custom.notes.find((n) => n.midi === 48).hand, 'R');
  });
});
