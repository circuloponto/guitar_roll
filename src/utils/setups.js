// Fretboard set-ups: named tuning + number of frets + inlay dots that you can switch between.
// setup = { id, name, tuning: [midi, ...] (lowest string first), frets, dots: [fret...], doubles: [fret...] }
import { defaultDots } from './pitchMap';

const KEY = 'guitar-roll-setups';
const std = defaultDots(24);
export const BUILTIN_SETUP = { id: 'builtin-standard', name: 'Standard guitar', tuning: [40, 45, 50, 55, 59, 64], frets: 24, dots: std.dots, doubles: std.doubles, builtin: true };

const valid = (s) => s && typeof s.id === 'string' && typeof s.name === 'string' && Array.isArray(s.tuning) && s.tuning.length >= 1 && Number.isInteger(s.frets) && Array.isArray(s.dots) && Array.isArray(s.doubles);
export function listSetups() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* ignore */ }
  return [BUILTIN_SETUP, ...saved.filter(valid)];
}
const write = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list.filter(s => !s.builtin))); } catch { /* ignore */ } };
export function saveSetup(setup) {
  const list = listSetups().filter(s => !s.builtin);
  const entry = { ...setup, id: setup.id || `su-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: String(setup.name || '').trim() || 'My set-up' };
  delete entry.builtin;
  write(list.some(s => s.id === entry.id) ? list.map(s => (s.id === entry.id ? entry : s)) : [...list, entry]);
  return entry;
}
export function deleteSetup(id) { write(listSetups().filter(s => !s.builtin && s.id !== id)); }

const sameSet = (a, b) => a.length === b.length && a.every(v => b.includes(v));
export const sameSetup = (a, b) => a.tuning.length === b.tuning.length && a.tuning.every((v, i) => v === b.tuning[i])
  && a.frets === b.frets && sameSet(a.dots, b.dots) && sameSet(a.doubles, b.doubles);
