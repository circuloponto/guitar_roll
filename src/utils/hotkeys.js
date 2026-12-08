// Default hotkey configuration
// Each entry: { id, label, description, key, modifiers? }
// modifiers: { ctrl, shift, alt } — optional

const DEFAULT_HOTKEYS = {
  freeMode: { label: 'Free Mode', description: 'Toggle free (unsnapped) mode', key: 'f' },
  durationMode: { label: 'Duration Mode', description: 'Hold to change note lengths on the fretboard', key: 'l' },
  moveMode: { label: 'Move Mode', description: 'Hold to move notes along the beats on the fretboard', key: 'm' },
  adjacentMode: { label: 'Adjacent Mode', description: 'Toggle multi-note placement on same string', key: 'a' },
  deleteNotes: { label: 'Delete Notes', description: 'Delete selected notes', key: 'Delete' },
  deleteNotesAlt: { label: 'Delete Notes (Alt)', description: 'Delete selected notes', key: 'Backspace' },
  undo: { label: 'Undo', description: 'Undo last action', key: 'z', modifiers: { ctrl: true } },
  redo: { label: 'Redo', description: 'Redo last undone action', key: 'y', modifiers: { ctrl: true } },
  redoAlt: { label: 'Redo (Alt)', description: 'Redo last undone action', key: 'z', modifiers: { ctrl: true, shift: true } },
  copy: { label: 'Copy', description: 'Copy selected notes', key: 'c', modifiers: { ctrl: true } },
  paste: { label: 'Paste', description: 'Paste notes at playhead', key: 'v', modifiers: { ctrl: true } },
  playStop: { label: 'Play / Stop', description: 'Toggle playback from playhead', key: ' ' },
  returnToStart: { label: 'Return to Start', description: 'Move playhead to beginning', key: 'Enter' },
  prevBeat: { label: 'Previous Beat', description: 'Move playhead left', key: 'ArrowLeft' },
  nextBeat: { label: 'Next Beat', description: 'Move playhead right', key: 'ArrowRight' },
  zoomIn: { label: 'Zoom In', description: 'Zoom into timeline', key: '=', modifiers: { ctrl: true } },
  zoomOut: { label: 'Zoom Out', description: 'Zoom out of timeline', key: '-', modifiers: { ctrl: true } },
  verticalZoomIn: { label: 'Vertical Zoom In', description: 'Increase timeline row height', key: '=', modifiers: { ctrl: true, shift: true } },
  verticalZoomOut: { label: 'Vertical Zoom Out', description: 'Decrease timeline row height', key: '-', modifiers: { ctrl: true, shift: true } },
  toggleGhost: { label: 'Ghost Notes', description: 'Toggle ghost (muted) on selected notes', key: 'x' },
  bendUp: { label: 'Bend Up', description: 'Increase bend on selected notes', key: 'ArrowUp', modifiers: { shift: true } },
  bendDown: { label: 'Bend Down', description: 'Decrease bend on selected notes', key: 'ArrowDown', modifiers: { shift: true } },
  toggleSlide: { label: 'Toggle Slide', description: 'Toggle slide to next note on selected', key: 's', modifiers: { shift: true } },
  addSyncPoint: { label: 'Add Sync Point', description: 'Insert a sync point at the playhead for the recording (see the Sync editor)', key: 'i' },
  loopSection: { label: 'Loop Section', description: 'Loop the section selected in the Arrangement', key: 'j' },
  soloTrack: { label: 'Solo Track', description: 'Solo the selected track (press again to unsolo)', key: 's' },
  groupTracks: { label: 'Group Tracks', description: 'Group the selected tracks (select several with Ctrl/Cmd or Shift + click)', key: 'g', modifiers: { ctrl: true } },
  ungroupTracks: { label: 'Ungroup Tracks', description: 'Take the selected tracks out of their group', key: 'g', modifiers: { ctrl: true, shift: true } },
  soloGroup: { label: 'Solo Group', description: 'Solo the group of the active track (press again to unsolo)', key: 'u' },
  muteGroup: { label: 'Mute Group', description: 'Mute or unmute the group of the active track', key: 'u', modifiers: { shift: true } },
  muteTrack: { label: 'Mute Track', description: 'Mute or unmute the selected track', key: 'm', modifiers: { shift: true } },
  prevMarker: { label: 'Previous Marker', description: 'Jump to previous marker', key: 'PageUp' },
  nextMarker: { label: 'Next Marker', description: 'Jump to next marker', key: 'PageDown' },
  voiceLeading: { label: 'Voice Leading', description: 'Open voice leading assistant for selected chords', key: 'v' },
  positionMode: { label: 'Position Mode', description: 'Set guitar position via number keys (P to enter, then type fret number)', key: 'p' },
  stringDown: { label: 'String Down', description: 'Move selected notes to a lower-pitched string (same pitch). Alt + key: move the shape (e.g. a triad) to the next string set, same quality and inversion', key: ',' },
  stringUp: { label: 'String Up', description: 'Move selected notes to a higher-pitched string (same pitch). Alt + key: move the shape (e.g. a triad) to the next string set, same quality and inversion', key: '.' },
  zoomWheel: { label: 'Zoom (Scroll)', description: 'Scroll to zoom the timeline horizontally (Cmd on Mac). A trackpad pinch does this too', key: 'Wheel', modifiers: { ctrl: true }, wheel: true },
  verticalZoomWheel: { label: 'Vertical Zoom (Scroll)', description: 'Scroll to zoom the timeline vertically (Cmd + Shift on Mac). Cmd + Shift + trackpad pinch does this too', key: 'Wheel', modifiers: { ctrl: true, shift: true }, wheel: true },
  velocityWheel: { label: 'Velocity (Scroll)', description: 'Scroll to adjust note velocity', key: 'Wheel', modifiers: { shift: true }, wheel: true },
  cheatSheet: { label: 'Cheat Sheet', description: 'Show/hide keyboard shortcuts', key: '?' },
  escape: { label: 'Escape', description: 'Cancel current mode', key: 'Escape' },
  transposeSemiDown: { label: 'Transpose Down (Semitone)', description: 'Move selected notes down one semitone', key: '-' },
  transposeSemiUp: { label: 'Transpose Up (Semitone)', description: 'Move selected notes up one semitone', key: '=' },
  transposeOctaveDown: { label: 'Transpose Down (Octave)', description: 'Move selected notes down one octave', key: '_', modifiers: { shift: true } },
  transposeOctaveUp: { label: 'Transpose Up (Octave)', description: 'Move selected notes up one octave', key: '+', modifiers: { shift: true } },
  nudgeLeft: { label: 'Move Notes Left', description: 'Move selected notes earlier by one grid step', key: 'ArrowLeft', modifiers: { alt: true } },
  nudgeRight: { label: 'Move Notes Right', description: 'Move selected notes later by one grid step', key: 'ArrowRight', modifiers: { alt: true } },
  nudgeUp: { label: 'Move Notes Up', description: 'Move selected notes up one semitone', key: 'ArrowUp', modifiers: { alt: true, shift: true } },
  nudgeDown: { label: 'Move Notes Down', description: 'Move selected notes down one semitone', key: 'ArrowDown', modifiers: { alt: true, shift: true } },
  cycleNoteUp: { label: 'Select Note Above (at playhead)', description: 'Of the notes under the playhead, select the highest; press again to step up through them', key: 'ArrowUp', modifiers: { alt: true } },
  cycleNoteDown: { label: 'Select Note Below (at playhead)', description: 'Of the notes under the playhead, select the lowest; press again to step down through them', key: 'ArrowDown', modifiers: { alt: true } },
  stretchNotes: { label: 'Stretch Selection', description: 'Grow the selection rhythmically: the shortest note grows by one rhythm step and everything else scales in proportion', key: ']', altOk: true },
  compressNotes: { label: 'Compress Selection', description: 'Shrink the selection rhythmically: the shortest note shrinks by one rhythm step and everything else scales in proportion', key: '[', altOk: true },
  cursorMode: { label: 'Cursor Mode (Hold)', description: 'Hold to move the timeline cursor without placing a note', key: 'k' },
  phantomEdit: { label: 'Edit Phantom Notes', description: 'Go in and out of editing the phantom notes of the current track', key: 'p', modifiers: { ctrl: true } },
  selectAtPlayhead: { label: 'Select Notes at Playhead', description: 'Select all notes at the current playhead position', key: 'Tab' },
  jumpPrevNote: { label: 'Jump to Previous Note', description: 'Move playhead to the previous note position', key: 'ArrowLeft', modifiers: { ctrl: true } },
  jumpNextNote: { label: 'Jump to Next Note', description: 'Move playhead to the next note position', key: 'ArrowRight', modifiers: { ctrl: true } },
  clearSelection: { label: 'Clear Selection', description: 'Clear all selected notes', key: '`' },
  selectAll: { label: 'Select All', description: 'Select all notes on the current track', key: 'a', modifiers: { ctrl: true } },
  splitNote: { label: 'Split Note', description: 'Split selected notes at the playhead', key: 'e', modifiers: { ctrl: true } },
  rhythmUnit: { label: 'Rhythm Unit', description: 'Toggle rhythmic unit (beat / bar)', key: 'b', modifiers: { shift: true } },
  instanceColor: { label: 'Instance Color', description: 'Apply Instance color to selection / set for new notes', key: 'c' },
};

