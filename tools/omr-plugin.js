// Plugin de Vite: convierte PDF o imágenes de partituras a MusicXML usando
// Audiveris (reconocimiento óptico de música, gratuito y de código abierto).
// https://github.com/Audiveris/audiveris/releases
//
//   GET  /api/omr/status         → { available, path }
//   POST /api/omr?name=x.pdf     (cuerpo = archivo) → devuelve el .mxl generado
//
// Si Audiveris está en otra ruta, define la variable de entorno AUDIVERIS_PATH.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, readdirSync, readFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';

const TIMEOUT_MS = 10 * 60 * 1000;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

function findAudiveris() {
  const env = process.env.AUDIVERIS_PATH;
  const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean);
  const candidates = [
    env,
    ...pf.flatMap((d) => [join(d, 'Audiveris', 'Audiveris.exe'), join(d, 'Audiveris', 'bin', 'Audiveris.bat')]),
    '/Applications/Audiveris.app/Contents/MacOS/Audiveris',
    '/opt/audiveris/bin/Audiveris',
    '/usr/bin/audiveris',
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) ?? null;
}

function findScores(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...findScores(p));
    else if (/\.(mxl|musicxml)$/i.test(f) || (/\.xml$/i.test(f) && !/book|\.omr/i.test(f))) out.push(p);
  }
  return out;
}

function runAudiveris(exe, input, outDir, signal) {
  return new Promise((resolve, reject) => {
    const isBat = /\.bat$/i.test(exe);
    const args = ['-batch', '-export', '-output', outDir, '--', input];
    const proc = spawn(isBat ? 'cmd.exe' : exe, isBat ? ['/c', exe, ...args] : args, { windowsHide: true });
    let log = '';
    let settled = false;
    const done = (fn, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      fn(val);
    };
    const killProc = () => {
      try {
        proc.kill();
      } catch {}
    };
    const onAbort = () => {
      killProc();
      done(reject, new Error('Conversión cancelada'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    proc.stdout.on('data', (d) => (log += d));
    proc.stderr.on('data', (d) => (log += d));
    const timer = setTimeout(() => {
      killProc();
      done(reject, new Error('Audiveris tardó demasiado'));
    }, TIMEOUT_MS);
    proc.on('error', (e) => done(reject, e));
    proc.on('close', () => done(resolve, log));
  });
}

export function omrPlugin() {
  return {
    name: 'keystation-omr',
    configureServer(server) {
      server.middlewares.use('/api/omr/status', (req, res) => {
        const path = findAudiveris();
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ available: !!path, path }));
      });

      server.middlewares.use('/api/omr', async (req, res, next) => {
        if (req.method !== 'POST' || (req.url || '/').split('?')[0] !== '/') return next();
        const exe = findAudiveris();
        if (!exe) {
          res.statusCode = 503;
          return res.end('Audiveris no está instalado');
        }
        const name = new URL(req.url, 'http://x').searchParams.get('name') || 'partitura.pdf';
        const ext = extname(name).toLowerCase();
        if (!['.pdf', '.png', '.jpg', '.jpeg', '.tif', '.tiff', '.bmp'].includes(ext)) {
          res.statusCode = 400;
          return res.end('Formato no soportado');
        }
        const chunks = [];
        let total = 0;
        for await (const c of req) {
          total += c.length;
          if (total > MAX_UPLOAD_BYTES) {
            res.statusCode = 413;
            return res.end('El archivo supera el límite de 50 MB');
          }
          chunks.push(c);
        }

        const ac = new AbortController();
        res.on('close', () => {
          if (!res.writableEnded) ac.abort();
        });

        const work = mkdtempSync(join(tmpdir(), 'ksp-omr-'));
        const input = join(work, 'partitura' + ext);
        const outDir = join(work, 'out');
        try {
          writeFileSync(input, Buffer.concat(chunks));
          console.log(`[omr] Leyendo ${name} con Audiveris…`);
          const log = await runAudiveris(exe, input, outDir, ac.signal);
          if (ac.signal.aborted) return;
          const scores = existsSync(outDir) ? findScores(outDir) : [];
          if (!scores.length) {
            res.statusCode = 422;
            return res.end('Audiveris no pudo reconocer la partitura.\n\n' + log.slice(-1500));
          }
          // si hay varios movimientos, se devuelve el primero
          scores.sort();
          const file = scores[0];
          console.log(`[omr] Listo: ${file}`);
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('X-Score-Count', String(scores.length));
          res.setHeader('X-Score-Ext', extname(file).toLowerCase() || '.mxl');
          res.end(readFileSync(file));
        } catch (e) {
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.end('Error al ejecutar Audiveris: ' + e.message);
          }
        } finally {
          try {
            rmSync(work, { recursive: true, force: true });
          } catch {}
        }
      });
    },
  };
}
