import { prepareScrub, scrubTarget, scrubHold, scrubStop } from '../utils/scrubVoice';
import Marquee from './Marquee';
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { getClips, getSyncPoints, clipBeatToTime, clipTimeToBeat } from '../utils/audioClips';
import { onsetTimes } from '../utils/beatDetect';
import { barStartBeats } from '../utils/barLayout';
import { matchesHotkey } from '../utils/hotkeys';

const ROW_H = 18;       // each ruler row
const TOP_H = 26;       // thin row above the rulers that holds the sync-point handles
const HEAD_H = TOP_H + ROW_H * 2; // handle row + time (seconds) row + grid (bar.beat) row
const HANDLE = TOP_H - 4; // sync-point handle: a rounded square holding its measure number
const HIT = 6;          // px grab distance

// Sync editor: the recording's waveform with your notes as stems standing on it. Drag a stem to the
// spot where the sound really is and a sync point is made for that note, so you do not have to
// create and align many sync points by hand. Sync points are the yellow lines (right-click removes).
export default function SyncEditor({
  tracks, activeTrackId, tempoMap, timeSignature = [4, 4], barSubdivisions = [], selectedBeat, currentBeat, playing, getBuffer,
  onSetPin, onMovePin, onMovePinTime, onMoveStems, onDeleteStems, onMoveStem, onRemovePin, onSelectBeat, onSetAudioOptions, onAddAtPlayhead, onAutoSync, onClearSync, onDetectTempo,
  loop = false, loopStart = 0, loopEnd = 0, setLoop, setLoopStart, setLoopEnd, hotkeys, pointerBeatRef,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ w: 600, h: 200 });
  // The grid is the fixed axis (like the Timeline): t0 = first visible timeline beat, pps = pixels per beat.
  // The recording is drawn stretched or squeezed against it by the sync points.
  const [view, setView] = useState({ t0: 0, pps: 30 });
  const spaceHeld = useRef(false); // Space is down (Alt + Space + drag pans the timeline under the playhead)
  useEffect(() => {
    const dn = (e) => { if (e.code === 'Space') spaceHeld.current = true; };
    const up = (e) => { if (e.code === 'Space') spaceHeld.current = false; };
    const off = () => { spaceHeld.current = false; };
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up); window.addEventListener('blur', off);
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); window.removeEventListener('blur', off); };
  }, []);
  const [hover, setHover] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [dragPins, setDragPins] = useState([]); // sync points being dragged right now (drawn highlighted)
  useEffect(() => {
    if (!helpOpen) return;
    const k = (e) => { if (e.key === 'Escape') setHelpOpen(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [helpOpen]);
  // Shift-click selection: stems by beat, sync points by id (drawn in the accent colour, dragged together)
  const [sel, setSel] = useState({ stems: [], pins: [] });
  // The app's Clear Selection hotkey also clears the sync editor's selection (notes + sync points).
  const hotkeysRef = useRef(hotkeys); hotkeysRef.current = hotkeys;
  useEffect(() => {
    const onKey = (e) => {
      const hk = hotkeysRef.current?.clearSelection;
      if (!hk || !matchesHotkey(e, hk)) return;
      const t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'button'].includes(t.type)))) return;
      setSel(sv => (sv.stems.length || sv.pins.length ? { stems: [], pins: [] } : sv));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const stemBoxRef = useRef([]);
  const [snapOn, setSnapOn] = useState(true);
  const dragRef = useRef(null);

  const [audioChoice, setAudioChoice] = useState(null);
  const [pairOpen, setPairOpen] = useState(false);
  const audioList = useMemo(() => tracks.filter(t => t.type === 'audio' && getClips(t).length > 0), [tracks]);
  const audio = useMemo(() => {
    const chosen = audioList.find(t => t.id === audioChoice);
    if (chosen) return chosen;
    // the recording that owns the tempo map is the one whose sync points are in use
    if (tempoMap && tempoMap.active) { const ref = audioList.find(t => t.id === tempoMap.refId); if (ref) return ref; }
    return audioList.find(t => t.id === activeTrackId) || audioList[0] || null;
  }, [audioList, audioChoice, activeTrackId, tempoMap]);
  // Which note tracks are paired with this recording (its stems): chosen here, kept on the audio track.
  // Nothing chosen = the active note track, or the first one with notes.
  const noteTrackList = useMemo(() => tracks.filter(t => t.type !== 'audio'), [tracks]);
  const pairedIds = audio?.syncNotes;
  const pairedTracks = useMemo(() => {
    if (Array.isArray(pairedIds) && pairedIds.length) return noteTrackList.filter(t => pairedIds.includes(t.id));
    const auto = noteTrackList.find(t => t.id === activeTrackId && t.notes.length) || noteTrackList.find(t => t.notes.length) || noteTrackList[0];
    return auto ? [auto] : [];
  }, [noteTrackList, pairedIds, activeTrackId]);
  const noteSource = useMemo(() => pairedTracks.flatMap(t => t.notes), [pairedTracks]);
  // Delete / Backspace (the app's delete-notes hotkeys) removes the selected sync points and the notes of the selected stems.
  const delRef = useRef({}); delRef.current = { sel, audio, pairedTracks, onRemovePin, onDeleteStems, hotkeys };
  useEffect(() => {
    const onKey = (e) => {
      const { sel: sv, audio: au, pairedTracks: pt, onRemovePin: rp, onDeleteStems: ds, hotkeys: hk } = delRef.current;
      if (!hk || !au || !(matchesHotkey(e, hk.deleteNotes) || matchesHotkey(e, hk.deleteNotesAlt))) return;
      if (!sv.stems.length && !sv.pins.length) return;
      const t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'button'].includes(t.type)))) return;
      e.preventDefault(); e.stopImmediatePropagation();
      sv.pins.forEach(id => rp && rp(au.id, id));
      if (sv.stems.length && ds) ds(pt.map(x => x.id), sv.stems);
      setSel({ stems: [], pins: [] });
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  const buffer = audio ? getBuffer(audio.id) : null;
  const duration = buffer ? buffer.duration : (audio?.audioDuration || 0);
  const clip = audio ? getClips(audio)[0] : null;
  const m = audio && tempoMap ? tempoMap.forTrack(audio) : null;
  const allPins = audio ? getSyncPoints(audio) : [];
  // Only the part of the recording that is still on the track is shown: trimming or cropping the clip
  // on the audio track (removing an intro, say) trims it here too.
  const spans = useMemo(() => (audio ? getClips(audio).map(c => [c.srcStart, c.srcEnd]) : []), [audio]);
  const tMin = spans.length ? Math.min(...spans.map(x => x[0])) : 0;
  const tMax = spans.length ? Math.max(...spans.map(x => x[1])) : duration;
  const inSpan = useCallback((t) => spans.some(([a, b]) => t >= a - 1e-6 && t <= b + 1e-6), [spans]);
  const pins = useMemo(() => allPins.filter(p => inSpan(p.time)), [allPins, inSpan]);

  const beatTime = useCallback((b) => (clip && m ? clipBeatToTime(clip, b, m) : 0), [clip, m]);
  const timeBeatRef = useRef(null);
  const timeBeat = useCallback((t) => (clip && m ? clipTimeToBeat(clip, t, m) : 0), [clip, m]);
  timeBeatRef.current = timeBeat;
  const playingNow = useRef(playing); playingNow.current = playing;
  const onSelectBeatRef = useRef(onSelectBeat); onSelectBeatRef.current = onSelectBeat;
  const anchor = tempoMap && tempoMap.active ? tempoMap.anchor : null;

  // stems: notes grouped by beat
  const stems = useMemo(() => {
    if (!noteSource.length || !clip || !m) return [];
    const by = new Map();
    noteSource.forEach((n) => {
      const key = Math.round(n.beat * 1000);
      if (!by.has(key)) by.set(key, { beat: n.beat, notes: [] });
      by.get(key).notes.push(n);
    });
    return [...by.values()].map(s => ({ ...s, time: beatTime(s.beat) })).filter(s => inSpan(s.time)).sort((a, b) => a.beat - b.beat);
  }, [noteSource, clip, m, beatTime, inSpan]);

  const pinTime = useCallback((p) => p.time, []);
  // loudest sample: the waveform is scaled to fill its lane so quiet recordings still show their transients
  const peak = useMemo(() => {
    if (!buffer) return 1;
    const d = buffer.getChannelData(0);
    let mx = 0;
    for (let i = 0; i < d.length; i += 8) { const v = Math.abs(d[i]); if (v > mx) mx = v; }
    return Math.max(0.02, mx);
  }, [buffer]);
  const onsets = useMemo(() => {
    if (!buffer) return [];
    try { return onsetTimes(buffer); } catch { return []; }
  }, [buffer]);

  // size
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(100, el.clientWidth), h: Math.max(80, el.clientHeight) }));
    ro.observe(el);
    setSize({ w: Math.max(100, el.clientWidth), h: Math.max(80, el.clientHeight) });
    return () => ro.disconnect();
  }, []);

  const spanKey = `${audio?.id}|${tMin.toFixed(3)}|${tMax.toFixed(3)}`;
  const lastSpan = useRef(null);
  useEffect(() => {
    if (lastSpan.current === spanKey) return;
    lastSpan.current = spanKey;
    setView(v => ({ ...v, t0: Math.max(0, timeBeatRef.current ? timeBeatRef.current(tMin) : 0) }));
  }, [spanKey, tMin]);

  // file time <-> screen x, through the grid
  const tx = useCallback((t) => (timeBeat(t) - view.t0) * view.pps, [view, timeBeat]);
  const xt = useCallback((x) => beatTime(view.t0 + x / view.pps), [view, beatTime]);
  const bMin = timeBeat(tMin), bMax = timeBeat(tMax);

  // follow the playhead while playing: page to the right when it reaches the edge
  const followB = playing && currentBeat != null ? currentBeat : null;
  useEffect(() => {
    if (followB == null || !size.w) return;
    setView((v) => {
      const x = (followB - v.t0) * v.pps;
      if (x >= 0 && x <= size.w * 0.92) return v;
      return { ...v, t0: Math.max(0, followB - (size.w * 0.08) / v.pps) };
    });
  }, [followB, size.w]);

  // draw
  const headBeat = playing && currentBeat != null ? currentBeat : selectedBeat;
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.floor(size.w * dpr);
    cv.height = Math.floor(size.h * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(cv);
    const col = (n, d) => (css.getPropertyValue(n).trim() || d);
    const ink = col('--ink', '#0b0b0f'), hair = col('--hairline', '#2a2a33'), mute = col('--mute', '#888');
    const soft = col('--soft', '#bbb');
    g.fillStyle = ink; g.fillRect(0, 0, size.w, size.h);
    if (!audio || !buffer) {
      g.fillStyle = mute; g.font = '12px sans-serif';
      g.fillText('Load an audio track to line your notes up with the recording.', 16, 32);
      return;
    }
    // One strip like Soundslice's: the grey waveform behind, the notation on top of it, numbered
    // sync markers standing through both with a red cross at the bottom to remove them.
    const stripTop = HEAD_H + 4, stripBottom = size.h - 6;
    const stripH = Math.max(80, stripBottom - stripTop);
    const laneTop = stripTop, laneH = stripH * 0.9;
    const mid = stripTop + stripH * 0.58;   // the waveform's centre: the marker circles sit on it
    const hk = Math.max(0.9, Math.min(1.8, stripH / 240)); // everything below scales with the window
    g.fillStyle = col('--raise', '#15151b'); g.fillRect(0, stripTop - 2, size.w, stripH + 4);
    // ruler: seconds on top, the grid (bar.beat) underneath
    g.fillStyle = col('--raise', '#15151b'); g.fillRect(0, 0, size.w, HEAD_H);
    g.save(); g.translate(0, TOP_H);
    g.strokeStyle = hair; g.beginPath(); g.moveTo(0, ROW_H + 0.5); g.lineTo(size.w, ROW_H + 0.5); g.stroke();
    const secPx = Math.max(1e-6, Math.abs(tx(tMin + 1) - tx(tMin))) ; // pixels per second near the start
    const step = [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60].find(s => s * secPx >= 60) || 60;
    g.font = '10px monospace'; g.textBaseline = 'middle';
    for (let rt = Math.max(0, Math.ceil((beatTime(view.t0) - tMin) / step) * step); tx(tMin + rt) < size.w && rt <= tMax - tMin; rt += step) {
      const t = rt; const x = tx(tMin + rt);
      g.strokeStyle = hair; g.beginPath(); g.moveTo(x + 0.5, ROW_H - 5); g.lineTo(x + 0.5, ROW_H); g.stroke();
      g.fillStyle = mute; g.fillText(`${Math.floor(t / 60)}:${(t % 60).toFixed(step < 1 ? 1 : 0).padStart(step < 1 ? 4 : 2, '0')}`, x + 3, ROW_H / 2);
    }
    if (barSubdivisions.length) {
      const starts = barStartBeats(barSubdivisions);
      for (let bi = 0; bi < barSubdivisions.length; bi++) {
        const x0 = tx(beatTime(starts[bi]));
        const x1 = tx(beatTime(starts[bi] + barSubdivisions[bi]));
        if (x1 < 0) continue;
        if (x0 > size.w) break;
        // bar line through the whole editor
        g.strokeStyle = hair; g.globalAlpha = 0.7;
        g.beginPath(); g.moveTo(x0 + 0.5, ROW_H); g.lineTo(x0 + 0.5, size.h); g.stroke(); g.globalAlpha = 1;
        g.fillStyle = soft; g.font = 'bold 10px monospace';
        g.fillText(String(bi + 1), x0 + 3, ROW_H + ROW_H / 2);
        // the beats inside the bar, numbered when there is room
        const per = (x1 - x0) / barSubdivisions[bi];
        if (per >= 9) {
          g.font = '9px monospace';
          for (let c = 1; c < barSubdivisions[bi]; c++) {
            const xc = x0 + per * c;
            g.strokeStyle = hair; g.globalAlpha = 0.45;
            g.beginPath(); g.moveTo(xc + 0.5, ROW_H + 8); g.lineTo(xc + 0.5, ROW_H * 2); g.stroke(); g.globalAlpha = 1;
            if (per >= 26) { g.fillStyle = mute; g.fillText(`${bi + 1}.${c + 1}`, xc + 2, ROW_H + ROW_H / 2); }
          }
        }
      }
    }
    g.restore();
    // waveform
    const d = buffer.getChannelData(0), sr = buffer.sampleRate;
    const gain = 0.98 / peak;
    // visual upward compression of the attacks only: a square-root curve lifts small transients (see lift below)
    const squash = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.5);
    g.fillStyle = soft; g.globalAlpha = 0.42;
    for (let x = 0; x < size.w; x++) {
      if (!inSpan(xt(x))) continue;
      const a = Math.floor(xt(x) * sr), b = Math.floor(xt(x + 1) * sr);
      if (b < 0 || a >= d.length) continue;
      const stride = Math.max(1, Math.floor((b - a) / 200));
      let mn = 1, mx = -1;
      for (let i = Math.max(0, a); i < Math.min(d.length, b); i += stride) { if (d[i] < mn) mn = d[i]; if (d[i] > mx) mx = d[i]; }
      if (mx < mn) continue;
      // only the attacks are lifted: full boost on an attack, fading back to the true level over ~90 ms
      const tNow = xt(x);
      let lo2 = 0, hi2 = onsets.length;
      while (lo2 < hi2) { const md = (lo2 + hi2) >> 1; if (onsets[md] <= tNow + 0.012) lo2 = md + 1; else hi2 = md; }
      const dt = lo2 > 0 ? tNow - onsets[lo2 - 1] : 9;
      const w = Math.max(0, Math.min(1, 1 - Math.max(0, dt) / 0.09));
      const lift = (v) => v * (1 - w) + squash(v) * w;
      const yTop = mid - lift(mx * gain) * (laneH / 2), yBot = mid - lift(mn * gain) * (laneH / 2);
      g.fillRect(x, yTop, 1, Math.max(1, yBot - yTop));
    }
    g.globalAlpha = 1;
    // attacks (faint ticks at the top)
    g.strokeStyle = mute; g.globalAlpha = 0.35;
    onsets.filter(inSpan).forEach((o) => { const x = tx(o); if (x >= 0 && x <= size.w) { g.beginPath(); g.moveTo(x + 0.5, laneTop); g.lineTo(x + 0.5, laneTop + 6); g.stroke(); } });
    g.globalAlpha = 1;
    // ---- notation like Soundslice's rhythm view: heads on one baseline with stems, flags and beams,
    // standing on top of the waveform (no staff lines). Notes that sound together are stacked. ----
    const den = timeSignature[1] || 4;
    const fg = '#fff';
    const acc = col('--accent', '#ffb454');
    const stemSel = (b) => sel.stems.some(x => Math.abs(x - b) < 1e-3);
    stemBoxRef.current = [];
    const baseY = stripTop + Math.max(36, stripH * 0.27); // where the lowest head of a stack sits
    const STEM = 24 * hk, GAP = 7 * hk;
    const laid = stems.map((st) => {
      const x = tx(st.time);
      const heads = st.notes.map((n, i) => baseY - i * GAP);
      const q = Math.max(...st.notes.map(n => (n.duration * 4) / den)); // longest note, in quarter notes
      return { st, x, heads, q, top: Math.min(...heads) - STEM, bottom: baseY };
    });
    // beamed runs share one flat beam level
    const linked = (a, b) => a && b && a.q <= 0.5 && b.q <= 0.5 && b.st.beat - a.st.beat <= 1.0001;
    for (let k = 0; k < laid.length;) {
      let e = k;
      while (linked(laid[e], laid[e + 1])) e++;
      if (e > k) {
        const top = Math.min(...laid.slice(k, e + 1).map(l => l.top));
        for (let j = k; j <= e; j++) laid[j].top = top;
      }
      k = e + 1;
    }
    const lw = (on) => (on ? 2 : 1.3);
    laid.forEach((l, k) => {
      const { st, x, heads, q } = l;
      if (x < -20 || x > size.w + 20) return;
      const on = hover?.kind === 'stem' && hover.beat === st.beat;
      const isSel = stemSel(st.beat);
      const sc = isSel ? acc : fg;
      stemBoxRef.current.push({ beat: st.beat, top: l.top, bottom: Math.max(l.bottom, ...heads) });
      g.strokeStyle = sc; g.fillStyle = sc; g.lineWidth = lw(on || isSel);
      const hasStem = q < 4;
      if (hasStem) { g.beginPath(); g.moveTo(x + 4 * hk, l.top); g.lineTo(x + 4 * hk, l.bottom); g.stroke(); }
      heads.forEach((y) => {
        g.save(); g.translate(x, y); g.rotate(-0.35);
        g.beginPath(); g.ellipse(0, 0, (on ? 4.6 : 4.1) * hk, (on ? 3.3 : 2.9) * hk, 0, 0, Math.PI * 2);
        if (q >= 2) { g.fillStyle = ink; g.fill(); g.lineWidth = 1.3; g.stroke(); } else g.fill();
        g.restore();
      });
      // flags for a short note that is not beamed to its neighbour
      const next = laid[k + 1], prev = laid[k - 1];
      const beamNext = next && q <= 0.5 && next.q <= 0.5 && next.st.beat - st.beat <= 1.0001;
      const beamPrev = prev && q <= 0.5 && prev.q <= 0.5 && st.beat - prev.st.beat <= 1.0001;
      g.strokeStyle = sc; g.fillStyle = sc;
      if (hasStem && q <= 0.5 && !beamNext && !beamPrev) {
        const flags = q <= 0.25 ? 2 : 1;
        for (let f = 0; f < flags; f++) {
          g.beginPath(); g.moveTo(x + 4 * hk, l.top + f * 4 * hk);
          g.quadraticCurveTo(x + 11 * hk, l.top + (6 + f * 4) * hk, x + 8 * hk, l.top + (13 + f * 4) * hk);
          g.lineWidth = 1.5 * Math.sqrt(hk); g.stroke();
        }
      }
      if (beamNext) {
        const n2 = next;
        const beams = Math.min(q, n2.q) <= 0.25 ? 2 : 1;
        for (let b2 = 0; b2 < beams; b2++) {
          g.beginPath();
          g.moveTo(x + 4 * hk, l.top + b2 * 4.5 * hk); g.lineTo(n2.x + 4 * hk, n2.top + b2 * 4.5 * hk);
          g.lineWidth = 2.6 * hk; g.stroke();
        }
      }
    });

    // ---- sync markers: a line through the strip with a small rounded-square handle above the rulers ----
    const starts = barSubdivisions.length ? barStartBeats(barSubdivisions) : [];
    const circleY = mid;
    // small dots on every grid beat (the reference the markers are pinned to)
    if (starts.length) {
      g.fillStyle = fg;
      for (let bi = 0; bi < barSubdivisions.length; bi++) {
        const x1 = tx(beatTime(starts[bi] + barSubdivisions[bi]));
        const x0 = tx(beatTime(starts[bi]));
        if (x1 < 0) continue;
        if (x0 > size.w) break;
        const per = (x1 - x0) / barSubdivisions[bi];
        if (per < 9) continue;
        for (let c = 0; c < barSubdivisions[bi]; c++) {
          const xc = x0 + per * c;
          if (pins.some(p => Math.abs(tx(pinTime(p)) - xc) < 5)) continue;
          g.globalAlpha = c === 0 ? 0.55 : 0.28;
          g.beginPath(); g.arc(xc + 0.5, circleY, (c === 0 ? 3.2 : 2.2) * hk, 0, Math.PI * 2); g.fill();
        }
      }
      g.globalAlpha = 1;
    }
    pins.forEach((p) => {
      const x = tx(pinTime(p));
      if (x < -20 || x > size.w + 20) return;
      const hot = hover?.kind === 'pin' && hover.id === p.id;
      const pSel = sel.pins.includes(p.id) || dragPins.includes(p.id);
      // the line (grab it anywhere along the strip) and, above the rulers, a small rounded-square handle
      g.strokeStyle = pSel ? acc : fg; g.globalAlpha = hot || pSel ? 0.95 : 0.55; g.lineWidth = hot || pSel ? 1.8 : 1;
      g.beginPath(); g.moveTo(x + 0.5, TOP_H - 2); g.lineTo(x + 0.5, stripBottom); g.stroke();
      g.globalAlpha = 1; g.lineWidth = 1;
      const label = pinLabel(p), hw = HANDLE;
      const hx = Math.round(x) + 0.5 - hw / 2, hy = 2, hh = HANDLE;
      g.beginPath(); g.roundRect(hx, hy, hw, hh, 5);
      g.fillStyle = pSel ? acc : (hot ? col('--off-hi', '#2a2a33') : col('--ink', '#0c0c10')); g.fill();
      g.strokeStyle = pSel ? acc : fg; g.lineWidth = hot || pSel ? 1.8 : 1.3; g.stroke(); g.lineWidth = 1;
      g.fillStyle = pSel ? '#111' : fg; g.font = `bold ${label.length > 3 ? 8 : label.length > 2 ? 9 : label.length > 1 ? 11 : 13}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, Math.round(x) + 0.5, hy + hh / 2 + 0.5); g.textAlign = 'start';
    });

    // loop region: shaded across the strip, with handles on the ruler
    if (loopEnd > loopStart && (loop || loopStart > 0)) {
      const lx0 = tx(beatTime(loopStart)), lx1 = tx(beatTime(loopEnd));
      if (lx1 > 0 && lx0 < size.w) {
        const a = Math.max(0, lx0), b = Math.min(size.w, lx1);
        g.fillStyle = loop ? 'rgba(90,170,255,0.16)' : 'rgba(255,255,255,0.07)';
        g.fillRect(a, TOP_H + ROW_H, b - a, size.h - TOP_H - ROW_H);
        // the loop bar lives in the measure-number row (like Logic): drag its body to move it, its ends to resize it
        g.fillStyle = loop ? 'rgba(90,170,255,0.42)' : 'rgba(255,255,255,0.2)';
        g.beginPath(); g.roundRect(a, TOP_H + ROW_H + 2, Math.max(2, b - a), ROW_H - 3, 4); g.fill();
        g.fillStyle = loop ? 'rgba(120,190,255,0.95)' : 'rgba(255,255,255,0.55)';
        g.fillRect(lx0 - 1, TOP_H + ROW_H + 2, 3, ROW_H - 3); g.fillRect(lx1 - 2, TOP_H + ROW_H + 2, 3, ROW_H - 3);
        g.fillStyle = loop ? 'rgba(90,170,255,0.55)' : 'rgba(255,255,255,0.3)';
        g.fillRect(lx0 - 1, HEAD_H, 2, size.h - HEAD_H); g.fillRect(lx1 - 1, HEAD_H, 2, size.h - HEAD_H);
      }
    }

    // playhead (red) and the time readout
    const curT = Math.max(0, beatTime(headBeat) - tMin), totT = Math.max(0, tMax - tMin);
    const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    const px = tx(beatTime(headBeat));
    if (px >= 0 && px <= size.w) { g.strokeStyle = '#ff4d4d'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px + 0.5, TOP_H); g.lineTo(px + 0.5, size.h); g.stroke(); g.lineWidth = 1; }
    g.font = '10px monospace'; g.textBaseline = 'middle';
    const label = `${fmt(curT)} / ${fmt(totT).replace(/\.\d+$/, '')}`;
    const lwid = g.measureText(label).width + 12;
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(4, stripBottom - 20, lwid, 15);
    g.fillStyle = fg; g.fillText(label, 10, stripBottom - 12);
  }, [size, view, audio, buffer, stems, pins, onsets, hover, headBeat, beatTime, tx, xt, pinTime, loop, loopStart, loopEnd, playing, peak, sel, dragPins]);

  // a sync point's label: the measure it sits on (bar.beat when it is not on a bar line)
  const pinLabel = (p) => {
    const starts = barSubdivisions.length ? barStartBeats(barSubdivisions) : [];
    const gb = (anchor ?? 0) + p.beat;
    let bi = 0;
    for (let i = 0; i < starts.length; i++) if (starts[i] <= gb + 1e-6) bi = i;
    const off = gb - (starts[bi] ?? 0);
    return Math.abs(off) < 1e-3 ? String(bi + 1) : `${bi + 1}.${Math.round(off) + 1}`;
  };

  // ---- keyboard selection while the pointer is over the sync editor ----
  // Select all (stems + sync points); right after it, I narrows the selection to sync points only and N to note
  // stems only. Holding I or N while Shift-dragging a box selects only sync points / only note stems.
  const [mq, setMq] = useState(null); // selection box being dragged, in canvas px
  const mouseRef = useRef({ x: -1, y: -1 });
  const heldRef = useRef(new Set());
  const selAllAt = useRef(0);
  const liveSel = useRef({}); liveSel.current = { pins, stems, hotkeys };
  const pointerInside = () => {
    const el = document.elementFromPoint(mouseRef.current.x, mouseRef.current.y);
    return !!(el && wrapRef.current && wrapRef.current.closest('.sync-editor')?.contains(el));
  };
  useEffect(() => {
    const mv = (e) => { mouseRef.current = { x: e.clientX, y: e.clientY }; };
    const dn = (e) => {
      heldRef.current.add(e.code);
      const { pins: ps, stems: ss, hotkeys: hk } = liveSel.current;
      const t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'button'].includes(t.type)))) return;
      if (e.repeat || !pointerInside()) return;
      if (hk?.selectAll && matchesHotkey(e, hk.selectAll)) {
        e.preventDefault(); e.stopImmediatePropagation();
        selAllAt.current = Date.now();
        setSel({ stems: ss.map(x => x.beat), pins: ps.map(p => p.id) });
        return;
      }
      // Ctrl/Cmd + A then I / N (A still down, or just pressed): keep only sync points / only notes
      // (whatever modifier the Select All hotkey uses stays down, or A itself is still down)
      const recent = Date.now() - selAllAt.current < 2500;
      const narrowing = heldRef.current.has('KeyA') || (recent && (e.ctrlKey || e.metaKey || e.shiftKey));
      if (narrowing && (e.code === 'KeyI' || e.code === 'KeyN') && !e.altKey) {
        selAllAt.current = Date.now();
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.code === 'KeyI') setSel({ stems: [], pins: ps.map(p => p.id) });
        else setSel({ stems: ss.map(x => x.beat), pins: [] });
      }
    };
    const up = (e) => { heldRef.current.delete(e.code); };
    const off = () => { heldRef.current.clear(); };
    window.addEventListener('mousemove', mv); window.addEventListener('keydown', dn, true);
    window.addEventListener('keyup', up); window.addEventListener('blur', off);
    return () => { window.removeEventListener('mousemove', mv); window.removeEventListener('keydown', dn, true); window.removeEventListener('keyup', up); window.removeEventListener('blur', off); };
  }, []);
  // Shift + Space (play from the pointer) asks where the pointer is on the timeline
  useEffect(() => {
    if (!pointerBeatRef) return undefined;
    pointerBeatRef.current = (clientX) => {
      if (!canvasRef.current) return null;
      const lx = clientX - canvasRef.current.getBoundingClientRect().left;
      return Math.max(0, view.t0 + lx / view.pps);
    };
    return () => { pointerBeatRef.current = null; };
  }, [pointerBeatRef, view]);

  // hit testing
  const hitAt = (x, y) => {
    // the handle above the rulers
    if (y != null && y < TOP_H) {
      const hitPin = pins.map(p => ({ p, d: Math.abs(tx(pinTime(p)) - x) })).filter(o => o.d <= HANDLE / 2 + 2).sort((a, b) => a.d - b.d)[0];
      if (hitPin) return { kind: 'pin', id: hitPin.p.id, beat: hitPin.p.beat, time: hitPin.p.time };
      return null;
    }
    // A sync line can be grabbed anywhere along it (no handle needed). Where its line crosses a note's own
    // stem (the notation), the nearer of the two wins; elsewhere the line does.
    let stemZ = null, dZ = HIT, stemAny = null, dA = HIT, pinL = null, dP = HIT;
    stems.forEach((s0) => {
      const d = Math.abs(tx(s0.time) - x);
      const item = { kind: 'stem', beat: s0.beat, time: s0.time };
      if (d < dA) { dA = d; stemAny = item; }
      const z = stemBoxRef.current.find(b => Math.abs(b.beat - s0.beat) < 1e-6);
      if (y != null && z && y >= z.top - 6 && y <= z.bottom + 8 && d < dZ) { dZ = d; stemZ = item; }
    });
    pins.forEach((p) => { const d = Math.abs(tx(pinTime(p)) - x); if (d < dP) { dP = d; pinL = { kind: 'pin', id: p.id, beat: p.beat, time: p.time }; } });
    if (stemZ && (!pinL || dZ <= dP)) return stemZ;
    return pinL || stemAny;
  };
  const localX = (e) => e.clientX - canvasRef.current.getBoundingClientRect().left;
  const localY = (e) => e.clientY - canvasRef.current.getBoundingClientRect().top;

  const onDown = (e) => {
    if (!audio) return;
    const x = localX(e);
    const hit = hitAt(x, localY(e));
    if (e.button === 2) {
      if (hit?.kind === 'pin') {
        e.preventDefault();
        // right-clicking one of several selected sync points removes them all
        const many = sel.pins.length > 1 && sel.pins.includes(hit.id) ? sel.pins : [hit.id];
        many.forEach(id => onRemovePin(audio.id, id));
        setSel(sv => ({ ...sv, pins: sv.pins.filter(id => !many.includes(id)) }));
      }
      return;
    }
    if (e.button !== 0) return;
    // Alt + Space + drag (as in the piano roll): the playhead keeps its place on screen and the timeline pans
    // under it; the recording is heard at the playhead the whole time.
    if (e.altKey && spaceHeld.current && !playing) {
      e.preventDefault();
      if (buffer) prepareScrub(buffer);
      const maxT0 = Math.max(0, bMax - 1);
      let t0 = view.t0;
      let hx = (headBeat - t0) * view.pps;
      if (hx < 8 || hx > size.w - 8) { t0 = Math.max(0, headBeat - (size.w / 2) / view.pps); hx = (headBeat - t0) * view.pps; }
      const startT0 = t0, startX = e.clientX;
      const go = (cx) => {
        const nt0 = Math.max(0, Math.min(maxT0, startT0 - (cx - startX) / view.pps));
        const beat = Math.max(0, nt0 + hx / view.pps);
        setView((v) => ({ ...v, t0: nt0 }));
        onSelectBeat(beat);
        if (buffer) {
          const t = beatTime(beat);
          scrubTarget(buffer, t >= tMin && t <= tMax ? t : null, audio.volume ?? 1);
        }
      };
      go(e.clientX);
      const mv = (ev) => go(ev.clientX);
      const up = () => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
        if (buffer) { scrubHold(buffer, false); scrubStop(buffer); }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }
    // The ruler sets the loop region: drag an edge, or drag across empty ruler to draw a new one
    // (grid-snapped; Alt for free). A plain click there places the playhead.
    if (localY(e) < HEAD_H && !(hit?.kind === 'pin' && localY(e) < TOP_H) && setLoopStart && setLoopEnd) {
      e.preventDefault();
      const hasRegion = loopEnd > loopStart && (loop || loopStart > 0);
      const lxA = tx(beatTime(loopStart)), lxB = tx(beatTime(loopEnd));
      let mode = 'new';
      if (hasRegion && Math.abs(x - lxA) < 7) mode = 'left';
      else if (hasRegion && Math.abs(x - lxB) < 7) mode = 'right';
      else if (hasRegion && localY(e) >= TOP_H + ROW_H && x > lxA && x < lxB) mode = 'move';
      const x0 = e.clientX;
      const startBeat = Math.max(0, timeBeat(xt(x)));
      const ls0 = loopStart, le0 = loopEnd;
      let moved = false;
      const snapB = (b, alt) => (alt ? b : Math.round(b));
      const mv = (ev) => {
        if (!moved && Math.abs(ev.clientX - x0) < 4) return;
        moved = true;
        const lx = ev.clientX - canvasRef.current.getBoundingClientRect().left;
        const b = Math.max(0, snapB(timeBeat(xt(lx)), ev.altKey));
        if (mode === 'left') setLoopStart(Math.min(b, loopEnd - 1));
        else if (mode === 'right') setLoopEnd(Math.max(b, loopStart + 1));
        else if (mode === 'move') {
          const len = le0 - ls0, st = Math.max(0, ls0 + (b - snapB(startBeat, ev.altKey)));
          setLoopStart(st); setLoopEnd(st + len);
        }
        else {
          const a = snapB(startBeat, ev.altKey);
          setLoopStart(Math.min(a, b)); setLoopEnd(Math.max(Math.max(a, b), Math.min(a, b) + 1));
        }
        if (setLoop) setLoop(true);
      };
      const up = () => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
        document.body.classList.remove('dock-resizing'); dragRef.current = null;
        if (!moved) onSelectBeat(startBeat);
      };
      dragRef.current = true;
      document.body.classList.add('dock-resizing');
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }
    if (!hit && e.shiftKey && !e.altKey) {
      // Shift + drag on empty space: a box that selects the sync points and note stems it covers
      // (hold I for only sync points, N for only note stems)
      e.preventDefault();
      const y0 = localY(e);
      const base = { stems: sel.stems.slice(), pins: sel.pins.slice() };
      const same = (a, b) => Math.abs(a - b) < 1e-3;
      const box = (cx, cy) => {
        const x1 = Math.min(x, cx), x2 = Math.max(x, cx), y1 = Math.min(y0, cy), y2 = Math.max(y0, cy);
        const held = heldRef.current;
        const onlyPins = held.has('KeyI') && !held.has('KeyN');
        const onlyNotes = held.has('KeyN') && !held.has('KeyI');
        const np = onlyNotes ? [] : pins.filter(p => { const px = tx(pinTime(p)); return px >= x1 - 2 && px <= x2 + 2; }).map(p => p.id);
        const ns = onlyPins ? [] : stems.filter((s0) => {
          const px = tx(s0.time);
          const z = stemBoxRef.current.find(b => Math.abs(b.beat - s0.beat) < 1e-6);
          return px >= x1 - 2 && px <= x2 + 2 && (!z || (y2 >= z.top - 6 && y1 <= z.bottom + 8));
        }).map(s0 => s0.beat);
        setSel({ pins: [...new Set([...base.pins, ...np])], stems: [...base.stems, ...ns.filter(b => !base.stems.some(q => same(q, b)))] });
        setMq({ x1, y1, x2, y2 });
      };
      const mv2 = (ev) => {
        const r = canvasRef.current.getBoundingClientRect();
        box(ev.clientX - r.left, ev.clientY - r.top);
      };
      const up2 = () => {
        window.removeEventListener('pointermove', mv2); window.removeEventListener('pointerup', up2);
        document.body.classList.remove('dock-resizing'); dragRef.current = null; setMq(null);
      };
      dragRef.current = true;
      document.body.classList.add('dock-resizing');
      window.addEventListener('pointermove', mv2);
      window.addEventListener('pointerup', up2);
      return;
    }
    if (!hit) {
      // Alt (also Alt+Space / Alt+Shift) = hear-only scrubbing: the recording sounds under the pointer
      // but the playhead stays where it is, also on release.
      const hearOnly = e.altKey;
      if (!e.shiftKey && (sel.stems.length || sel.pins.length)) setSel({ stems: [], pins: [] });
      if (!hearOnly) onSelectBeat(Math.max(0, timeBeat(xt(x))));
      if (playing || !buffer) return;
      // drag to scrub: the recording is heard under the pointer, tape style
      e.preventDefault();
      prepareScrub(buffer);
      const hear = (cx) => {
        const t = xt(cx - canvasRef.current.getBoundingClientRect().left);
        scrubTarget(buffer, t >= tMin && t <= tMax ? t : null, audio.volume ?? 1);
        return t;
      };
      hear(e.clientX);
      const x0s = e.clientX;
      let dragged = false;
      const sm = (ev) => {
        if (!dragged && Math.abs(ev.clientX - x0s) < 3) return;
        dragged = true;
        const t = hear(ev.clientX);
        if (!hearOnly) onSelectBeat(Math.max(0, timeBeat(t)));
      };
      const su = () => {
        window.removeEventListener('pointermove', sm); window.removeEventListener('pointerup', su);
        scrubHold(buffer, false); scrubStop(buffer);
      };
      window.addEventListener('pointermove', sm);
      window.addEventListener('pointerup', su);
      return;
    }
    // A pin is dragged by the beat it pins (its file beat plus the file origin); a stem moves only its
    // notes. Nothing moves until the pointer travels a few pixels: a plain click puts the playhead there.
    // Shift-click adds to / removes from the selection; dragging a selected item moves the whole selection.
    const isStem = hit.kind === 'stem';
    const beat = isStem ? hit.beat : (anchor ?? 0) + hit.beat;
    e.preventDefault();
    const stemIn = (list, b) => list.some(x => Math.abs(x - b) < 1e-3);
    const wasSel = isStem ? stemIn(sel.stems, hit.beat) : sel.pins.includes(hit.id);
    let group;
    if (e.shiftKey || wasSel) {
      group = sel;
      if (!wasSel) { group = isStem ? { ...sel, stems: [...sel.stems, hit.beat] } : { ...sel, pins: [...sel.pins, hit.id] }; setSel(group); }
    } else {
      group = isStem ? { stems: [hit.beat], pins: [] } : { stems: [], pins: [hit.id] };
      if (sel.stems.length || sel.pins.length) setSel({ stems: [], pins: [] });
    }
    const multi = group.stems.length + group.pins.length > 1;
    const x0 = e.clientX;
    let started = false, travelled = false;
    const ids = pairedTracks.map(t => t.id);
    const pinStarts = group.pins.map(id => { const p = pins.find(q => q.id === id); return p ? { id, beat: (anchor ?? 0) + p.beat } : null; }).filter(Boolean);
    const stemStarts = group.stems.slice();
    // magnetic grid: lands exactly on a beat when within a few pixels of one, free anywhere else (Alt = never snap)
    const mag = (b, alt) => { const r = Math.round(b); return !alt && Math.abs(b - r) * view.pps <= 9 ? r : b; };
    let applied = 0; // how far (in beats) the group has been moved so far
    const move = (ev) => {
      if (!started && Math.abs(ev.clientX - x0) < 4) return;
      travelled = true;
      const lx = ev.clientX - canvasRef.current.getBoundingClientRect().left;
      // The line follows the pointer anywhere and clicks onto a beat when close (Alt = no snapping); the
      // sound under it stays put, so the recording stretches or squeezes against the grid.
      const raw = view.t0 + lx / view.pps;
      if (!isStem && !multi && (ev.ctrlKey || ev.metaKey)) {
        // Ctrl/⌘: the pin stays on its grid beat and the recording slides under it; the sound that was
        // under the pointer when the drag began ends up on the line (stretching its neighbours).
        const ok2 = onMovePinTime(audio.id, hit.id, beatTime(raw), started ? 'move' : 'start');
        if (ok2 === false && !started) { cleanup(); return; }
        started = true;
        return;
      }
      const primaryTo = isStem ? Math.max(0, timeBeat(Math.max(0, xt(lx)))) : Math.max(0, mag(raw, ev.altKey));
      let delta = primaryTo - beat;
      // never push a selected stem before the start
      if (stemStarts.length) delta = Math.max(delta, -Math.min(...stemStarts));
      let phase = started ? 'move' : 'start';
      if (pinStarts.length) {
        const order = [...pinStarts].sort((p, q) => (delta >= applied ? q.beat - p.beat : p.beat - q.beat));
        for (const p of order) {
          const target = Math.max(0, p.id === hit.id ? p.beat + delta : mag(p.beat + delta, ev.altKey));
          const ok = onMovePin(audio.id, p.id, target, phase);
          if (ok === false && !started) { cleanup(); return; } // refused: leave the playhead alone
          phase = 'move';
        }
      }
      if (stemStarts.length && onMoveStems) onMoveStems(ids, stemStarts.map(b => b + applied), delta - applied, phase);
      applied = delta;
      started = true;
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', cleanup);
      document.body.classList.remove('dock-resizing'); dragRef.current = null; setDragPins([]);
      // the stems moved: a kept selection moves with them
      if (applied && group.stems.length && (e.shiftKey || wasSel)) setSel({ pins: group.pins, stems: group.stems.map(b => b + applied) });
      if (!started && !travelled) {
        if (e.shiftKey) { if (wasSel) setSel(sv => (isStem ? { ...sv, stems: sv.stems.filter(b => Math.abs(b - hit.beat) >= 1e-3) } : { ...sv, pins: sv.pins.filter(id => id !== hit.id) })); }
        else onSelectBeat(Math.max(0, isStem ? hit.beat : timeBeat(hit.time)));
      }
    };
    dragRef.current = true;
    if (!isStem) setDragPins([...new Set([...group.pins, hit.id])]);
    document.body.classList.add('dock-resizing');
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', cleanup);
  };

  const onMove = (e) => {
    if (dragRef.current) return;
    const h = hitAt(localX(e), localY(e));
    setHover(prev => (prev?.kind === h?.kind && prev?.id === h?.id && prev?.beat === h?.beat ? prev : h));
  };

  const onWheel = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const x = localX(e);
    if (e.ctrlKey || e.metaKey) {
      const f = Math.exp(-e.deltaY * 0.01);
      setView((v) => {
        const pps = Math.min(600, Math.max(0.5, v.pps * f));
        const b = v.t0 + x / v.pps;
        return { pps, t0: Math.max(0, b - x / pps) };
      });
    } else {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      setView(v => ({ ...v, t0: Math.max(0, Math.min(bMax, v.t0 + dx / v.pps)) }));
    }
  };
  // non-passive wheel so the page does not scroll
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    cv.addEventListener('wheel', onWheel, { passive: false });
    return () => cv.removeEventListener('wheel', onWheel);
  });

  const fit = () => setView({ t0: Math.max(0, bMin), pps: Math.max(0.5, (size.w - 8) / Math.max(1, bMax - bMin)) });

  return (
    <div className="sync-editor">
      <div className="sync-bar">
        {audioList.length > 1 ? (
          <select className="sync-select" value={audio?.id || ''} onChange={(e) => setAudioChoice(e.target.value)} title="Which recording to sync">
            {audioList.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        ) : (
          <Marquee className="sync-title">{audio ? audio.name : 'No audio track'}</Marquee>
        )}
        {audio && (
          <span className="sync-pair">
            <button className="settings-btn-sm" onClick={() => setPairOpen(o => !o)} title="Which note tracks are synced with this recording">
              Notes: {pairedTracks.length ? pairedTracks.map(t => t.name).join(', ') : 'none'} ▾
            </button>
            {pairOpen && (
              <div className="sync-pair-menu" onMouseLeave={() => setPairOpen(false)}>
                {noteTrackList.length === 0 && <span className="ub-note">No note tracks yet</span>}
                {noteTrackList.map(t => (
                  <label key={t.id}>
                    <input
                      type="checkbox" checked={pairedTracks.some(x => x.id === t.id)}
                      onChange={(e) => {
                        const cur = Array.isArray(pairedIds) && pairedIds.length ? pairedIds : pairedTracks.map(x => x.id);
                        const next = e.target.checked ? [...new Set([...cur, t.id])] : cur.filter(x => x !== t.id);
                        if (onSetAudioOptions) onSetAudioOptions(audio.id, { syncNotes: next });
                      }}
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            )}
          </span>
        )}
        <span className="sync-info">{pins.length} sync point{pins.length === 1 ? '' : 's'}</span>
        <span className="ub-spacer" />
        <button
          className="settings-btn-sm" disabled={!audio}
          onClick={() => audio && onAddAtPlayhead && onAddAtPlayhead(audio.id)}
          title="Add a sync point at the playhead (hotkey: I)"
        >+ Sync point <kbd className="sync-kbd">I</kbd></button>
        <button
          className="settings-btn-sm" disabled={!audio || !onAutoSync}
          onClick={() => audio && onAutoSync(audio.id)}
          title="Detect the beats in this recording and put sync points on the bar lines, so the grid follows the song (replaces existing ones; Ctrl+Z undoes)"
        >Auto sync</button>
        {audio && pins.length > 0 && onClearSync && (
          <button className="settings-btn-sm" onClick={() => onClearSync(audio.id)} title="Remove all sync points from this recording">Clear sync ({allPins.length})</button>
        )}
        {audio && onSetAudioOptions && (
          <button
            className={`settings-btn-sm${audio.followTempo ? ' active' : ''}`}
            onClick={() => onSetAudioOptions(audio.id, { followTempo: !audio.followTempo })}
            title={audio.followTempo ? 'Matching tempo: the BPM moves the grid and the song keeps its own speed. Click to lock.' : 'Match tempo: change the BPM until the song lines up with the grid (the song keeps its own speed).'}
          >{audio.followTempo ? 'Matching tempo' : 'Match tempo'}</button>
        )}
        {audio?.followTempo && onDetectTempo && (
          <button className="settings-btn-sm" onClick={() => onDetectTempo(audio.id)} title="Detect the song's tempo and put its first beat on the grid">Detect tempo</button>
        )}
        <button className="settings-btn-sm" onClick={fit} title="Fit the whole recording">Fit</button>
        <button className={`settings-btn-sm sync-help-btn${helpOpen ? ' active' : ''}`} onClick={() => setHelpOpen(o => !o)} title="How the sync editor works" aria-label="Help">?</button>
      </div>
      {helpOpen && (
        <div className="sync-help" onMouseDown={(e) => e.stopPropagation()}>
          <button className="sync-help-x" onClick={() => setHelpOpen(false)} aria-label="Close help">×</button>
          <h4>How the sync editor works</h4>
          <p>Sync points tie a moment in the recording to a place on the bar grid, so the grid follows the song. Stems are the vertical markers for your notes; the lines with a small square handle on top are sync points.</p>
          <h5>Sync points</h5>
          <ul>
            <li><b>+ Sync point</b> (<kbd>I</kbd>) pins the playhead. <b>Auto sync</b> detects the beats and pins the bar lines (replaces existing ones; Ctrl+Z undoes). <b>Clear sync</b> removes them all.</li>
            <li>Drag a sync line (or its handle above the rulers) to a measure: it can go anywhere, and clicks onto a beat when it gets close (hold <kbd>Alt</kbd> to turn that off) and the recording stretches or squeezes to match.</li>
            <li>Hold <kbd>Ctrl/⌘</kbd> while dragging a single sync point to keep it on its beat and slide the recording under it instead: drag to the transient that should land on the line.</li>
            <li>Right-click a sync line to remove it (right-clicking one of several selected removes them all).</li>
          </ul>
          <h5>Notes and selection</h5>
          <ul>
            <li>Drag a stem to move its notes in time.</li>
            <li><kbd>Shift</kbd>-click stems and sync points (lines or handles) to select several (the line and handle light up in the accent colour); drag any selected one to move them all.</li>
            <li><kbd>Delete</kbd> / <kbd>Backspace</kbd> removes the selected sync points and the notes behind selected stems. The Clear Selection hotkey, or clicking empty space, deselects.</li>
            <li><b>Notes: …</b> chooses which note tracks are synced with this recording.</li>
          </ul>
          <h5>Playhead, scrubbing and loop</h5>
          <ul>
            <li>Click empty space to place the playhead; drag to scrub, hearing the recording under the pointer. Hold <kbd>Alt</kbd> to listen without moving the playhead.</li>
            <li><kbd>Alt</kbd> + <kbd>Space</kbd> + drag pans the timeline under the playhead while you hear the recording.</li>
            <li>On the ruler (top strip), drag across empty space to set the loop region (grid-snapped, <kbd>Alt</kbd> for free). The loop bar sits in the measure-number row: drag its ends to resize it, or drag its body to move it. The loop switches on by itself. A plain click there places the playhead.</li>
          </ul>
          <h5>View and tempo</h5>
          <ul>
            <li>Scroll to pan, <kbd>Ctrl/⌘</kbd>+scroll to zoom, <b>Fit</b> shows the whole recording.</li>
            <li><b>Match tempo</b> lets the BPM move the grid while the song keeps its own speed; <b>Detect tempo</b> finds the song's tempo and puts its first beat on the grid.</li>
          </ul>
        </div>
      )}
      <div className="sync-canvas-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          style={{ width: size.w, height: size.h, cursor: hover ? 'ew-resize' : 'crosshair' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerLeave={() => !dragRef.current && setHover(null)}
          onContextMenu={(e) => e.preventDefault()}
        />
        {mq && <div style={{ position: 'absolute', left: mq.x1, top: mq.y1, width: mq.x2 - mq.x1, height: mq.y2 - mq.y1, border: '1px solid var(--accent)', background: 'var(--accent-soft)', pointerEvents: 'none', zIndex: 5 }} />}
      </div>
    </div>
  );
}
