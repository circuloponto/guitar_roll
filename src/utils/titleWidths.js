// Maximum width (px) of the titles in each place; a longer title scrolls as ticker tape. 0 = no limit (fills the space).
// Stored as CSS variables on <html> so the stylesheet can use them.
const KEY = 'guitar-roll-title-widths';
export const TITLE_WIDTH_ITEMS = [
  { id: 'tab', label: 'Closed tracks (the small tabs)', def: 90 },
  { id: 'track', label: 'Open tracks, track name (Classic list)', def: 120 },
  { id: 'audio', label: 'Open tracks, imported audio file name (Classic list)', def: 220 },
  { id: 'arr', label: 'Track names in the Arrangement', def: 0 },
  { id: 'cab', label: 'Track titles in the Cabinet list', def: 0 },
  { id: 'sync', label: 'Audio title in the Sync editor', def: 0 },
  { id: 'project', label: 'Session title in the toolbar', def: 150 },
];
export function loadTitleWidths() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* ignore */ }
  const out = {};
  TITLE_WIDTH_ITEMS.forEach(i => { const v = Number(saved[i.id]); out[i.id] = Number.isFinite(v) && v >= 0 && v <= 1000 && saved[i.id] != null ? Math.round(v) : i.def; });
  return out;
}
export function applyTitleWidths(w = loadTitleWidths()) {
  const root = document.documentElement.style;
  TITLE_WIDTH_ITEMS.forEach(i => root.setProperty(`--tw-${i.id}`, w[i.id] > 0 ? `${w[i.id]}px` : 'none'));
}
export function saveTitleWidths(w) {
  try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* ignore */ }
  applyTitleWidths(w);
}