// Non-editable actions shown for reference in the hotkey manager.
export const REFERENCE_ACTIONS = [
  { label: 'Set Tuplet', description: 'Set subdivision count for the current bar', display: '1–9' },
  { label: 'Brush Erase', description: 'Right-click + drag across notes to delete them', display: 'Right Click + Drag' },
  { label: 'Delete Area (Marquee Erase)', description: 'Drag a box over the notes to delete them: hold Alt and drag, or hold Shift and right-click drag (Firefox-based browsers such as Zen show their own menu for that, so use Alt)', display: 'Alt + Drag  (or Shift + Right Click + Drag)' },
  { label: 'Duplicate Notes', description: 'Alt-drag selected notes to duplicate instead of move', display: 'Alt + Drag' },
  { label: 'Play From Pointer', description: 'Start playback at the subdivision mark just before the pointer on the timeline', display: 'Shift + Space' },
  { label: 'Sound the Playhead', description: 'Hold to hear what is at the playhead (notes once, audio while held)', display: 'Alt + Space' },
  { label: 'Drag the Timeline Under the Playhead', description: 'Hold Alt + Space and drag the timeline: the playhead stays put and you keep hearing what is under it', display: 'Alt + Space + Drag' },
  { label: 'Shift-Drag Selection', description: 'Add to / remove from selection while dragging a marquee', display: 'Shift + Drag' },
];

