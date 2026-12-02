// Catálogo de instrumentos internos (todos gratuitos, se descargan una vez
// y quedan en caché del navegador para funcionar sin internet).
//
// Para añadir uno nuevo: agrega una entrada con un `create(ctx, opts)` que
// devuelva un instrumento de smplr (o cualquier objeto con start/stop/ready).

import { SplendidGrandPiano, ElectricPiano, Soundfont, CacheStorage } from 'smplr';
import { t } from '../i18n.js';

const storage = CacheStorage('keystation-piano-samples');

const sf = (instrument) => (ctx, opts) =>
  Soundfont(ctx, { kit: 'MusyngKite', instrument, storage, ...opts });

export const INSTRUMENTS = [
  {
    id: 'grand',
    group: 'Piano',
    name: 'Splendid Grand Piano',
    create: (ctx, opts) => SplendidGrandPiano(ctx, { storage, decayTime: 0.45, ...opts }),
  },
  { id: 'cp80', group: 'Piano', name: 'Yamaha CP-80', create: (ctx, opts) => ElectricPiano(ctx, { instrument: 'CP80', storage, ...opts }) },
  { id: 'rhodes', group: 'Electric Piano', name: 'Wurlitzer EP200', create: (ctx, opts) => ElectricPiano(ctx, { instrument: 'WurlitzerEP200', storage, ...opts }) },
  { id: 'pianet', group: 'Electric Piano', name: 'Pianet T', create: (ctx, opts) => ElectricPiano(ctx, { instrument: 'PianetT', storage, ...opts }) },
  { id: 'fm', group: 'Electric Piano', name: 'TX81Z FM Piano', create: (ctx, opts) => ElectricPiano(ctx, { instrument: 'TX81Z', storage, ...opts }) },
  { id: 'harpsichord', group: 'Keyboards', name: 'Harpsichord', create: sf('harpsichord') },
  { id: 'organ', group: 'Keyboards', name: 'Church Organ', create: sf('church_organ') },
  { id: 'rockorgan', group: 'Keyboards', name: 'Rock Organ', create: sf('rock_organ') },
  { id: 'vibes', group: 'Percussion', name: 'Vibraphone', create: sf('vibraphone') },
  { id: 'marimba', group: 'Percussion', name: 'Marimba', create: sf('marimba') },
  { id: 'celesta', group: 'Percussion', name: 'Celesta', create: sf('celesta') },
  { id: 'strings', group: 'Orchestra', name: 'Strings (Ensemble)', create: sf('string_ensemble_1') },
  { id: 'violin', group: 'Orchestra', name: 'Violin', create: sf('violin') },
  { id: 'cello', group: 'Orchestra', name: 'Cello', create: sf('cello') },
  { id: 'flute', group: 'Orchestra', name: 'Flute', create: sf('flute') },
  { id: 'choir', group: 'Orchestra', name: 'Choir', create: sf('choir_aahs') },
  { id: 'guitar', group: 'Other', name: 'Nylon Guitar', create: sf('acoustic_guitar_nylon') },
  { id: 'pad', group: 'Other', name: 'Warm Pad', create: sf('pad_2_warm') },
  { id: 'synth', group: 'Other', name: 'Synth Lead', create: sf('lead_2_sawtooth') },
];

export const getInstrument = (id) => INSTRUMENTS.find((i) => i.id === id) ?? INSTRUMENTS[0];
export const instrumentLabel = (def) => {
  const tr = t(`instNames.${def.id}`);
  return tr === `instNames.${def.id}` ? def.name : tr;
};
export const instrumentGroupLabel = (group) => t(`instGroups.${group}`) || group;
