# Keystation Piano 🎹

[![CI](https://github.com/VblankLabs/keystation-piano/actions/workflows/ci.yml/badge.svg)](https://github.com/VblankLabs/keystation-piano/actions/workflows/ci.yml)
[![Deploy](https://github.com/VblankLabs/keystation-piano/actions/workflows/pages.yml/badge.svg)](https://vblanklabs.github.io/keystation-piano/)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)

[English](./README.md) | **Español**

**Demo online:** 👉 **[vblanklabs.github.io/keystation-piano](https://vblanklabs.github.io/keystation-piano/)** *(funciona en Chrome / Edge con Web MIDI, sin instalar nada)*

App ligera para tocar y aprender piano en el navegador, diseñada para la **M-Audio Keystation 49 MK3** y compatible con cualquier teclado MIDI (49/61/76/88 teclas), teclado del ordenador o ratón/pantalla táctil.

---

## Características

- **Notas cayendo en Canvas** a 60/120+ FPS con teclas iluminadas, haces de luz, partículas, líneas de compás y `Do4` central resaltado
- **3 modos de práctica:** **Escuchar**, **Aprender** (espera a que toques cada nota/acorde) y **Tiempo real** (puntuación, precisión y combo)
- **Práctica por manos:** practica mano izquierda, derecha o ambas mientras la app toca la otra automáticamente
- **Adaptación inteligente a 49 teclas** (o cualquier tamaño de teclado):
  - **Encajar todo (por zonas):** adapta compases por mano y pliega notas extremas dentro de tus teclas con deduplicación automática de octavas, etiquetas `↑1`/`↓1`, líneas de cambio de zona y opción de *«sonar en la octava original»*
  - **Octava dinámica (`OCT -/+`):** calcula los cambios mínimos de octava por secciones, dibuja el marco de tu teclado y muestra avisos 3 segundos antes (`▲ Pulsa OCT + → +1`)
  - **Mejor octava fija**, **Auto-tocar fuera de rango** u **Original**
- **Bucle A–B con velocidad progresiva (`+5%`):** sube la velocidad un 5 % automáticamente tras cada vuelta sin fallos, más control de velocidad (25 %–150 %), metrónomo y cuenta atrás configurable
- **MIDI y partituras:** arrastra archivos `.mid`, `.musicxml`, `.xml`, `.mxl` (con **Selector de pistas MIDI** para Derecha / Izquierda / Dividir / Acompañamiento / Silenciar) y **PDF/fotos** en ejecución local mediante [Audiveris](https://github.com/Audiveris/audiveris/releases)
- **Progreso y biblioteca reciente:** guarda tus récords por canción (`localStorage`) y tus últimos 15 archivos importados (`IndexedDB`)
- **Instrumentos internos con caché offline:** **Splendid Grand Piano** (4 capas de dinámica) y otros 18 instrumentos vía [smplr](https://github.com/danigb/smplr)
- **Curva de velocidad y calibración:** ajusta la fuerza de las teclas con gráfica en directo y asistente paso a paso
- **Asistente de pedal de sustain y carril visual:** detecta polaridad invertida (p. ej. M-Audio SP-2) y CCs no estándar, muestra marcas *Ped* cayendo y admite pedal automático
- **Puente MIDI hacia Kontakt / DAW:** reenvía notas con velocidad ajustada, pitch bend, rueda de modulación y CC64 estándar por un puerto MIDI virtual (`loopMIDI`)
- **Interfaz bilingüe (ES / EN) y PWA offline:** cambio instantáneo `ES / EN` en la barra superior sincronizado con notación `Do Re Mi` / `C D E`

---

## Arrancar en local

Necesitas **Node.js 18+** y **Chrome o Edge** (para Web MIDI).

```bash
npm install
npm run start
```

En Windows también puedes hacer doble clic en `iniciar.bat`. Se abre en `http://localhost:5173`. La primera vez se descargan las muestras del piano; después quedan guardadas en caché para funcionar sin internet.

### Tests y compilación

```bash
npm test       # tests unitarios (node:test, sin dependencias extra)
npm run build  # versión de producción en dist/
```

---

## Partituras y archivos MIDI

Arrastra cualquier archivo compatible a la ventana (o usa *Canciones → elige un archivo*):

| Formato | Detalles |
|---|---|
| **MIDI** (`.mid`, `.midi`) | Compatible con archivos multipista mediante el botón **Pistas** y pedal de sustain (CC64) |
| **MusicXML** (`.musicxml`, `.xml`, `.mxl`) | Lee pentagramas de piano (derecha/izquierda), ligaduras, cambios de tempo/compás, repeticiones con casillas y marcas de pedal |
| **PDF / Foto** *(en local)* | Conversión automática a MusicXML con [Audiveris](https://github.com/Audiveris/audiveris/releases) usando `tools/omr-plugin.js` (define `AUDIVERIS_PATH` si está en una ruta personalizada) |

---

## Usar Kontakt / VST / DAW

El navegador no puede cargar VST directamente, así que la app actúa como puente MIDI (`Keystation → Keystation Piano → loopMIDI → Kontakt / DAW`):

1. Instala **[loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html)** (Windows) o activa **IAC Driver** (macOS) y crea un puerto MIDI virtual.
2. En Kontakt o tu DAW, activa ese puerto virtual como **entrada MIDI** (y no selecciones directamente la Keystation allí para evitar conflictos de puerto en Windows).
3. En la app: *Ajustes → Kontakt / DAW → Enviar a* → elige el puerto y canal, y desmarca *Sonar también el piano interno* si solo quieres oír Kontakt.

---

## Atajos de teclado

| Tecla | Acción |
|---|---|
| `Espacio` | Reproducir / pausa |
| `Retroceso` / `Inicio` | Reiniciar |
| `Enter` | Biblioteca de canciones |
| `Esc` | Cerrar paneles |
| `Z S X D C V G B H N J M …` | Octava inferior |
| `Q 2 W 3 E R 5 T 6 Y 7 U I …` | Octava superior |
| `←` / `→` | Bajar o subir octava (teclado PC) |
| `Shift izq.` | Pedal de sustain |
| `↑` / `↓` | Velocidad ±5 % |
| `Ctrl + ← / →` | Retroceder o avanzar 5 s |

---

## Créditos y licencia

- Muestras e instrumentos: [smplr](https://github.com/danigb/smplr)
- Lectura de MIDI: [@tonejs/midi](https://github.com/Tonejs/Midi)
- Descompresión `.mxl`: [fflate](https://github.com/101arrowz/fflate)
- Canciones incluidas: obras de dominio público
- Licencia [MIT](./LICENSE)