const STORAGE_KEY = 'guitar-roll-hotkeys';

export function getDefaultHotkeys() {
  return JSON.parse(JSON.stringify(DEFAULT_HOTKEYS));
}

export function loadHotkeys() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Merge with defaults in case new hotkeys were added
      const defaults = getDefaultHotkeys();
      const m = (h) => { const x = h?.modifiers || {}; return JSON.stringify(Object.fromEntries(['ctrl', 'shift', 'alt'].filter(k => x[k]).map(k => [k, true]))); };
      // Alt+Up/Down now steps the selection through the notes at the playhead; moving notes by a semitone is Alt+Shift+Up/Down.
      if (parsed.nudgeUp && m(parsed.nudgeUp) === '{"alt":true}') parsed.nudgeUp = defaults.nudgeUp;
      if (parsed.nudgeDown && m(parsed.nudgeDown) === '{"alt":true}') parsed.nudgeDown = defaults.nudgeDown;
      // One-time swap back: Ctrl/Cmd + wheel zooms horizontally, Ctrl/Cmd + Shift + wheel vertically (only if still on the previous defaults).
      if (parsed.zoomWheel && parsed.verticalZoomWheel && m(parsed.zoomWheel) === '{"ctrl":true,"shift":true}' && m(parsed.verticalZoomWheel) === '{"ctrl":true}') {
        parsed.zoomWheel = defaults.zoomWheel; parsed.verticalZoomWheel = defaults.verticalZoomWheel;
      }
      // Drop shortcuts that no longer exist (removed features) so they don't show up or cause conflicts.
      for (const id of Object.keys(parsed)) if (!(id in defaults)) delete parsed[id];
      return { ...defaults, ...parsed };
    }
  } catch {}
  return getDefaultHotkeys();
}

export function saveHotkeys(hotkeys) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(hotkeys));
}

