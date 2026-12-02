// Interfaz del pedal de sustain: ajustes, monitor en directo, asistente y guía.

import { t } from '../i18n.js';
import { saveSettings } from './settings.js';
import { $, toast } from './dom.js';

export function setupPedalUI({ S, pedal, mio, player, closeAll }) {
  let lastRaw = null;

  function setPedalInvert(on) {
    S.pedalInvert = on;
    pedal.setInvert(on);
    $('chkPedalInvert').checked = on;
    saveSettings(S);
    refresh();
    toast(t(on ? 'toastPedalInvOn' : 'toastPedalInvOff'));
  }

  function updateMonitor(raw) {
    lastRaw = raw;
    if (!raw) {
      $('pedalRaw').textContent = t('pedalRawHint');
      return;
    }
    const isPedal = raw.cc === pedal.cc;
    $('pedalRaw').textContent = t('pedalRawMsg', {
      cc: raw.cc,
      val: raw.value,
      ch: raw.ch + 1,
      tag: isPedal ? t('pedalRawTag') : '',
    });
  }

  function refresh() {
    $('pedalLed').classList.toggle('on', pedal.down);
    $('pedalLedText').textContent = t(pedal.down ? 'pedalDown' : 'pedalUp');
    $('pedalInfo').textContent = t('pedalInfo', {
      cc: pedal.cc,
      std: pedal.cc === 64 ? t('pedalStd') : '',
      pol: t(pedal.invert ? 'pedalPolInv' : 'pedalPolNorm'),
    });
    updateMonitor(lastRaw);
    bindGuideButtons();
  }

  function bindGuideButtons() {
    document.querySelectorAll('[data-pedal-help]').forEach((b) => (b.onclick = () => {
      closeAll();
      $('pedalHelp').classList.add('show');
    }));
  }

  async function runWizard() {
    closeAll();
    const modal = $('pedalWizard');
    const body = $('wizBody');
    modal.classList.add('show');
    $('wizRetry').style.display = 'none';
    const view = (icon, title, text, cls = '') =>
      (body.innerHTML = `<div class="wiz-icon ${cls}">${icon}</div><h3>${title}</h3><p>${text}</p>`);

    if (!mio.input) {
      view('🔌', t('pedalWizNoMidiTitle'), t('pedalWizNoMidiDesc'), 'warn');
      $('wizRetry').style.display = '';
      return;
    }
    const res = await pedal.learn((step) => {
      if (step === 'quiet') view('🦶', t('pedalWizQuietTitle'), t('pedalWizQuietDesc'));
      if (step === 'press') view('⬇️', t('pedalWizPressTitle'), t('pedalWizPressDesc'), 'pulse');
      if (step === 'release') view('⬆️', t('pedalWizRelTitle'), t('pedalWizRelDesc'), 'pulse');
    });
    $('wizRetry').style.display = '';
    if (res.reason === 'cancelled') return;
    if (!res.ok) {
      view('⚠️', t(res.reason === 'no-release' ? 'pedalWizErrRel' : 'pedalWizErrNone'), t('pedalWizErrList'), 'warn');
      bindGuideButtons();
      return;
    }

    S.pedalCC = res.cc;
    pedal.cc = res.cc;
    S.pedalInvert = res.invert;
    pedal.setInvert(res.invert);
    $('chkPedalInvert').checked = res.invert;
    saveSettings(S);
    refresh();

    const notes = [];
    if (res.invert) notes.push(t('pedalWizNoteInv', { p: res.pressedValue, r: res.releasedValue }));
    if (res.cc !== 64) notes.push(t('pedalWizNoteCC', { cc: res.cc }));
    if (!notes.length) notes.push(t('pedalWizNoteOk'));
    view('✅', t('pedalWizDoneTitle'), notes.map((n) => `<p>${n}</p>`).join('') + `<p class="muted">${t('pedalWizTry')}</p>`, 'ok');
  }

  $('chkPedalInvert').checked = S.pedalInvert;
  $('chkPedalInvert').onchange = (e) => setPedalInvert(e.target.checked);
  $('selPedalMode').value = S.pedalAuto ? 'auto' : 'user';
  player.pedalAuto = S.pedalAuto;
  $('selPedalMode').onchange = (e) => {
    S.pedalAuto = e.target.value === 'auto';
    player.pedalAuto = S.pedalAuto;
    saveSettings(S);
  };
  $('btnPedalWizard').onclick = runWizard;
  $('wizRetry').onclick = runWizard;
  $('btnHelpWizard').onclick = runWizard;

  refresh();
  return { refresh, updateMonitor, setPedalInvert, runWizard };
}
