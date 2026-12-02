// Curva de velocidad (la "fuerza" con que pulsas cada tecla).
//
// El teclado manda un número 1–127 según lo fuerte que pulses. Aquí se
// transforma antes de sonar (piano interno y Kontakt/DAW):
//
//   inMax   → tu golpe más fuerte. Si tus dedos llegan solo a 80, pon 80 y
//             ese golpe sonará como el máximo.
//   inMin   → tu golpe más suave (por debajo, cuenta como el mínimo).
//   curve   → -1 (duro: cuesta sonar fuerte) … 0 (lineal) … +1 (muy sensible:
//             con poca fuerza ya suena fuerte).
//   outMin  → volumen mínimo: ninguna nota sonará más bajo que esto.
//   outMax  → tope: ninguna nota sonará más fuerte que esto.
//   fixed   → todas las notas a la misma velocidad (ignora la fuerza).

import { t } from '../i18n.js';

export const VELOCITY_PRESETS = {
  'muy-suave': { label: 'Muy suave (poca fuerza)', inMin: 1, inMax: 75, curve: 0.55, outMin: 35, outMax: 127, fixed: false },
  suave: { label: 'Suave', inMin: 1, inMax: 100, curve: 0.3, outMin: 20, outMax: 127, fixed: false },
  normal: { label: 'Normal (sin cambios)', inMin: 1, inMax: 127, curve: 0, outMin: 1, outMax: 127, fixed: false },
  dura: { label: 'Dura (más control en suave)', inMin: 1, inMax: 127, curve: -0.4, outMin: 1, outMax: 127, fixed: false },
  fija: { label: 'Fija (todas iguales)', inMin: 1, inMax: 127, curve: 0, outMin: 1, outMax: 127, fixed: true },
};

const { label: _l, ...NORMAL } = VELOCITY_PRESETS.normal;
export const DEFAULT_VELOCITY = { preset: 'normal', ...NORMAL, fixedValue: 100 };

export function mapVelocity(v, c) {
  if (c.fixed) return clamp(Math.round(c.fixedValue ?? 100));
  const span = Math.max(1, c.inMax - c.inMin);
  const x = Math.min(1, Math.max(0, (v - c.inMin) / span));
  const exp = Math.pow(2, -c.curve * 1.8); // curve +1 → exp ≈ 0.29 (sube rápido)
  const y = Math.pow(x, exp);
  return clamp(Math.round(c.outMin + y * (c.outMax - c.outMin)));
}

const clamp = (v) => Math.max(1, Math.min(127, v));

/** Dibuja la curva y las últimas notas tocadas (entrada → salida) en un <canvas>. */
export function drawVelocityGraph(canvas, c, recent = []) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = 22;
  const X = (v) => pad + (v / 127) * (w - pad - 6);
  const Y = (v) => h - pad - (v / 127) * (h - pad - 6);

  ctx.fillStyle = '#0a1022';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  for (const v of [32, 64, 96, 127]) {
    ctx.beginPath();
    ctx.moveTo(X(0), Y(v));
    ctx.lineTo(X(127), Y(v));
    ctx.moveTo(X(v), Y(0));
    ctx.lineTo(X(v), Y(127));
    ctx.stroke();
  }
  // diagonal = sin cambios
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  ctx.lineTo(X(127), Y(127));
  ctx.stroke();
  ctx.setLineDash([]);

  // zona de "tu golpe más fuerte"
  if (!c.fixed && c.inMax < 127) {
    ctx.fillStyle = 'rgba(56,189,248,0.07)';
    ctx.fillRect(X(c.inMax), 4, X(127) - X(c.inMax), h - pad - 4);
  }

  // curva
  const g = ctx.createLinearGradient(X(0), 0, X(127), 0);
  g.addColorStop(0, '#38bdf8');
  g.addColorStop(1, '#818cf8');
  ctx.strokeStyle = g;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let v = 1; v <= 127; v++) {
    const y = Y(mapVelocity(v, c));
    v === 1 ? ctx.moveTo(X(v), y) : ctx.lineTo(X(v), y);
  }
  ctx.stroke();

  // notas recientes (más nuevas = más brillantes)
  recent.forEach((r, i) => {
    const a = (i + 1) / recent.length;
    ctx.fillStyle = `rgba(250,204,21,${0.25 + a * 0.75})`;
    ctx.beginPath();
    ctx.arc(X(r.in), Y(r.out), 3 + a * 2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#64748b';
  ctx.font = '600 10px Outfit, system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(t('velGraphX'), (X(0) + X(127)) / 2, h - 6);
  ctx.save();
  ctx.translate(11, (Y(0) + Y(127)) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(t('velGraphY'), 0, 0);
  ctx.restore();
}
