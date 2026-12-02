// Biblioteca de canciones: demos con récords, recientes guardadas en IndexedDB,
// carga de archivos (.mid / MusicXML / PDF vía Audiveris) y selector de pistas MIDI.

import { DEMOS } from '../song/demos.js';
import { songFromMidi } from '../song/song.js';
import { songFromMusicXML } from '../song/musicxml.js';
import { noteName } from '../config.js';
import { t } from '../i18n.js';
import { $, escHtml, toast } from './dom.js';
import { loadProgressMap, saveRecentSong, listRecentSongs, deleteRecentSong } from './progress.js';

const OPENABLE = /\.(midi?|musicxml|xml|mxl|pdf|png|jpe?g|tiff?|bmp)$/i;

export function demoTitleAuthor(d) {
  const tr = t(`demos.${d.id}`);
  return tr && typeof tr === 'object' ? tr : { title: d.title, author: d.author };
}

export function setupLibrary({ onLoadSong, onFreeMode, closeAll, getCurrentSong }) {
  let lastRecognized = null;

  function badgeHtml(progress) {
    if (!progress) return '';
    const stars = '★'.repeat(progress.stars) + '☆'.repeat(5 - progress.stars);
    return `<div class="song-prog" title="${escHtml(t('bestProgTitle', { acc: progress.accuracy, plays: progress.plays }))}"><span class="prog-stars">${stars}</span><span class="prog-acc">${progress.accuracy}%</span></div>`;
  }

  async function render() {
    const list = $('songList');
    const prog = loadProgressMap();
    const recents = await listRecentSongs();
    list.innerHTML = '';

    const free = document.createElement('button');
    free.className = 'song free';
    free.innerHTML = `<div class="num">∞</div><div class="meta"><b>${escHtml(t('freeMode'))}</b><span>${escHtml(t('freeDesc'))}</span></div>`;
    free.onclick = onFreeMode;
    list.append(free);

    if (recents.length) {
      const h = document.createElement('div');
      h.className = 'list-section';
      h.textContent = t('recentFiles');
      list.append(h);

      for (const item of recents) {
        const row = document.createElement('div');
        row.className = 'song-row';
        const b = document.createElement('button');
        b.className = 'song';
        const tag = item.kind === 'midi' ? 'MIDI' : 'XML';
        b.innerHTML = `<div class="num tag">${tag}</div><div class="meta"><b>${escHtml(item.title)}</b><span>${escHtml(item.fileName)}</span></div>${badgeHtml(prog[item.id])}`;
        b.onclick = () => {
          try {
            const buf = item.buffer instanceof ArrayBuffer ? item.buffer : item.buffer.buffer;
            const song = item.kind === 'midi' ? songFromMidi(buf, item.fileName) : songFromMusicXML(buf, item.fileName);
            onLoadSong(song);
          } catch (e) {
            console.error(e);
            toast(t('toastReadErr', { name: item.fileName, err: e.message }));
          }
        };
        const del = document.createElement('button');
        del.className = 'icon-btn song-del';
        del.title = t('removeRecent');
        del.setAttribute('aria-label', `${t('removeRecent')}: ${item.title}`);
        del.textContent = '✕';
        del.onclick = async (e) => {
          e.stopPropagation();
          await deleteRecentSong(item.id);
          render();
        };
        row.append(b, del);
        list.append(row);
      }
    }

    const hd = document.createElement('div');
    hd.className = 'list-section';
    hd.textContent = t('includedSongs');
    list.append(hd);

    DEMOS.forEach((d, i) => {
      const b = document.createElement('button');
      b.className = 'song';
      const p = prog[`demo:${d.id}`];
      const meta = demoTitleAuthor(d);
      b.innerHTML = `<div class="num">${i + 1}</div><div class="meta"><b>${escHtml(meta.title)}</b><span>${escHtml(meta.author)}</span></div>${badgeHtml(p)}<div class="lvl">${'●'.repeat(d.level)}${'○'.repeat(3 - d.level)}</div>`;
      b.onclick = () => {
        const song = d.build();
        song.demoId = d.id;
        song.title = meta.title;
        song.author = meta.author;
        onLoadSong(song);
      };
      list.append(b);
    });

    $('btnSaveXml').style.display = lastRecognized ? '' : 'none';
  }

  async function recognizeScore(file) {
    const status = await fetch('/api/omr/status').then((r) => r.json()).catch(() => ({ available: false }));
    if (!status.available) {
      closeAll();
      $('omrHelp').classList.add('show');
      return null;
    }
    $('loaderText').textContent = t('loadingScore', { name: file.name });
    $('loader').classList.add('show', 'busy');
    closeAll();
    try {
      const res = await fetch('/api/omr?name=' + encodeURIComponent(file.name), { method: 'POST', body: file });
      if (!res.ok) throw new Error((await res.text()).split('\n')[0]);
      const buf = await res.arrayBuffer();
      const outExt = res.headers.get('X-Score-Ext') || '.mxl';
      const outName = file.name.replace(/\.\w+$/, '') + outExt;
      lastRecognized = { name: outName, buf };
      const song = songFromMusicXML(buf, outName);
      const extra = +(res.headers.get('X-Score-Count') || 1) > 1 ? t('toastOmrExtra') : '';
      toast(t('toastOmrDone', { extra }));
      await saveRecentSong({ id: song.id, title: song.title, author: song.author, fileName: outName, kind: 'xml', buffer: buf.slice(0) });
      return song;
    } finally {
      $('loader').classList.remove('show', 'busy');
    }
  }

  async function openFile(file) {
    const name = file.name;
    try {
      let song;
      if (/\.midi?$/i.test(name)) {
        const buf = await file.arrayBuffer();
        song = songFromMidi(buf, name);
        if (!song.notes.length) throw new Error('no notes');
        await saveRecentSong({ id: song.id, title: song.title, author: song.author, fileName: name, kind: 'midi', buffer: buf.slice(0) });
      } else if (/\.(musicxml|xml|mxl)$/i.test(name)) {
        const buf = await file.arrayBuffer();
        song = songFromMusicXML(buf, name);
        if (!song.notes.length) throw new Error('no notes');
        await saveRecentSong({ id: song.id, title: song.title, author: song.author, fileName: name, kind: 'xml', buffer: buf.slice(0) });
      } else if (/\.(pdf|png|jpe?g|tiff?|bmp)$/i.test(name)) {
        song = await recognizeScore(file);
        if (!song) return;
        if (!song.notes.length) throw new Error('no notes');
      } else {
        return toast(t('toastUnsupported'));
      }
      onLoadSong(song);
      render();
      if (song.tracks && song.tracks.length > 2) {
        toast(t('tracksToast', { n: song.tracks.length }), {
          label: t('tracksConfigBtn'),
          run: () => openTracksModal(),
        });
      }
    } catch (e) {
      console.error(e);
      toast(t('toastReadErr', { name, err: e.message }));
    }
  }

  function openTracksModal() {
    const song = getCurrentSong();
    if (!song?.tracks?.length || !song._midiBuffer) return;
    closeAll();
    const list = $('tracksList');
    list.innerHTML = '';
    const roles = song.tracks.map((tr) => tr.role);

    const ROLE_OPTS = [
      ['R', t('roleR')],
      ['L', t('roleL')],
      ['split', t('roleSplit')],
      ['X', t('roleX')],
      ['off', t('roleOff')],
    ];

    song.tracks.forEach((tr, i) => {
      const row = document.createElement('div');
      row.className = 'track-row';
      const meta = document.createElement('div');
      meta.className = 'track-meta';
      meta.innerHTML = `<b>${escHtml(tr.name)}</b><span>${escHtml(t('trackMeta', { count: tr.noteCount, avg: noteName(tr.avgMidi) }))}${tr.instrument && tr.instrument !== tr.name ? ' · ' + escHtml(tr.instrument) : ''}</span>`;
      const sel = document.createElement('select');
      sel.setAttribute('aria-label', tr.name);
      for (const [val, label] of ROLE_OPTS) {
        const o = document.createElement('option');
        o.value = val;
        o.textContent = label;
        sel.append(o);
      }
      sel.value = roles[i];
      sel.onchange = () => (roles[i] = sel.value);
      row.append(meta, sel);
      list.append(row);
    });

    $('btnTracksApply').onclick = () => {
      const rebuilt = songFromMidi(song._midiBuffer, song._fileName, roles);
      if (!rebuilt.notes.length) return toast(t('tracksEmptyErr'));
      onLoadSong(rebuilt);
    };
    $('tracksModal').classList.add('show');
  }

  $('btnTracks').onclick = openTracksModal;

  $('btnSaveXml').onclick = () => {
    if (!lastRecognized) return toast(t('toastNoXml'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lastRecognized.buf]));
    a.download = lastRecognized.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  $('fileInput').onchange = (e) => {
    if (e.target.files[0]) openFile(e.target.files[0]);
    e.target.value = '';
  };

  const drop = $('drop');
  const over = (on) => (e) => {
    e.preventDefault();
    drop.classList.toggle('over', on);
  };
  drop.addEventListener('dragover', over(true));
  drop.addEventListener('dragleave', over(false));
  drop.addEventListener('drop', (e) => {
    over(false)(e);
    e.stopPropagation();
    const f = e.dataTransfer.files[0];
    if (f) openFile(f);
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files[0];
    if (f && OPENABLE.test(f.name)) openFile(f);
  });

  render();
  return { render, openFile, openTracksModal };
}
