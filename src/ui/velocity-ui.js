// Interfaz de fuerza de las teclas (curva de velocidad, gráfica y calibración).

import { CONFIG } from '../config.js';
import { mapVelocity, drawVelocityGraph, VELOCITY_PRESETS } from '../input/velocity.js';
import { t } from '../i18n.js';
import { saveSettings } from './settings.js';
import { $, fillSelect } from './dom.js';

export function setupVelocityUI({ S, mio, closeAll }) {
  const recentVel = [];
  let velGraphPending = false;
  let velCalibration = null;
  let velCalTimer = null;

  function redrawGraph() {
    if (velGraphPending) return;
    velGraphPending = true;
    requestAnimationFrame(() => {
      velGraphPending = false;
      drawVelocityGraph($('velGraph'), S.vel, recentVel);
    });
  }

  function refreshSelects() {
    fillSelect(
      $('selVelPreset'),
      [
        ...Object.keys(VELOCITY_PRESETS).map((k) => ({ value: k, label: t(`velPresets.${k}`) })),
        { value: 'custom', label: t('velPresetCustom') },
        { value: 'calibrated', label: t('velPresetCalibrated') },
      ],
      S.vel.preset,
    );
    if (!recentVel.length) $('velLast').textContent = t('velLastHint');
    else {
      const last = recentVel.at(-1);
      $('velLast').innerHTML = t('velLastNote', { raw: last.in, out: last.out });
    }
    redrawGraph();
  }

  function renderUI() {
    const V = S.vel;
    $('selVelPreset').value = V.preset;
    $('velCurve').value = Math.round(V.curve * 100);
    $('velCurveVal').textContent = (V.curve > 0 ? '+' : '') + Math.round(V.curve * 100);
    $('velInMax').value = V.inMax;
    $('velInMaxVal').textContent = V.inMax;
    $('velOutMin').value = V.outMin;
    $('velOutMinVal').textContent = V.outMin;
    $('velOutMax').value = V.outMax;
    $('velOutMaxVal').textContent = V.outMax;
    $('chkVelFixed').checked = V.fixed;
    $('velFixed').value = V.fixedValue;
    $('velFixedVal').textContent = V.fixedValue;
    $('velCustom').classList.toggle('disabled', V.fixed);
    $('velFixedRow').classList.toggle('disabled', !V.fixed);
    $('pcVel').value = S.pcVelocity;
    $('pcVelVal').textContent = S.pcVelocity;
    redrawGraph();
  }

  function setVel(changes, preset = 'custom') {
    Object.assign(S.vel, changes, { preset });
    saveSettings(S);
    renderUI();
  }

  $('selVelPreset').onchange = (e) => {
    const p = VELOCITY_PRESETS[e.target.value];
    if (p) {
      const { label, ...vals } = p;
      setVel(vals, e.target.value);
    }
  };
  $('velCurve').oninput = (e) => setVel({ curve: e.target.value / 100 });
  $('velInMax').oninput = (e) => {
    const inMax = +e.target.value;
    setVel({ inMax, inMin: Math.max(1, Math.min(S.vel.inMin, inMax - 5)) });
  };
  $('velOutMin').oninput = (e) => setVel({ outMin: Math.min(+e.target.value, S.vel.outMax - 10) });
  $('velOutMax').oninput = (e) => setVel({ outMax: Math.max(+e.target.value, S.vel.outMin + 10) });
  $('chkVelFixed').onchange = (e) => setVel({ fixed: e.target.checked }, e.target.checked ? 'fija' : 'custom');
  $('velFixed').oninput = (e) => setVel({ fixedValue: +e.target.value }, 'fija');
  $('pcVel').oninput = (e) => {
    S.pcVelocity = +e.target.value;
    CONFIG.computerKeyboard.velocity = S.pcVelocity;
    saveSettings(S);
    renderUI();
  };
  CONFIG.computerKeyboard.velocity = S.pcVelocity;
  new ResizeObserver(redrawGraph).observe($('velGraph'));
  refreshSelects();
  renderUI();

  function applyVelocity(raw) {
    const out = mapVelocity(raw, S.vel);
    recentVel.push({ in: raw, out });
    if (recentVel.length > 12) recentVel.shift();
    $('velLast').innerHTML = t('velLastNote', { raw, out });
    if ($('settings').classList.contains('show')) redrawGraph();
    velCalibration?.(raw);
    return out;
  }

  function cancelCalibration() {
    clearTimeout(velCalTimer);
    velCalTimer = null;
    velCalibration = null;
  }

  function runCalibration() {
    closeAll();
    $('velWizard').classList.add('show');
    const body = $('velWizBody');
    const dots = $('velDots');
    const next = $('velWizNext');
    const N = 6;
    let soft = [];
    let hard = [];
    let phase = 'soft';

    const drawDots = (arr) =>
      (dots.innerHTML = Array.from({ length: N }, (_, i) =>
        arr[i] != null ? `<div class="vel-dot">${arr[i]}</div>` : '<div class="vel-dot empty"></div>',
      ).join(''));

    const show = () => {
      const noMidi = !mio.input ? t('velWizNoMidi') : '';
      if (phase === 'soft') {
        body.innerHTML = `<div class="wiz-icon">🪶</div><h3>${t('velWizSoftTitle', { n: N })}</h3><p>${t('velWizSoftDesc')}</p>${noMidi}`;
        drawDots(soft);
        next.style.display = 'none';
      } else if (phase === 'hard') {
        body.innerHTML = `<div class="wiz-icon">💪</div><h3>${t('velWizHardTitle', { n: N })}</h3><p>${t('velWizHardDesc')}</p>`;
        drawDots(hard);
        next.style.display = 'none';
      }
    };

    const finish = () => {
      phase = 'done';
      velCalibration = null;
      velCalTimer = null;
      const sorted = [...hard].sort((a, b) => b - a);
      const strong = Math.round((sorted[0] + sorted[1] + sorted[2]) / 3);
      const weakest = Math.min(...soft);
      const inMax = Math.max(30, Math.min(127, strong));
      const inMin = Math.max(1, Math.min(weakest - 2, inMax - 20));
      const curve = inMax < 90 ? 0.2 : 0.05;
      setVel({ inMin, inMax, curve, outMin: 18, outMax: 127, fixed: false }, 'calibrated');
      const gain = Math.round((127 / inMax - 1) * 100);
      const detail = inMax < 120 ? t('velWizGain', { inMax, gain }) : t('velWizGoodRange');
      body.innerHTML = `<div class="wiz-icon">✅</div><h3>${t('velWizDoneTitle')}</h3>${t('velWizDoneBody', { weakest, strong, detail })}`;
      dots.innerHTML = '';
      next.style.display = '';
      next.textContent = t('velWizSeeSettings');
      next.onclick = () => {
        closeAll();
        $('settings').classList.add('show');
        redrawGraph();
      };
    };

    velCalibration = (raw) => {
      if (phase === 'soft') {
        soft.push(raw);
        drawDots(soft);
        if (soft.length >= N) {
          phase = 'transition';
          velCalTimer = setTimeout(() => {
            velCalTimer = null;
            phase = 'hard';
            show();
          }, 400);
        }
      } else if (phase === 'hard') {
        hard.push(raw);
        drawDots(hard);
        if (hard.length >= N) {
          phase = 'transition';
          velCalTimer = setTimeout(finish, 300);
        }
      }
    };
    $('velWizRetry').onclick = runCalibration;
    show();
  }

  $('btnVelCalibrate').onclick = runCalibration;

  return { applyVelocity, redrawGraph, cancelCalibration, refreshI18n: refreshSelects };
}
