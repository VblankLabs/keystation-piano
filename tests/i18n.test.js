import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { t, setLang, getLang } from '../src/i18n.js';
import { noteName } from '../src/config.js';

describe('i18n (EN / ES)', () => {
  it('switches language, interpolates variables, and syncs note naming', () => {
    setLang('en');
    assert.equal(getLang(), 'en');
    assert.equal(t('freeMode'), 'Free play');
    assert.equal(t('fitModes.fit'), 'Fit all (by zones)');
    assert.equal(t('toastLoopClean', { pct: 85 }), 'Clean loop! Speed increased to 85%');
    assert.equal(noteName(60), 'C4');

    setLang('es');
    assert.equal(getLang(), 'es');
    assert.equal(t('freeMode'), 'Modo libre');
    assert.equal(t('fitModes.fit'), 'Encajar todo (por zonas)');
    assert.equal(t('toastLoopClean', { pct: 85 }), '¡Vuelta perfecta! Velocidad subida al 85%');
    assert.equal(noteName(60), 'Do4');
  });
});
