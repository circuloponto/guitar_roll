import { NUM_STRINGS, NUM_FRETS, FRET_DOTS, DOUBLE_DOTS, setNumStrings, setFretboardShape } from './constants';

// Open string MIDI values: E2=40, A2=45, D3=50, G3=55, B3=59, E4=64
let TOTAL_FRETS = NUM_FRETS + 1; // 0..NUM_FRETS
let MAX_POSITION = Math.max(0, NUM_FRETS - 4);
export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64];
// Mutated in place when the tuning changes, so every importer sees the current strings.
export const OPEN_STRING_MIDI = (() => {
  try {
    const t = JSON.parse(localStorage.getItem('guitar-roll-tuning'));
    if (Array.isArray(t) && t.length >= 1 && t.length <= 12 && t.every(v => Number.isInteger(v) && v >= 12 && v <= 96)) return t.slice();
  } catch { /* ignore */ }
  return STANDARD_TUNING.slice();
})();
setNumStrings(OPEN_STRING_MIDI.length);
// Standard inlay dots for a neck of this length: 3 5 7 9, double at 12, and the same again every octave.
export function defaultDots(frets) {
  const dots = [], doubles = [];
  for (let oct = 0; oct * 12 < frets; oct++) {
    [3, 5, 7, 9, 12].forEach((d) => { const f = oct * 12 + d; if (f <= frets) { dots.push(f); if (d === 12) doubles.push(f); } });
  }
  return { dots, doubles };
}
// Saved fretboard shape (the app default; projects carry their own)
(() => {
  try {
    const sh = JSON.parse(localStorage.getItem('guitar-roll-fretboard'));
    if (sh && Number.isInteger(sh.frets) && sh.frets >= 5 && sh.frets <= 48 && Array.isArray(sh.dots) && Array.isArray(sh.doubles)) {
      setFretboardShape(sh.frets, sh.dots.filter(Number.isInteger), sh.doubles.filter(Number.isInteger));
      TOTAL_FRETS = NUM_FRETS + 1; MAX_POSITION = Math.max(0, NUM_FRETS - 4);
    }
  } catch { /* ignore */ }
})();
export const getFretboardShape = () => ({ frets: NUM_FRETS, dots: FRET_DOTS.slice(), doubles: DOUBLE_DOTS.slice() });
export const getTuning = () => OPEN_STRING_MIDI.slice();


import { displayName } from './noteNames';
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function getMidiNote(stringIndex, fret) {
  return OPEN_STRING_MIDI[stringIndex] + fret;
}

