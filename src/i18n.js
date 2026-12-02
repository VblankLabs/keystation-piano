// Internacionalización ligera (EN / ES) con detección automática del navegador.

const DICT = {
  es: {
    // Barra superior
    freeMode: 'Modo libre',
    libTitle: 'Canciones (Enter)',
    libAria: 'Abrir biblioteca de canciones',
    restartTitle: 'Reiniciar (Retroceso)',
    restartAria: 'Reiniciar canción',
    playTitle: 'Reproducir / Pausa (Espacio)',
    playAria: 'Reproducir o pausar',
    seekAria: 'Progreso de la canción',
    midiChipTitle: 'Estado del teclado MIDI',
    noMidi: 'Sin teclado MIDI',
    midiUnsupported: 'MIDI no soportado',
    fullscreenTitle: 'Pantalla completa',
    settingsTitle: 'Ajustes',
    settingsAria: 'Abrir ajustes',
    langTitle: 'Cambiar idioma (ES / EN)',

    // Barra de práctica
    modeTitle: 'Modo de práctica',
    modeListen: 'Escuchar',
    modeWait: 'Aprender',
    modePlay: 'Tiempo real',
    handsTitle: 'Manos',
    handLeft: 'Izquierda',
    handBoth: 'Ambas',
    handRight: 'Derecha',
    speedTitle: 'Velocidad (↑ / ↓)',
    speedLabel: 'Velocidad',
    metronome: 'Metrónomo',
    loopTitle: 'Repetir un fragmento',
    loopAutoTitle: 'Subir +5% de velocidad tras cada vuelta sin fallos',
    loopClearTitle: 'Quitar bucle',
    fitTitle: 'Cómo adaptar canciones que no caben en tu teclado',
    tracksBtn: 'Pistas',
    tracksTitle: 'Elegir qué mano toca cada pista del MIDI',

    // HUD y pastillas
    points: 'puntos',
    combo: 'combo',
    accuracy: 'precisión',
    internalSound: 'Sonido interno',
    internalPlus: '+ interno',
    sustain: 'Sustain',
    pcOctave: 'Teclado PC: octava {oct}',
    waitingNote: 'Esperando tu nota…',
    pressPedal: '▼ Pisa el pedal',
    releasePedal: '▲ Suelta el pedal',
    loadingPiano: 'Cargando piano…',
    loadingInst: 'Cargando {name}…',
    loadingScore: 'Leyendo la partitura «{name}»… (puede tardar 1–3 min)',

    // Splash
    splashDesc: 'Aprende y toca con tu <b>M-Audio Keystation 49 MK3</b>, cualquier teclado MIDI o el teclado del ordenador.',
    startBtn: 'Empezar',
    splashHint: 'o pulsa cualquier tecla del ordenador',

    // Biblioteca
    songsHeading: 'Canciones',
    closeAria: 'Cerrar',
    dropTitle: 'Arrastra aquí una canción o una partitura',
    dropOr: 'o',
    chooseFile: 'elige un archivo',
    fmtPhoto: 'Foto / escaneo',
    saveXmlBtn: 'Guardar MusicXML',
    saveXmlTitle: 'Descarga la última partitura reconocida para corregirla en MuseScore',
    freeDesc: 'Toca lo que quieras con efectos visuales',
    recentFiles: 'Tus archivos recientes',
    includedSongs: 'Canciones incluidas',
    removeRecent: 'Quitar de recientes',
    bestProgTitle: 'Mejor precisión: {acc}% · {plays} partida(s)',

    // Ajustes
    settingsHeading: 'Ajustes',
    secGeneral: 'Idioma',
    langField: 'Idioma de la interfaz',
    secMidi: 'Teclado MIDI',
    inputLabel: 'Entrada',
    kbSizeLabel: 'Tamaño del teclado',
    fitOrigPitch: 'Al encajar octavas, sonar en la octava original',
    midiNone: '— ninguno —',
    midiNotFound: 'No se detecta ningún teclado MIDI',
    midiOutNone: 'Nada (solo sonido interno)',
    midiNoteUnsupported: 'Tu navegador no soporta Web MIDI. Usa <b>Chrome</b> o <b>Edge</b>.',
    midiNoteConnected: 'Conectado: <b>{name}</b>. Los botones de octava de la Keystation funcionan: el teclado en pantalla se amplía solo.',
    midiNoteDisconnected: 'Conecta tu teclado MIDI por USB; se detecta automáticamente. En Windows solo una app puede usar el dispositivo a la vez.',
    channelLabel: 'Canal {n}',

    // Velocidad
    secVelocity: 'Fuerza de las teclas',
    velNote: 'Si te cuesta sonar fuerte, ajústalo aquí: afecta al piano interno y a lo que se envía a Kontakt/DAW.',
    velCalibrateBtn: 'Calibrar con mi forma de tocar',
    velPresetLabel: 'Ajuste rápido',
    velLastHint: 'Toca una tecla para verla en la gráfica',
    velLastNote: 'Última nota: pulsaste <b>{raw}</b> → suena <b>{out}</b>',
    velSensLabel: 'Sensibilidad',
    velHard: 'dura',
    velVerySens: 'muy sensible',
    velInMaxLabel: 'Tu golpe más fuerte',
    velInMaxHint: 'Con esta fuerza ya suena al máximo',
    velOutMinLabel: 'Volumen mínimo',
    velOutMinHint: 'Ninguna nota sonará más bajo que esto',
    velOutMaxLabel: 'Tope',
    velFixedCheck: 'Velocidad fija (todas las notas igual)',
    velFixedLabel: 'Velocidad fija',
    pcVelLabel: 'Teclado del ordenador y ratón',
    velGraphX: 'fuerza con la que pulsas →',
    velGraphY: 'cómo suena →',
    velPresetCustom: 'Personalizada',
    velPresetCalibrated: 'Calibrada con mi forma de tocar',
    velPresets: {
      'muy-suave': 'Muy suave (poca fuerza)',
      suave: 'Suave',
      normal: 'Normal (sin cambios)',
      dura: 'Dura (más control en suave)',
      fija: 'Fija (todas iguales)',
    },

    // Pedal
    secPedal: 'Pedal de sustain',
    pedalDown: 'Pisado',
    pedalUp: 'Suelto',
    pedalInfo: 'Controlador: CC{cc}{std} · Polaridad: {pol}',
    pedalStd: ' (estándar)',
    pedalPolInv: 'invertida',
    pedalPolNorm: 'normal',
    pedalRawHint: 'Pisa el pedal para ver la señal',
    pedalRawMsg: 'Último mensaje: CC{cc} = {val} (canal {ch}){tag}',
    pedalRawTag: ' ← pedal',
    pedalWizardBtn: 'Configurar pedal (asistente)',
    pedalInvertCheck: 'Invertir pedal (si funciona al revés)',
    pedalSongMode: 'Pedal en las canciones',
    pedalUserOpt: 'Lo piso yo (con indicaciones)',
    pedalAutoOpt: 'Que lo ponga la app',
    pedalTipHtml: 'Sin pedal: mantén <kbd>Shift</kbd> izquierdo o haz clic en el pedal dibujado abajo a la izquierda. <button class="link-btn" data-pedal-help>¿Problemas con el pedal?</button>',

    // Sonido / Kontakt / Vista / Atajos
    secSound: 'Sonido',
    instrumentLabel: 'Instrumento',
    volumeLabel: 'Volumen',
    reverbLabel: 'Reverb',
    secMidiOut: 'Kontakt / DAW (salida MIDI)',
    sendToLabel: 'Enviar a',
    midiChLabel: 'Canal',
    chkInternal: 'Sonar también el piano interno',
    midiOutNote: 'Instala <b>loopMIDI</b> (gratis), crea un puerto y elígelo aquí. En Kontakt (standalone) ve a <i>Options → MIDI</i> y activa ese puerto como entrada.',
    secView: 'Vista',
    zoomLabel: 'Zoom (segundos visibles)',
    leadInLabel: 'Cuenta atrás al empezar',
    leadIn0: 'Sin cuenta atrás',
    leadIn15: 'Corta (1,5 s)',
    leadIn25: 'Normal (2,5 s)',
    leadIn4: 'Larga (4 s)',
    chkNames: 'Nombre de nota en las barras',
    chkKeyLabels: 'Mostrar teclas del ordenador',
    chkParticles: 'Partículas',
    chkBeams: 'Haces de luz',
    secShortcuts: 'Atajos',
    shortcutsHtml: `
      <div><kbd>Espacio</kbd> reproducir/pausa</div>
      <div><kbd>Retroceso</kbd> reiniciar · <kbd>Enter</kbd> canciones · <kbd>Esc</kbd> cerrar</div>
      <div><kbd>Z</kbd>…<kbd>M</kbd> y <kbd>Q</kbd>…<kbd>P</kbd> tocar notas</div>
      <div><kbd>←</kbd><kbd>→</kbd> octava · <kbd>Shift</kbd> sustain</div>
      <div><kbd>Ctrl</kbd>+<kbd>←</kbd>/<kbd>→</kbd> retroceder/avanzar 5 s</div>
      <div><kbd>↑</kbd>/<kbd>↓</kbd> velocidad</div>`,

    // Resultados y modales
    newRecord: '★ Nuevo récord',
    resTitles: ['Sigue practicando', 'Vas mejorando', '¡Bien hecho!', '¡Muy bien!', '¡Excelente!'],
    resListenTitle: 'Fin de la canción',
    resListenDesc: 'Cambia a modo «Aprender» o «Tiempo real» cuando quieras tocarla tú.',
    resAcc: 'precisión',
    resCombo: 'mejor combo',
    resScore: 'puntos',
    resDetail: 'Perfectas {perfect} · Bien {good} · OK {ok} · Falladas {miss} · Teclas equivocadas {wrong}',
    otherSong: 'Otra canción',
    retry: 'Repetir',
    next: 'Siguiente',
    done: 'Listo',
    cancel: 'Cancelar',
    apply: 'Aplicar',

    // Selector de pistas MIDI
    tracksHeading: 'Pistas del archivo MIDI',
    tracksDesc: 'Elige qué mano practicas en cada pista. Las pistas en <b>Acompañamiento</b> las toca la app automáticamente.',
    trackMeta: '{count} notas · altura media {avg}',
    roleR: 'Mano derecha',
    roleL: 'Mano izquierda',
    roleSplit: 'Dividir (Do4)',
    roleX: 'Acompañamiento (auto)',
    roleOff: 'Silenciar',
    tracksEmptyErr: 'Deja al menos una pista activa.',
    tracksToast: 'Este MIDI tiene {n} pistas. Puedes elegir qué mano toca cada una en «Pistas».',
    tracksConfigBtn: 'Configurar pistas',

    // Popups de juego / octavas
    ratePerfect: '¡Perfecto!',
    rateGood: 'Bien',
    rateOk: 'OK',
    rateMiss: 'Fallo',
    octOriginal: 'Octava: Original ({lo}–{hi})',
    octSame: 'Octava: {oct} ({lo}–{hi})',
    octHands: 'Octava · Izq {l} · Der {r} ({lo}–{hi})',
    octFixed: 'Octava fija: {oct} ({lo}–{hi})',
    octKeyboard: 'Teclado: {lo}–{hi} (Original)',
    octKeystation: 'Keystation: OCT {oct} ({lo}–{hi})',
    octPressUp: '▲ Pulsa OCT +',
    octPressDown: '▼ Pulsa OCT −',
    octHandL: 'Izq',
    octHandR: 'Der',
    octOrigShort: 'oct original',
    octUnit: 'oct',

    // Modos de adaptación de teclado
    fitModes: {
      fit: 'Encajar todo (por zonas)',
      dynamic: 'Octava dinámica (OCT -/+)',
      octave: 'Mejor octava fija',
      'auto-out': 'Auto-tocar fuera de rango',
      original: 'Original (sin cambios)',
    },
    kbSizes: {
      49: '49 teclas (Keystation 49 MK3)',
      61: '61 teclas',
      76: '76 teclas',
      88: '88 teclas (piano completo)',
    },

    // Toasts
    toastInstFail: 'No se pudo cargar {name}. ¿Hay conexión a internet? (solo se necesita la primera vez)',
    toastLoopClean: '¡Vuelta perfecta! Velocidad subida al {pct}%',
    toastLoopA: 'Punto A marcado. Avanza y pulsa B para cerrar el bucle.',
    toastLoopNeedA: 'Marca primero el punto A.',
    toastLoopOrder: 'El punto B debe estar después de A.',
    toastLoopAutoOn: 'Velocidad progresiva activada: +5% tras cada vuelta sin fallos.',
    toastLoopAutoOff: 'Velocidad progresiva desactivada.',
    toastPedalSuspect: 'Parece que tu pedal funciona al revés (suena sostenido sin pisarlo).',
    toastPedalInvertBtn: 'Invertir pedal',
    toastPedalInvOn: 'Pedal invertido. Ahora pisar = sostener.',
    toastPedalInvOff: 'Polaridad del pedal normal.',
    toastUnsupported: 'Formato no soportado. Usa .mid, .musicxml, .mxl, .pdf o una imagen.',
    toastReadErr: 'No se pudo leer «{name}»: {err}',
    toastNoXml: 'Todavía no has convertido ninguna partitura PDF/imagen.',
    toastOmrDone: 'Partitura reconocida{extra}. Si ves notas raras, corrígelas en MuseScore con «Guardar MusicXML».',
    toastOmrExtra: ' (tenía varios movimientos: se cargó el primero)',
    toastFitFolded: 'Encajada en tus {kb} teclas ({base}{folded} notas adaptadas por zonas).',
    toastFitBase: 'octava {oct} y ',
    toastFitShifted: 'Canción movida {oct} octava(s) para tus {kb} teclas.',
    toastFitDyn: 'Octava dinámica: {n} cambio(s) de octava con aviso para botones OCT -/+.',
    toastFitDynAuto: 'Octava dinámica: {n} notas simultáneas extremas en acompañamiento automático.',
    toastFitOct: 'Canción movida {oct} octava(s).',
    toastFitAutoOut: '{n} notas fuera de tus {kb} teclas las tocará la app automáticamente.',

    // Asistente de calibración de velocidad
    velWizHeading: 'Calibrar la fuerza',
    velWizNoMidi: '<p class="warn-text">⚠️ No hay teclado MIDI conectado: conecta tu teclado para calibrar.</p>',
    velWizSoftTitle: 'Toca {n} notas MUY SUAVE',
    velWizSoftDesc: 'Lo más flojo que puedas, pero que suenen. Usa cualquier tecla.',
    velWizHardTitle: 'Ahora {n} notas lo más FUERTE que puedas',
    velWizHardDesc: 'Fuerte, pero cómodo: como tocarías un fortissimo sin hacerte daño.',
    velWizDoneTitle: 'Listo, ajustado a tus dedos',
    velWizDoneBody: '<p>Tu golpe más suave fue <b>{weakest}</b> y el más fuerte unos <b>{strong}</b> (de 127).</p><p>{detail} Las notas suaves nunca bajarán de un volumen audible.</p><p class="muted">Puedes retocarlo en Ajustes → Fuerza de las teclas.</p>',
    velWizGain: 'Ahora con fuerza <b>{inMax}</b> ya suenas al máximo: notas un <b>{gain}%</b> más fuertes sin esforzarte más.',
    velWizGoodRange: 'Tienes buen rango; solo he suavizado un poco la curva.',
    velWizSeeSettings: 'Ver en ajustes',

    // Asistente del pedal
    pedalWizHeading: 'Configurar el pedal',
    pedalWizNoMidiTitle: 'No hay teclado MIDI conectado',
    pedalWizNoMidiDesc: 'Conecta tu teclado por USB (con el pedal ya enchufado en su entrada <b>SUSTAIN</b>) y vuelve a intentarlo.',
    pedalWizQuietTitle: 'No toques el pedal',
    pedalWizQuietDesc: 'Un momento, estoy escuchando el teclado…',
    pedalWizPressTitle: 'Pisa el pedal y mantenlo',
    pedalWizPressDesc: 'Písalo hasta el fondo y no lo sueltes.',
    pedalWizRelTitle: 'Ahora suéltalo',
    pedalWizRelDesc: '¡Recibido! Levanta el pie del pedal.',
    pedalWizErrRel: 'El pedal no mandó la señal de soltar',
    pedalWizErrNone: 'No llega ninguna señal del pedal',
    pedalWizErrList: `Revisa esto:<ul class="wiz-list">
      <li>El jack del pedal está en la entrada <b>SUSTAIN</b> del teclado (no en el ordenador).</li>
      <li>Está bien metido hasta el fondo.</li>
      <li>Ningún otro programa (DAW, Kontakt) tiene abierto el teclado MIDI.</li>
      <li>Si sigue igual: desenchufa el USB, conecta el pedal y vuelve a enchufar el USB <b>sin pisar el pedal</b>.</li>
    </ul><button class="link-btn" data-pedal-help>Ver la guía completa</button>`,
    pedalWizDoneTitle: 'Pedal configurado',
    pedalWizNoteInv: '<b>Tu pedal estaba al revés</b> (pisado mandaba {p}, suelto {r}). Ya lo he corregido en la app.<br>Para tus DAWs: cambia el <b>interruptor de polaridad</b> del SP-2 o reconecta el USB con el pedal conectado sin pisarlo.',
    pedalWizNoteCC: 'Tu teclado manda el pedal como <b>CC{cc}</b> en lugar del estándar CC64. La app lo convierte a CC64 al enviarlo a Kontakt/DAW.',
    pedalWizNoteOk: 'Todo correcto: tu pedal manda el sustain estándar (CC64) con polaridad normal.',
    pedalWizTry: 'Pruébalo: toca un acorde, pisa el pedal y suelta las teclas.',

    // Modal OMR y Guía pedal
    omrHeading: 'Leer partituras en PDF o foto',
    omrBodyHtml: `<p class="note">Para convertir una partitura impresa o escaneada en notas, la app usa <b>Audiveris</b> en ejecución local (no disponible en la demo web estática):</p>
      <ol class="steps">
        <li>Ejecuta la app en local (<code>npm run start</code> o <code>iniciar.bat</code>).</li>
        <li>Instala <b>Audiveris</b> desde <a class="link" href="https://github.com/Audiveris/audiveris/releases" target="_blank" rel="noopener">github.com/Audiveris/audiveris/releases</a>.</li>
        <li>Reinicia la app y arrastra tu PDF o foto otra vez.</li>
      </ol>
      <p class="note"><b>Sin instalar nada:</b> exporta tu partitura como <b>MusicXML</b> (<code>.musicxml</code> o <code>.mxl</code>) o <b>MIDI</b> (<code>.mid</code>) y ábrela directamente aquí.</p>`,
    pedalGuideHeading: 'Pedal de sustain (M-Audio SP-2 / Keystation)',
    pedalGuideHtml: `<h3>1. Conexión</h3>
      <ul>
        <li>Conecta el pedal a la entrada <b>SUSTAIN</b> del teclado MIDI, no al ordenador.</li>
        <li><b>Conecta el pedal antes de enchufar el USB</b> y no lo pises al encenderlo: muchos teclados detectan la polaridad al arrancar.</li>
      </ul>
      <h3>2. Si funciona al revés</h3>
      <p>Si las notas se sostienen sin pisar y se cortan al pisar: cambia el <b>interruptor de polaridad</b> debajo del pedal (p. ej. SP-2), o activa <i>Invertir pedal</i> / usa el <b>asistente</b>.</p>
      <h3>3. Puente hacia Kontakt / DAW</h3>
      <p>Keystation → esta app (corrige polaridad y CC) → <b>loopMIDI</b> → tu DAW o Kontakt. La app siempre envía <b>CC64 estándar</b>.</p>`,
    openWizardBtn: 'Abrir el asistente',

    // Grupos e instrumentos
    instGroups: {
      Piano: 'Piano',
      'Electric Piano': 'Piano eléctrico',
      Keyboards: 'Teclados',
      Percussion: 'Percusión',
      Orchestra: 'Orquesta',
      Other: 'Otros',
    },
    instNames: {
      harpsichord: 'Clavecín',
      organ: 'Órgano de iglesia',
      rockorgan: 'Órgano rock',
      vibes: 'Vibráfono',
      marimba: 'Marimba',
      celesta: 'Celesta',
      strings: 'Cuerdas (ensemble)',
      violin: 'Violín',
      cello: 'Chelo',
      flute: 'Flauta',
      choir: 'Coro',
      guitar: 'Guitarra nylon',
      pad: 'Pad cálido',
      synth: 'Synth lead',
    },
    demos: {
      scale: { title: 'Escala de Do mayor', author: 'Ejercicio' },
      twinkle: { title: 'Estrellita, ¿dónde estás?', author: 'Tradicional' },
      ode: { title: 'Oda a la Alegría', author: 'L. v. Beethoven' },
      elise: { title: 'Para Elisa (tema)', author: 'L. v. Beethoven' },
      canon: { title: 'Canon (progresión)', author: 'J. Pachelbel' },
    },
  },

  en: {
    // Top bar
    freeMode: 'Free play',
    libTitle: 'Songs (Enter)',
    libAria: 'Open song library',
    restartTitle: 'Restart (Backspace)',
    restartAria: 'Restart song',
    playTitle: 'Play / Pause (Space)',
    playAria: 'Play or pause',
    seekAria: 'Song progress',
    midiChipTitle: 'MIDI keyboard status',
    noMidi: 'No MIDI',
    midiUnsupported: 'MIDI unsupported',
    fullscreenTitle: 'Fullscreen',
    settingsTitle: 'Settings',
    settingsAria: 'Open settings',
    langTitle: 'Switch language (EN / ES)',

    // Practice bar
    modeTitle: 'Practice mode',
    modeListen: 'Listen',
    modeWait: 'Learn',
    modePlay: 'Real time',
    handsTitle: 'Hands',
    handLeft: 'Left',
    handBoth: 'Both',
    handRight: 'Right',
    speedTitle: 'Speed (↑ / ↓)',
    speedLabel: 'Speed',
    metronome: 'Metronome',
    loopTitle: 'Loop a section',
    loopAutoTitle: 'Increase speed +5% after each clean loop pass',
    loopClearTitle: 'Clear loop',
    fitTitle: 'How to adapt songs wider than your keyboard',
    tracksBtn: 'Tracks',
    tracksTitle: 'Assign which hand plays each MIDI track',

    // HUD & pills
    points: 'points',
    combo: 'combo',
    accuracy: 'accuracy',
    internalSound: 'Internal sound',
    internalPlus: '+ internal',
    sustain: 'Sustain',
    pcOctave: 'PC keyboard: octave {oct}',
    waitingNote: 'Waiting for your note…',
    pressPedal: '▼ Press pedal',
    releasePedal: '▲ Release pedal',
    loadingPiano: 'Loading piano…',
    loadingInst: 'Loading {name}…',
    loadingScore: 'Reading score “{name}”… (may take 1–3 min)',

    // Splash
    splashDesc: 'Learn and play with your <b>M-Audio Keystation 49 MK3</b>, any MIDI keyboard, or your computer keyboard.',
    startBtn: 'Start',
    splashHint: 'or press any key on your keyboard',

    // Library
    songsHeading: 'Songs',
    closeAria: 'Close',
    dropTitle: 'Drop a song or sheet music here',
    dropOr: 'or',
    chooseFile: 'choose a file',
    fmtPhoto: 'Photo / scan',
    saveXmlBtn: 'Save MusicXML',
    saveXmlTitle: 'Download the last recognized score to fix in MuseScore',
    freeDesc: 'Play freely with visual effects',
    recentFiles: 'Your recent files',
    includedSongs: 'Built-in songs',
    removeRecent: 'Remove from recent',
    bestProgTitle: 'Best accuracy: {acc}% · {plays} play(s)',

    // Settings
    settingsHeading: 'Settings',
    secGeneral: 'Language',
    langField: 'Interface language',
    secMidi: 'MIDI Keyboard',
    inputLabel: 'Input',
    kbSizeLabel: 'Keyboard size',
    fitOrigPitch: 'When fitting octaves, sound at original pitch',
    midiNone: '— none —',
    midiNotFound: 'No MIDI keyboard detected',
    midiOutNone: 'None (internal sound only)',
    midiNoteUnsupported: 'Your browser does not support Web MIDI. Use <b>Chrome</b> or <b>Edge</b>.',
    midiNoteConnected: 'Connected: <b>{name}</b>. Your keyboard’s octave buttons work automatically.',
    midiNoteDisconnected: 'Connect your MIDI keyboard via USB; it is detected automatically. On Windows only one app can open a MIDI port at a time.',
    channelLabel: 'Channel {n}',

    // Velocity
    secVelocity: 'Key velocity (touch)',
    velNote: 'If it feels hard to play loudly, adjust the curve here. Applies to both the internal piano and MIDI output to Kontakt/DAW.',
    velCalibrateBtn: 'Calibrate to my playing',
    velPresetLabel: 'Quick preset',
    velLastHint: 'Play a key to see it on the graph',
    velLastNote: 'Last note: played <b>{raw}</b> → output <b>{out}</b>',
    velSensLabel: 'Sensitivity',
    velHard: 'heavy',
    velVerySens: 'very sensitive',
    velInMaxLabel: 'Your hardest strike',
    velInMaxHint: 'This force already reaches maximum volume',
    velOutMinLabel: 'Minimum volume',
    velOutMinHint: 'No note will sound quieter than this',
    velOutMaxLabel: 'Maximum ceiling',
    velFixedCheck: 'Fixed velocity (all notes equal)',
    velFixedLabel: 'Fixed velocity',
    pcVelLabel: 'Computer keyboard & mouse',
    velGraphX: 'input velocity →',
    velGraphY: 'output velocity →',
    velPresetCustom: 'Custom',
    velPresetCalibrated: 'Calibrated to my playing',
    velPresets: {
      'muy-suave': 'Very light (soft touch)',
      suave: 'Light',
      normal: 'Normal (linear)',
      dura: 'Heavy (more soft control)',
      fija: 'Fixed (all equal)',
    },

    // Pedal
    secPedal: 'Sustain pedal',
    pedalDown: 'Pressed',
    pedalUp: 'Released',
    pedalInfo: 'Controller: CC{cc}{std} · Polarity: {pol}',
    pedalStd: ' (standard)',
    pedalPolInv: 'inverted',
    pedalPolNorm: 'normal',
    pedalRawHint: 'Press your pedal to inspect the signal',
    pedalRawMsg: 'Last message: CC{cc} = {val} (ch {ch}){tag}',
    pedalRawTag: ' ← pedal',
    pedalWizardBtn: 'Pedal setup wizard',
    pedalInvertCheck: 'Invert pedal (if it works backwards)',
    pedalSongMode: 'Song sustain pedal',
    pedalUserOpt: 'I press it (with visual cues)',
    pedalAutoOpt: 'Auto-pedal by app',
    pedalTipHtml: 'No pedal? Hold left <kbd>Shift</kbd> or click the pedal drawn on the bottom-left. <button class="link-btn" data-pedal-help>Pedal troubleshooting?</button>',

    // Sound / Kontakt / View / Shortcuts
    secSound: 'Sound',
    instrumentLabel: 'Instrument',
    volumeLabel: 'Volume',
    reverbLabel: 'Reverb',
    secMidiOut: 'Kontakt / DAW (MIDI out)',
    sendToLabel: 'Send to',
    midiChLabel: 'Channel',
    chkInternal: 'Also play internal piano',
    midiOutNote: 'Install <b>loopMIDI</b> (free), create a virtual port and pick it here. In Kontakt, enable that port as MIDI input.',
    secView: 'Display',
    zoomLabel: 'Zoom (visible seconds)',
    leadInLabel: 'Countdown lead-in',
    leadIn0: 'No countdown',
    leadIn15: 'Short (1.5 s)',
    leadIn25: 'Normal (2.5 s)',
    leadIn4: 'Long (4 s)',
    chkNames: 'Note names on bars',
    chkKeyLabels: 'Show computer keyboard keys',
    chkParticles: 'Particles',
    chkBeams: 'Light beams',
    secShortcuts: 'Shortcuts',
    shortcutsHtml: `
      <div><kbd>Space</kbd> play / pause</div>
      <div><kbd>Backspace</kbd> restart · <kbd>Enter</kbd> songs · <kbd>Esc</kbd> close</div>
      <div><kbd>Z</kbd>…<kbd>M</kbd> and <kbd>Q</kbd>…<kbd>P</kbd> play notes</div>
      <div><kbd>←</kbd><kbd>→</kbd> octave · <kbd>Shift</kbd> sustain</div>
      <div><kbd>Ctrl</kbd>+<kbd>←</kbd>/<kbd>→</kbd> seek ±5 s</div>
      <div><kbd>↑</kbd>/<kbd>↓</kbd> speed</div>`,

    // Results & modals
    newRecord: '★ New record',
    resTitles: ['Keep practicing', 'Getting better', 'Well done!', 'Great job!', 'Excellent!'],
    resListenTitle: 'End of song',
    resListenDesc: 'Switch to “Learn” or “Real time” mode whenever you want to play it yourself.',
    resAcc: 'accuracy',
    resCombo: 'best combo',
    resScore: 'points',
    resDetail: 'Perfect {perfect} · Good {good} · OK {ok} · Missed {miss} · Wrong keys {wrong}',
    otherSong: 'Another song',
    retry: 'Retry',
    next: 'Next',
    done: 'Done',
    cancel: 'Cancel',
    apply: 'Apply',

    // MIDI track selector
    tracksHeading: 'MIDI file tracks',
    tracksDesc: 'Choose which hand practices each track. Tracks set to <b>Accompaniment</b> are played automatically by the app.',
    trackMeta: '{count} notes · avg pitch {avg}',
    roleR: 'Right hand',
    roleL: 'Left hand',
    roleSplit: 'Split (C4)',
    roleX: 'Accompaniment (auto)',
    roleOff: 'Mute',
    tracksEmptyErr: 'Keep at least one active track.',
    tracksToast: 'This MIDI has {n} tracks. You can assign each hand in “Tracks”.',
    tracksConfigBtn: 'Configure tracks',

    // Gameplay / octave popups
    ratePerfect: 'Perfect!',
    rateGood: 'Good',
    rateOk: 'OK',
    rateMiss: 'Miss',
    octOriginal: 'Octave: Original ({lo}–{hi})',
    octSame: 'Octave: {oct} ({lo}–{hi})',
    octHands: 'Octave · L {l} · R {r} ({lo}–{hi})',
    octFixed: 'Fixed octave: {oct} ({lo}–{hi})',
    octKeyboard: 'Keyboard: {lo}–{hi} (Original)',
    octKeystation: 'Keystation: OCT {oct} ({lo}–{hi})',
    octPressUp: '▲ Press OCT +',
    octPressDown: '▼ Press OCT −',
    octHandL: 'L',
    octHandR: 'R',
    octOrigShort: 'orig oct',
    octUnit: 'oct',

    // Fit modes
    fitModes: {
      fit: 'Fit all (by zones)',
      dynamic: 'Dynamic octave (OCT -/+)',
      octave: 'Best fixed octave',
      'auto-out': 'Auto-play out of range',
      original: 'Original (unchanged)',
    },
    kbSizes: {
      49: '49 keys (Keystation 49 MK3)',
      61: '61 keys',
      76: '76 keys',
      88: '88 keys (full piano)',
    },

    // Toasts
    toastInstFail: 'Could not load {name}. Check your internet connection (only needed the first time).',
    toastLoopClean: 'Clean loop! Speed increased to {pct}%',
    toastLoopA: 'Point A set. Advance and press B to close the loop.',
    toastLoopNeedA: 'Set point A first.',
    toastLoopOrder: 'Point B must be after A.',
    toastLoopAutoOn: 'Progressive speed enabled: +5% after each clean loop.',
    toastLoopAutoOff: 'Progressive speed disabled.',
    toastPedalSuspect: 'Your pedal seems inverted (sustaining without pressing it).',
    toastPedalInvertBtn: 'Invert pedal',
    toastPedalInvOn: 'Pedal inverted. Pressing now sustains.',
    toastPedalInvOff: 'Pedal polarity set to normal.',
    toastUnsupported: 'Unsupported format. Use .mid, .musicxml, .mxl, .pdf, or an image.',
    toastReadErr: 'Could not read “{name}”: {err}',
    toastNoXml: 'You have not converted a PDF/image score yet.',
    toastOmrDone: 'Score recognized{extra}. If any notes look wrong, fix them in MuseScore via “Save MusicXML”.',
    toastOmrExtra: ' (multiple movements found: loaded the first)',
    toastFitFolded: 'Fitted to your {kb} keys ({base}{folded} notes adapted by zones).',
    toastFitBase: 'octave {oct} and ',
    toastFitShifted: 'Song shifted {oct} octave(s) to fit your {kb} keys.',
    toastFitDyn: 'Dynamic octave: {n} octave shift(s) with OCT -/+ cues.',
    toastFitDynAuto: 'Dynamic octave: {n} simultaneous extreme notes set to auto-accompaniment.',
    toastFitOct: 'Song shifted {oct} octave(s).',
    toastFitAutoOut: '{n} notes outside your {kb} keys will be played automatically.',

    // Velocity wizard
    velWizHeading: 'Calibrate touch',
    velWizNoMidi: '<p class="warn-text">⚠️ No MIDI keyboard connected: plug in your keyboard to calibrate.</p>',
    velWizSoftTitle: 'Play {n} VERY SOFT notes',
    velWizSoftDesc: 'As softly as you can while still making sound. Use any key.',
    velWizHardTitle: 'Now {n} notes as LOUD as comfortable',
    velWizHardDesc: 'Strong but comfortable — like a fortissimo without straining.',
    velWizDoneTitle: 'All set, tailored to your touch',
    velWizDoneBody: '<p>Your softest note was <b>{weakest}</b> and strongest around <b>{strong}</b> (out of 127).</p><p>{detail} Soft notes will always remain audible.</p><p class="muted">You can fine-tune this in Settings → Key velocity.</p>',
    velWizGain: 'Now force <b>{inMax}</b> reaches full volume: about <b>{gain}%</b> louder with the same effort.',
    velWizGoodRange: 'You already have great dynamic range; just smoothed the curve slightly.',
    velWizSeeSettings: 'View in settings',

    // Pedal wizard
    pedalWizHeading: 'Pedal setup',
    pedalWizNoMidiTitle: 'No MIDI keyboard connected',
    pedalWizNoMidiDesc: 'Connect your keyboard via USB (with the pedal plugged into its <b>SUSTAIN</b> jack) and retry.',
    pedalWizQuietTitle: 'Hands off the pedal',
    pedalWizQuietDesc: 'Listening to your keyboard for a moment…',
    pedalWizPressTitle: 'Press and hold the pedal',
    pedalWizPressDesc: 'Press it all the way down and hold it.',
    pedalWizRelTitle: 'Now release it',
    pedalWizRelDesc: 'Got it! Lift your foot off the pedal.',
    pedalWizErrRel: 'Pedal did not send a release signal',
    pedalWizErrNone: 'No signal received from the pedal',
    pedalWizErrList: `Check the following:<ul class="wiz-list">
      <li>The pedal cable is plugged into the keyboard’s <b>SUSTAIN</b> jack (not the computer).</li>
      <li>It is pushed all the way in.</li>
      <li>No other app (DAW, Kontakt) is holding the MIDI device open.</li>
      <li>Try unplugging USB, plugging in the pedal, then reconnecting USB <b>without pressing the pedal</b>.</li>
    </ul><button class="link-btn" data-pedal-help>View full guide</button>`,
    pedalWizDoneTitle: 'Pedal configured',
    pedalWizNoteInv: '<b>Your pedal was inverted</b> (pressed sent {p}, released sent {r}). Fixed in the app.<br>For DAWs: flip the <b>polarity switch</b> under your pedal (e.g. SP-2) or reconnect USB without pressing it.',
    pedalWizNoteCC: 'Your keyboard sends the pedal as <b>CC{cc}</b> instead of standard CC64. The app converts it to CC64 for Kontakt/DAW.',
    pedalWizNoteOk: 'Everything looks great: standard CC64 sustain with normal polarity.',
    pedalWizTry: 'Try it out: play a chord, hold the pedal, and lift your fingers.',

    // OMR & Pedal Guide modals
    omrHeading: 'Read PDF or photo sheet music',
    omrBodyHtml: `<p class="note">Converting printed/scanned scores uses <b>Audiveris</b> via the local dev server (not available on static web hosting):</p>
      <ol class="steps">
        <li>Run the app locally (<code>npm run start</code> or <code>iniciar.bat</code>).</li>
        <li>Install <b>Audiveris</b> from <a class="link" href="https://github.com/Audiveris/audiveris/releases" target="_blank" rel="noopener">github.com/Audiveris/audiveris/releases</a>.</li>
        <li>Restart the app and drop your PDF or photo again.</li>
      </ol>
      <p class="note"><b>No install needed:</b> export your score as <b>MusicXML</b> (<code>.musicxml</code> / <code>.mxl</code>) or <b>MIDI</b> (<code>.mid</code>) and drop it directly here.</p>`,
    pedalGuideHeading: 'Sustain pedal guide (M-Audio SP-2 / Keystation)',
    pedalGuideHtml: `<h3>1. Connection</h3>
      <ul>
        <li>Plug the pedal into the MIDI keyboard’s <b>SUSTAIN</b> jack, not into the computer.</li>
        <li><b>Connect the pedal before plugging in USB</b> and don’t step on it while powering on — many keyboards auto-detect polarity at startup.</li>
      </ul>
      <h3>2. If it works backwards</h3>
      <p>If notes ring while unpressed and cut off when pressed: flip the <b>polarity switch</b> on the bottom of your pedal, or enable <i>Invert pedal</i> / run the <b>wizard</b>.</p>
      <h3>3. Bridge to Kontakt / DAW</h3>
      <p>Keystation → this app (fixes polarity & CC) → <b>loopMIDI</b> → your DAW or Kontakt. The app always outputs standard <b>CC64</b>.</p>`,
    openWizardBtn: 'Open wizard',

    // Instrument groups & localized names
    instGroups: {
      Piano: 'Piano',
      'Electric Piano': 'Electric Piano',
      Keyboards: 'Keyboards',
      Percussion: 'Percussion',
      Orchestra: 'Orchestra',
      Other: 'Other',
    },
    instNames: {
      harpsichord: 'Harpsichord',
      organ: 'Church Organ',
      rockorgan: 'Rock Organ',
      vibes: 'Vibraphone',
      marimba: 'Marimba',
      celesta: 'Celesta',
      strings: 'Strings (Ensemble)',
      violin: 'Violin',
      cello: 'Cello',
      flute: 'Flute',
      choir: 'Choir',
      guitar: 'Nylon Guitar',
      pad: 'Warm Pad',
      synth: 'Synth Lead',
    },
    demos: {
      scale: { title: 'C Major Scale', author: 'Exercise' },
      twinkle: { title: 'Twinkle, Twinkle, Little Star', author: 'Traditional' },
      ode: { title: 'Ode to Joy', author: 'L. v. Beethoven' },
      elise: { title: 'Für Elise (theme)', author: 'L. v. Beethoven' },
      canon: { title: 'Canon (progression)', author: 'J. Pachelbel' },
    },
  },
};

export function detectLang() {
  if (typeof navigator !== 'undefined' && /^es\b/i.test(navigator.language || '')) return 'es';
  return 'en';
}

let currentLang = detectLang();

export function getLang() {
  return currentLang;
}

export function isSpanish() {
  return currentLang === 'es';
}

export function setLang(lang) {
  currentLang = lang === 'es' ? 'es' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = currentLang;
  return currentLang;
}

/** Traduce una clave (soporta rutas con punto, p. ej. 'fitModes.fit') e interpola `{var}`. */
export function t(key, vars = null) {
  const parts = key.split('.');
  let val = DICT[currentLang];
  for (const p of parts) val = val?.[p];
  if (val === undefined) {
    val = DICT.en;
    for (const p of parts) val = val?.[p];
  }
  if (typeof val !== 'string') return val ?? key;
  if (!vars) return val;
  return val.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

/** Aplica todas las traducciones declarativas `data-i18n*` al DOM. */
export function applyDomI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}
