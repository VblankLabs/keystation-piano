# Keystation Piano 🎹

[![CI](https://github.com/VblankLabs/keystation-piano/actions/workflows/ci.yml/badge.svg)](https://github.com/VblankLabs/keystation-piano/actions/workflows/ci.yml)
[![Deploy](https://github.com/VblankLabs/keystation-piano/actions/workflows/pages.yml/badge.svg)](https://vblanklabs.github.io/keystation-piano/)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)

**English** | [Español](./README.es.md)

**Live Demo:** 👉 **[vblanklabs.github.io/keystation-piano](https://vblanklabs.github.io/keystation-piano/)** *(works in Chrome / Edge with Web MIDI, no installation needed)*

A lightweight, zero-framework browser app for playing and learning piano — designed for the **M-Audio Keystation 49 MK3**, and compatible with any MIDI keyboard (49/61/76/88 keys), computer keyboard, or mouse/touchscreen.

---

## Features

- **Falling-notes Canvas renderer** at 60/120+ FPS with glowing keys, light beams, particles, beat/measure lines, and Middle-C anchor
- **3 practice modes:** **Listen**, **Learn** (waits for each chord/note before advancing), and **Real time** (scored timing accuracy & combo)
- **Hand separation:** practice Left, Right, or Both hands while the app plays the other hand automatically
- **Smart 49-key adaptation** (works for any keyboard size):
  - **Fit all (by zones):** adapts measures per hand and folds extreme notes into your physical keys with automatic octave-chord deduplication, visual `↑1`/`↓1` note tags, falling zone lines, and an optional *"sound at original pitch"* mode
  - **Dynamic octave (`OCT -/+`):** uses dynamic programming to plan minimal section octave shifts, displaying a moving keyboard frame and 3-second advance cues (`▲ Press OCT + → +1`)
  - **Best fixed octave**, **Auto-play out of range**, or **Original**
- **A–B Loop with progressive speed (`+5%`):** automatically increases tempo by 5% after each error-free loop pass, plus speed slider (25%–150%), metronome, and configurable countdown lead-in
- **Open MIDI & Sheet Music:** drag & drop `.mid`, `.musicxml`, `.xml`, `.mxl` (with multi-track **MIDI Track Selector** for Right / Left / Split / Accompaniment / Mute), plus local **PDF / photo OMR** via [Audiveris](https://github.com/Audiveris/audiveris/releases)
- **Progress & Recent Library:** saves best stars/accuracy per song (`localStorage`) and your last 15 imported files (`IndexedDB`)
- **Built-in Instruments (offline-cached):** **Splendid Grand Piano** (4 velocity layers) + 18 electric pianos, organs, strings, and synths via [smplr](https://github.com/danigb/smplr)
- **Touch / Velocity Curve & Calibration Wizard:** tailor MIDI velocity response to your playing with a live curve graph
- **Sustain Pedal Wizard & Visual Lane:** auto-detects inverted polarity (e.g., M-Audio SP-2) and non-standard CCs, shows falling `Ped` cues, and supports auto-pedal
- **MIDI Out Bridge to Kontakt / DAW:** forwards corrected velocity, pitch bend, mod wheel, and standardized CC64 sustain through a virtual MIDI port (`loopMIDI`)
- **Bilingual UI (EN / ES) & Offline PWA:** instant topbar `EN / ES` toggle synced with `C D E` / `Do Re Mi` note naming, installable offline

---

## Quick Start (Local)

Requires **Node.js 18+** and **Chrome or Edge** (for Web MIDI).

```bash
npm install
npm run start
```

On Windows you can also double-click `iniciar.bat`. The app opens at `http://localhost:5173`. Piano samples are downloaded once and cached in the browser for offline play.

### Tests & Build

```bash
npm test       # unit tests (node:test, zero extra dependencies)
npm run build  # production bundle in dist/
```

---

## Sheet Music & MIDI Files

Drag and drop any supported file onto the window (or open *Songs → choose a file*):

| Format | Details |
|---|---|
| **MIDI** (`.mid`, `.midi`) | Supports multi-track files with the **Tracks** selector and sustain pedal (CC64) |
| **MusicXML** (`.musicxml`, `.xml`, `.mxl`) | Direct support for grand-staff piano parts, ties, tempo/time-sig changes, repeats/endings, and pedal marks |
| **PDF / Photo** *(local mode)* | Automatically converted to MusicXML via [Audiveris](https://github.com/Audiveris/audiveris/releases) through `tools/omr-plugin.js` (set `AUDIVERIS_PATH` if installed in a custom directory) |

---

## Using Kontakt / External VST or DAW

Browsers cannot host VST plugins directly, so Keystation Piano acts as a smart MIDI bridge (`Keystation → Keystation Piano → loopMIDI → Kontakt / DAW`):

1. Install **[loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html)** (Windows) or enable **IAC Driver** (macOS) and create a virtual MIDI port.
2. In Kontakt / your DAW, enable that virtual port as **MIDI Input** (and disable the physical Keystation there so both apps don't fight over the USB port).
3. In Keystation Piano: *Settings → Kontakt / DAW → Send to* → select the virtual port & channel, and uncheck *Also play internal piano* if you only want to hear Kontakt.

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Play / pause |
| `Backspace` / `Home` | Restart |
| `Enter` | Open song library |
| `Esc` | Close modals / settings |
| `Z S X D C V G B H N J M …` | Lower octave notes |
| `Q 2 W 3 E R 5 T 6 Y 7 U I …` | Upper octave notes |
| `←` / `→` | Shift computer keyboard octave |
| `Left Shift` | Sustain pedal |
| `↑` / `↓` | Speed ±5% |
| `Ctrl + ← / →` | Seek ±5 seconds |

---

## Project Structure

```text
src/
├── config.js            # Colors, keyboard ranges, PC keymap, hit windows
├── i18n.js              # EN / ES translations & auto-detection
├── main.js              # Core wiring: inputs → audio/MIDI → player → render
├── styles.css           # Styling and CSS theme variables
├── audio/
│   ├── engine.js        # Web Audio engine, sustain, reverb, compressor, metronome
│   └── instruments.js   # smplr instrument catalog with offline CacheStorage
├── input/
│   ├── midi.js          # Web MIDI input & output bridge
│   ├── pedal.js         # Sustain polarity detection, CC learning, wizard
│   ├── velocity.js      # Velocity curve math & live graph canvas
│   └── keyboard.js      # Computer keyboard input
├── song/
│   ├── song.js          # Internal song model & @tonejs/midi loader
│   ├── musicxml.js      # MusicXML / .mxl parser
│   ├── fit.js           # Smart zone fitting & dynamic octave planner
│   └── demos.js         # Built-in public-domain songs
├── game/player.js       # Playback transport, Wait/Play/Listen modes, scoring
├── render/
│   ├── renderer.js      # Canvas falling notes, keyboard, cues, pedal lane
│   ├── particles.js     # Additive particle sparks
│   └── layout.js        # Piano key geometry & hit-testing
└── ui/
    ├── dom.js           # DOM & toast helpers
    ├── settings.js      # Settings defaults & persistence
    ├── progress.js      # Per-song records (localStorage) & recent songs (IndexedDB)
    ├── library.js       # Song browser, drag-and-drop, OMR, MIDI track modal
    ├── velocity-ui.js   # Touch settings & calibration wizard
    └── pedal-ui.js      # Sustain settings, live monitor & setup wizard
tools/omr-plugin.js      # Local Vite middleware for Audiveris PDF/image OMR
tests/                   # Automated unit test suite (node:test)
```

---

## Credits & License

- Audio samples & instruments: [smplr](https://github.com/danigb/smplr) (Splendid Grand Piano, Greg Sullivan's Electric Pianos, MusyngKite soundfonts)
- MIDI parsing: [@tonejs/midi](https://github.com/Tonejs/Midi)
- MXL decompression: [fflate](https://github.com/101arrowz/fflate)
- Built-in songs: public domain works
- Licensed under the [MIT License](./LICENSE)
