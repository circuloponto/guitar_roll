// Note names on screen: sharps (C#, D#...) or flats (Db, Eb...). Internally everything stays sharp (colour schemes and
// templates are keyed by the sharp names); only what is shown changes.
const FLAT = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' };
let useFlats = (() => { try { return localStorage.getItem('guitar-roll-flat-names') === 'true'; } catch { return false; } })();
export const getUseFlats = () => useFlats;
export function setUseFlats(v) {
  useFlats = !!v;
  try { localStorage.setItem('guitar-roll-flat-names', String(useFlats)); } catch { /* ignore */ }
}
// 'C#4' -> 'Db4' (when flats are on); 'C#' -> 'Db'
export function displayName(name) {
  if (!useFlats || !name) return name;
  const m = /^([A-G]#)(.*)$/.exec(name);
  return m ? FLAT[m[1]] + m[2] : name;
}
