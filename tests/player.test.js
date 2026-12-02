import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/game/player.js';
import { finalizeSong } from '../src/song/song.js';

function makeSong(notes, extra = {}) {
  return finalizeSong({
    id: 'test:song',
    title: 'Test',
    author: 'Unit',
    bpm: 120,
    timeSig: [4, 4],
    notes,
    ...extra,
  });
}

describe('Player', () => {
  it('ignores user notes while paused and does not mutate score', () => {
    const song = makeSong([{ midi: 60, time: 0, duration: 0.5, velocity: 80, hand: 'R' }]);
    const p = new Player();
    p.load(song);
    p.mode = 'wait';
    p.seek(0);
    assert.equal(p.userNoteOn(60), null);
    assert.equal(p.stats.score, 0);
    assert.equal(song.notes[0].state, 'pending');
  });

  it('waits on learner chord and blocks consuming future notes prematurely', () => {
    const song = makeSong([
      { midi: 60, time: 0, duration: 0.2, velocity: 80, hand: 'R' },
      { midi: 64, time: 0, duration: 0.2, velocity: 80, hand: 'R' },
      { midi: 62, time: 0.2, duration: 0.2, velocity: 80, hand: 'R' },
    ]);
    const p = new Player();
    p.load(song);
    p.mode = 'wait';
    p.seek(0);
    p.play();
    p.update(0.016);
    assert.equal(p.waiting, true);

    // D4 at 0.2s is within waitEarlyWindow (0.35s) but must not match while C4+E4 at 0s are pending
    assert.deepEqual(p.userNoteOn(62), { wrong: true });
    assert.equal(p.userNoteOn(64).note.midi, 64);
    assert.equal(p.userNoteOn(60).note.midi, 60);

    // Once both chord notes are hit, playback advances
    p.update(0.05);
    assert.equal(p.waiting, false);
    assert(p.t > 0);
  });

  it('clicks metronome once upon arriving at a beat in wait mode', () => {
    let beats = 0;
    const song = makeSong([{ midi: 60, time: 0, duration: 0.5, velocity: 80, hand: 'R' }]);
    const p = new Player({ onBeat: () => beats++ });
    p.load(song);
    p.mode = 'wait';
    p.metronome = true;
    p.seek(-0.01);
    p.play();
    p.update(0.02);
    assert.equal(p.waiting, true);
    assert.equal(beats, 1);
    // Remaining frozen on the same beat does not re-click
    p.update(0.05);
    assert.equal(beats, 1);
  });

  it('keeps overlapping auto notes sounding until the last overlapping note finishes', () => {
    const offs = [];
    const song = makeSong([
      { midi: 48, time: 0, duration: 0.5, velocity: 80, hand: 'L' },
      { midi: 48, time: 0.3, duration: 0.6, velocity: 80, hand: 'L' },
    ]);
    const p = new Player({ onAutoOff: (n) => offs.push(n.midi) });
    p.load(song);
    p.mode = 'listen';
    p.seek(0);
    p.play();
    p.update(0.05);
    p.update(0.3);
    p.update(0.2); // t=0.55: first ends at 0.5, second still active until 0.9
    assert.deepEqual(offs, []);
    p.update(0.4); // t=0.95: second ends
    assert.deepEqual(offs, [48]);
  });

  it('reports clean vs dirty passes on A-B loop completion', () => {
    const loops = [];
    const song = makeSong([
      { midi: 60, time: 0.5, duration: 0.2, velocity: 80, hand: 'R' },
      { midi: 62, time: 1.5, duration: 0.2, velocity: 80, hand: 'R' },
    ]);
    const p = new Player({ onLoopComplete: (info) => loops.push(info) });
    p.load(song);
    p.mode = 'play';
    p.loop = { a: 0, b: 1 };
    p.seek(0);
    p.play();

    // Pass 1: hit C4 cleanly at 0.5
    p.update(0.5);
    assert.equal(p.userNoteOn(60).rating, 'perfect');
    p.update(0.55); // crosses loop.b = 1.0
    assert.deepEqual(loops, [{ clean: true }]);

    // Pass 2: play wrong note, then loop
    p.update(0.2);
    assert.deepEqual(p.userNoteOn(72), { wrong: true });
    p.update(0.85);
    assert.deepEqual(loops, [{ clean: true }, { clean: false }]);
  });

  it('respects configurable leadIn duration', () => {
    const song = makeSong([{ midi: 60, time: 0, duration: 1, velocity: 80, hand: 'R' }]);
    const p = new Player();
    p.leadIn = 0;
    p.load(song);
    assert.equal(p.t, 0);
    p.leadIn = 4;
    p.restart();
    assert.equal(p.t, -4);
  });
});