export function midiToNoteName(midi) {
  const note = NOTE_NAMES[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  return displayName(note + octave);
}

// Sorted list of all unique MIDI notes the strings can produce (rebuilt when the tuning changes)
export let PITCH_LIST = [];
export let TOTAL_PITCH_ROWS = 0;
const midiToRowMap = new Map();
function rebuildPitchList() {
  const all = new Set();
  for (let s = 0; s < OPEN_STRING_MIDI.length; s++) {
    for (let f = 0; f < TOTAL_FRETS; f++) all.add(getMidiNote(s, f));
  }
  PITCH_LIST = [...all].sort((a, b) => a - b);
  TOTAL_PITCH_ROWS = PITCH_LIST.length;
  midiToRowMap.clear();
  PITCH_LIST.forEach((midi, i) => midiToRowMap.set(midi, i));
}
rebuildPitchList();

// Change the number of frets and the inlay dots.
export function setFretboard(frets, dots, doubles, persist = true) {
  setFretboardShape(frets, dots, doubles);
  TOTAL_FRETS = NUM_FRETS + 1; MAX_POSITION = Math.max(0, NUM_FRETS - 4);
  rebuildPitchList();
  if (persist) { try { localStorage.setItem('guitar-roll-fretboard', JSON.stringify({ frets, dots, doubles })); } catch { /* ignore */ } }
}

// Change the tuning (MIDI numbers, lowest string first); the number of strings follows its length.
export function setTuning(next, persist = true) {
  OPEN_STRING_MIDI.splice(0, OPEN_STRING_MIDI.length, ...next);
  setNumStrings(OPEN_STRING_MIDI.length);
  rebuildPitchList();
  if (persist) { try { localStorage.setItem('guitar-roll-tuning', JSON.stringify(OPEN_STRING_MIDI)); } catch { /* ignore */ } }
}

// The main set-up's tuning (tracks without their own set-up follow it). The live OPEN_STRING_MIDI is the ACTIVE track's.
let MAIN_TUNING = OPEN_STRING_MIDI.slice();
export const setMainTuning = (t) => { MAIN_TUNING = t.slice(); };
export const trackTuning = (track) => (track && track.setup && track.setup.tuning) || MAIN_TUNING;

export function midiToPitchRow(midi) {
  return midiToRowMap.get(midi) ?? -1;
}

export function pitchRowToMidi(row) {
  return PITCH_LIST[row];
}

export function noteToPitchRow(stringIndex, fret) {
  return midiToPitchRow(getMidiNote(stringIndex, fret));
}

// All string+fret combos that produce a given MIDI note
export function pitchRowCombos(pitchRow) {
  const midi = PITCH_LIST[pitchRow];
  const combos = [];
  for (let s = 0; s < NUM_STRINGS; s++) {
    const fret = midi - OPEN_STRING_MIDI[s];
    if (fret >= 0 && fret < TOTAL_FRETS) {
      combos.push({ stringIndex: s, fret });
    }
  }
  return combos;
}

// Best string+fret for a target MIDI, preferring the given string
export function closestComboForPitch(midi, preferredStringIndex) {
  // Try preferred string first
  const fretOnPreferred = midi - OPEN_STRING_MIDI[preferredStringIndex];
  if (fretOnPreferred >= 0 && fretOnPreferred < TOTAL_FRETS) {
    return { stringIndex: preferredStringIndex, fret: fretOnPreferred };
  }
  // Otherwise find the combo with lowest fret
  let best = null;
  for (let s = 0; s < NUM_STRINGS; s++) {
    const fret = midi - OPEN_STRING_MIDI[s];
    if (fret >= 0 && fret < TOTAL_FRETS) {
      if (!best || fret < best.fret) {
        best = { stringIndex: s, fret };
      }
    }
  }
  return best;
}

/**
 * Get the best string+fret placement for a MIDI note given a guitar position.
 * Position N = frets N through N+4 are considered "in position".
 *
 * Strategy:
 * 1. Find combos whose fret falls within [position, position+4].
 *    Among those, pick the one with the lowest fret.
 * 2. If no combo is in range, adjust position so the closest combo lands on
 *    the nearest boundary of the position window:
 *    - If the closest combo's fret is below position, set position = fret
 *    - If the closest combo's fret is above position+4, set position = fret-4
 *    Clamp position to [0, MAX_POSITION].
 *
 * Returns { stringIndex, fret, position: newPosition }
 */
export function getComboForPosition(midi, position = 0) {
  const pitchRow = midiToPitchRow(midi);
  if (pitchRow < 0) return null;
  const combos = pitchRowCombos(pitchRow);
  const validCombos = combos.filter(c => c.fret >= 0 && c.fret <= NUM_FRETS);
  if (validCombos.length === 0) return null;

  const posEnd = Math.min(position + 4, NUM_FRETS);
  const inPosition = validCombos.filter(c => c.fret >= position && c.fret <= posEnd);

  if (inPosition.length > 0) {
    inPosition.sort((a, b) => a.fret - b.fret || a.stringIndex - b.stringIndex);
    return { stringIndex: inPosition[0].stringIndex, fret: inPosition[0].fret, position };
  }

  let bestCombo = null;
  let bestDist = Infinity;
  let bestNewPos = position;

  for (const c of validCombos) {
    let dist;
    let newPos;
    if (c.fret < position) {
      dist = position - c.fret;
      newPos = c.fret;
    } else {
      dist = c.fret - posEnd;
      newPos = Math.max(0, c.fret - 4);
    }
    if (dist < bestDist) {
      bestDist = dist;
      bestCombo = c;
      bestNewPos = Math.max(0, Math.min(MAX_POSITION, newPos));
    }
  }

  if (bestCombo) {
    return { stringIndex: bestCombo.stringIndex, fret: bestCombo.fret, position: bestNewPos };
  }

  const fallback = validCombos[0];
  const clampedPos = Math.max(0, Math.min(MAX_POSITION, fallback.fret));
  return { stringIndex: fallback.stringIndex, fret: fallback.fret, position: clampedPos };
}