// Check if a key event matches a hotkey config
export function matchesHotkey(e, hotkey) {
  if (!hotkey) return false;
  const keyMatch = e.key.toLowerCase() === hotkey.key.toLowerCase() || e.key === hotkey.key;
  const ctrl = hotkey.modifiers?.ctrl || false;
  const shift = hotkey.modifiers?.shift || false;
  const alt = hotkey.modifiers?.alt || false;

  // `altOk` is for keys typed with Alt on some layouts (e.g. [ and ] are Alt+8 / Alt+9 on a
  // Portuguese keyboard, AltGr+8 / AltGr+9 on Windows): the character already says which key it is.
  const altOk = !!hotkey.altOk && e.altKey;
  return keyMatch &&
    (ctrl ? (e.ctrlKey || e.metaKey) : (altOk || !(e.ctrlKey || e.metaKey))) &&
    (shift ? e.shiftKey : !e.shiftKey) &&
    (alt ? e.altKey : (altOk || !e.altKey));
}

// Check if a wheel event matches a wheel hotkey config
export function matchesWheelHotkey(e, hotkey) {
  if (!hotkey || !hotkey.wheel) return false;
  const ctrl = hotkey.modifiers?.ctrl || false;
  const shift = hotkey.modifiers?.shift || false;
  const alt = hotkey.modifiers?.alt || false;
  return (ctrl ? (e.ctrlKey || e.metaKey) : !(e.ctrlKey || e.metaKey)) &&
    (shift ? e.shiftKey : !e.shiftKey) &&
    (alt ? e.altKey : !e.altKey);
}

// Find conflicts: returns array of { id1, id2 } pairs that share the same key+modifiers
export function findConflicts(hotkeys) {
  const entries = Object.entries(hotkeys);
  const conflicts = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const [id1, h1] = entries[i];
      const [id2, h2] = entries[j];
      if (h1.key.toLowerCase() === h2.key.toLowerCase() &&
          !!(h1.modifiers?.ctrl) === !!(h2.modifiers?.ctrl) &&
          !!(h1.modifiers?.shift) === !!(h2.modifiers?.shift) &&
          !!(h1.modifiers?.alt) === !!(h2.modifiers?.alt)) {
        conflicts.push({ id1, id2, label1: h1.label, label2: h2.label });
      }
    }
  }
  return conflicts;
}

// Format a hotkey for display
export function formatHotkey(hotkey) {
  const parts = [];
  if (hotkey.modifiers?.ctrl) parts.push('Ctrl');
  if (hotkey.modifiers?.shift) parts.push('Shift');
  if (hotkey.modifiers?.alt) parts.push('Alt');

  let keyName = hotkey.key;
  if (keyName === ' ') keyName = 'Space';
  else if (keyName === 'ArrowLeft') keyName = 'Left';
  else if (keyName === 'ArrowRight') keyName = 'Right';
  else if (keyName === 'ArrowUp') keyName = 'Up';
  else if (keyName === 'ArrowDown') keyName = 'Down';
  else if (keyName === 'Escape') keyName = 'Esc';
  else if (keyName.length === 1) keyName = keyName.toUpperCase();

  parts.push(keyName);
  return parts.join(' + ');
}

// Editable hotkey IDs (ones users can change)
export const EDITABLE_HOTKEYS = [
  'freeMode', 'durationMode', 'moveMode', 'adjacentMode',
  'deleteNotes', 'toggleGhost', 'bendUp', 'bendDown', 'toggleSlide', 'soloTrack', 'muteTrack', 'groupTracks', 'ungroupTracks', 'soloGroup', 'muteGroup', 'voiceLeading',
  'prevMarker', 'nextMarker', 'playStop', 'returnToStart', 'prevBeat', 'nextBeat',
  'jumpPrevNote', 'jumpNextNote',
  'zoomIn', 'zoomOut', 'zoomWheel', 'verticalZoomIn', 'verticalZoomOut', 'verticalZoomWheel', 'velocityWheel',
  'positionMode', 'stringDown', 'stringUp',
  'transposeSemiDown', 'transposeSemiUp', 'transposeOctaveDown', 'transposeOctaveUp', 'nudgeLeft', 'nudgeRight', 'nudgeUp', 'nudgeDown', 'cycleNoteUp', 'cycleNoteDown', 'stretchNotes', 'compressNotes', 'selectAtPlayhead',
  'clearSelection', 'selectAll', 'splitNote', 'cursorMode', 'phantomEdit', 'cheatSheet', 'escape', 'rhythmUnit', 'instanceColor',
];
