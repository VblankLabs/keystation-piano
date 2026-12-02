// Web MIDI: entrada desde la Keystation (o cualquier controlador) y
// salida hacia Kontakt / un DAW a través de un puerto virtual (loopMIDI).

export class MidiIO {
  constructor({ onNoteOn, onNoteOff, onControl, onPitchBend, onDevicesChanged }) {
    this.access = null;
    this.input = null;
    this.output = null;
    this.preferredInput = '';
    this.preferredOutput = '';
    this.handlers = { onNoteOn, onNoteOff, onControl, onPitchBend, onDevicesChanged };
    this.supported = 'requestMIDIAccess' in navigator;
    this.lastActivity = 0;
  }

  async init(preferredInput = '', preferredOutput = '') {
    this.preferredInput = preferredInput;
    this.preferredOutput = preferredOutput;
    if (!this.supported) return false;
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
    } catch (e) {
      console.warn('MIDI no disponible', e);
      return false;
    }
    this.access.onstatechange = () => {
      if (this.input && this.input.state !== 'connected') {
        this.input.onmidimessage = null;
        this.input = null;
      }
      if (this.output && this.output.state !== 'connected') {
        this.output = null;
      }
      // si se conecta la Keystation (o el puerto de salida) en caliente, se engancha sola
      if (!this.input) this.autoSelect(this.preferredInput);
      if (!this.output && this.preferredOutput) this.selectOutput(this.preferredOutput);
      this.handlers.onDevicesChanged?.();
    };
    this.autoSelect(this.preferredInput);
    if (this.preferredOutput) this.selectOutput(this.preferredOutput);
    return true;
  }

  get inputs() {
    return this.access ? [...this.access.inputs.values()].filter((i) => i.state === 'connected') : [];
  }
  get outputs() {
    return this.access ? [...this.access.outputs.values()].filter((o) => o.state === 'connected') : [];
  }

  autoSelect(preferred = '') {
    const ins = this.inputs;
    const q = preferred.toLowerCase();
    const pick =
      (q && ins.find((i) => i.id === preferred || i.name.toLowerCase().includes(q))) ||
      ins[0] ||
      null;
    if (pick) this.selectInput(pick.id);
    else {
      if (this.input) this.input.onmidimessage = null;
      this.input = null;
      this.handlers.onDevicesChanged?.();
    }
  }

  selectInput(idOrName) {
    if (this.input) this.input.onmidimessage = null;
    this.input = this.inputs.find((i) => i.id === idOrName || i.name === idOrName) ?? null;
    if (this.input) this.input.onmidimessage = (e) => this.#onMessage(e.data);
    this.handlers.onDevicesChanged?.();
  }

  selectOutput(idOrName) {
    this.allNotesOff();
    this.preferredOutput = idOrName || '';
    this.output = this.outputs.find((o) => o.id === idOrName || o.name === idOrName) ?? null;
  }

  #send(bytes) {
    if (!this.output || this.output.state !== 'connected') return;
    try {
      this.output.send(bytes);
    } catch {
      /* puerto desconectado justo al enviar */
    }
  }

  #onMessage(data) {
    const [status, d1 = 0, d2 = 0] = data;
    const type = status & 0xf0;
    if (type === 0xf0) return; // ignorar clock / active sensing
    this.lastActivity = performance.now();
    if (type === 0x90 && d2 > 0) this.handlers.onNoteOn?.(d1, d2);
    else if (type === 0x80 || (type === 0x90 && d2 === 0)) this.handlers.onNoteOff?.(d1);
    else if (type === 0xb0) {
      // todos los Control Change (incluido el pedal, sea cual sea su número) → main.js
      this.handlers.onControl?.(d1, d2, status & 0x0f);
    } else if (type === 0xe0) {
      this.handlers.onPitchBend?.(d1, d2, status & 0x0f);
    }
  }

  // ── salida ──
  noteOn(midi, vel, ch = 0) {
    this.#send([0x90 | (ch & 0x0f), midi & 0x7f, Math.max(1, Math.min(127, Math.round(vel)))]);
  }
  noteOff(midi, ch = 0) {
    this.#send([0x80 | (ch & 0x0f), midi & 0x7f, 0]);
  }
  cc(num, val, ch = 0) {
    this.#send([0xb0 | (ch & 0x0f), num & 0x7f, Math.max(0, Math.min(127, Math.round(val)))]);
  }
  pitchBend(lsb, msb, ch = 0) {
    this.#send([0xe0 | (ch & 0x0f), lsb & 0x7f, msb & 0x7f]);
  }
  allNotesOff() {
    if (!this.output) return;
    for (let ch = 0; ch < 16; ch++) {
      this.#send([0xb0 | ch, 64, 0]);
      this.#send([0xb0 | ch, 123, 0]);
    }
  }
}
