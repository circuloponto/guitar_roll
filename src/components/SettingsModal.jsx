import { DEFAULT_ACCENT } from '../utils/accent';
import NumField from './NumField';
import { TITLE_WIDTH_ITEMS, loadTitleWidths, saveTitleWidths } from '../utils/titleWidths';
import SetupsPanel from './SetupsPanel';
import { getClickVolume, setClickVolume, playClickAtTime, getAudioContext } from '../utils/audio';
import { useState, useEffect } from 'react';
import ConfirmDialog from './ConfirmDialog';
import {
  listColorSchemes, saveColorScheme, deleteColorScheme,
  listSessions, saveSession, loadSession, deleteSession,
  exportToFile, importFromFile, stateToUrl, getSessionState, DOWNLOAD_HINT,
} from '../utils/storage';
import { SENSITIVITY } from '../utils/transcribe';
import { TOOLBAR_ITEMS, TOOLBAR_SIZES } from '../utils/toolbarConfig';
import { loadPianoSize, setPianoSize, PIANO_SIZES } from '../utils/pianoSize';
import { loadPlayheadMode, savePlayheadMode, PLAYHEAD_MODES } from '../utils/playheadMode';
import {
  currentLayoutBundle, applyLayoutBundle, listLayoutPresets, saveLayoutPreset, deleteLayoutPreset,
  getDefaultLayout, setDefaultLayout, clearDefaultLayout,
} from '../utils/layoutPresets';
import { exportSessionZip, importSessionFile, sessionHasAudio } from '../utils/sessionBundle';
import {
  loadHotkeys, saveHotkeys, getDefaultHotkeys, formatHotkey,
  findConflicts, EDITABLE_HOTKEYS, REFERENCE_ACTIONS,
} from '../utils/hotkeys';

// Editable hex input that allows free typing and applies on valid hex
function HexInput({ value, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => { setText(value); }, [value]);

  const apply = (v) => {
    let hex = v.trim();
    if (hex && !hex.startsWith('#')) hex = '#' + hex;
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      onChange(hex.toLowerCase());
    }
  };

  return (
    <input
      type="text"
      className="settings-hex-input"
      value={text}
      onChange={e => setText(e.target.value)}
      onBlur={() => apply(text)}
      onKeyDown={e => {
        e.stopPropagation();
        if (e.key === 'Enter') { apply(text); e.target.blur(); }
      }}
      onPaste={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
    />
  );
}

const CHROMATIC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
// Map display names to internal names used by synesthesia
const CHROMATIC_INTERNAL = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function defaultSchemeColors() {
  const colors = {};
  CHROMATIC_INTERNAL.forEach(n => { colors[n] = '#ffffff'; });
  return colors;
}

function colorsToSynesthesia(colors) {
  return Object.entries(colors)
    .filter(entry => entry[1] !== '#ffffff')
    .map(([note, color]) => ({ note, color }));
}

function getSessionSchemes(appState, savedSchemes) {
  const sessionSchemes = appState.sessionSchemes || {};
  const tracks = appState.tracks || [];
  const orderedNames = [];

  const addName = (name) => {
    if (name && !orderedNames.includes(name)) {
      orderedNames.push(name);
    }
  };

  if (appState.sessionScheme?.name) {
    addName(appState.sessionScheme.name);
  }

  tracks.forEach(track => {
    addName(track.schemeName);
  });

  Object.keys(sessionSchemes)
    .sort((a, b) => a.localeCompare(b))
    .forEach(addName);

  return orderedNames.map(name => {
    const sources = [];
    let isActive = false;

    if (appState.sessionScheme?.name === name) {
      sources.push('Global scheme');
      isActive = true;
    }

    tracks.forEach(track => {
      if (track.schemeName === name) {
        sources.push(`Track: ${track.name || track.id}`);
        isActive = true;
      }
    });

    return {
      name,
      colors: sessionSchemes[name] || savedSchemes[name] || appState.sessionScheme?.colors || {},
      sources,
      isActive,
    };
  });
}

// Metronome volume: a slider (and a number you can type); it ticks once as you change it so you can hear the level.
function MetronomeVolume() {
  const [v, setV] = useState(() => Math.round(getClickVolume() * 100));
  const last = useState({ t: 0 })[0];
  const apply = (n) => {
    setV(n); setClickVolume(n / 100);
    const now = performance.now();
    if (now - last.t > 140) { last.t = now; try { playClickAtTime(getAudioContext().currentTime + 0.01, false); } catch { /* ignore */ } }
  };
  return (
    <div className="settings-row" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 13, color: 'var(--soft)' }}>Volume</span>
      <input type="range" min={0} max={150} step={1} value={v} onChange={(e) => apply(Number(e.target.value))} style={{ width: 160 }} />
      <NumField style={{ fontSize: 12, color: 'var(--mute)', minWidth: 40 }} value={v} suffix="%" min={0} max={150} onCommit={apply} />
      <button className="settings-btn" onClick={() => apply(100)} disabled={v === 100}>Reset</button>
    </div>
  );
}

function TitleWidths() {
  const [w, setW] = useState(loadTitleWidths);
  const set = (id, n) => { const next = { ...w, [id]: n }; setW(next); saveTitleWidths(next); };
  const reset = () => { const next = {}; TITLE_WIDTH_ITEMS.forEach(i => { next[i.id] = i.def; }); setW(next); saveTitleWidths(next); };
  return (
    <>
      {TITLE_WIDTH_ITEMS.map(i => (
        <div key={i.id} className="settings-row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13, color: 'var(--soft)' }}>{i.label}</span>
          <NumField value={w[i.id]} min={0} max={1000} step={5} suffix=" px" onCommit={(n) => set(i.id, n)} style={{ minWidth: 56, fontSize: 12 }} />
        </div>
      ))}
      <div className="settings-row"><button className="settings-btn" onClick={reset}>Reset to defaults</button></div>
    </>
  );
}

export default function SettingsModal({ appState, onApplyState, onClose, onHotkeysChange, hoverPreview, onHoverPreviewChange, tupletLines, onTupletLinesChange, autoScroll, onAutoScrollChange, hoverPill, onHoverPillChange, autoSave, onAutoSaveChange, showTimelineVerticalZoomButtons, onShowTimelineVerticalZoomButtonsChange, fretboardAutoForward, onFretboardAutoForwardChange, fretboardAutoForwardExcludeAdjacent, onFretboardAutoForwardExcludeAdjacentChange, swungDisplay, onSwungDisplayChange, resetMultOnSubdiv, onResetMultOnSubdivChange, rhythmAltersSelected, onRhythmAltersSelectedChange, selectingSchemeClosesMenu, onSelectingSchemeClosesMenuChange, accent, onAccentChange, onRestoreAutosave, showSelectedOnFretboard, onShowSelectedOnFretboardChange, noteFade, onNoteFadeChange, toolbarCfg, onToolbarChange, onToolbarReset, txSettings, onTxSettingsChange, learned, onForgetLearning, onRetrain, showFretNumbers, onShowFretNumbersChange, highlightPosition, onHighlightPositionChange, trackStyle, onTrackStyleChange, tuning, onTuningChange, fretShape, onSetupChange, flatNames, onFlatNamesChange, openDots, onOpenDotsChange, openScroll, onOpenScrollChange, initialTab }) {
  // ---- saved layouts: presets listed here, a default, and export / import ----
  const [pianoSize, setPianoSizeState] = useState(loadPianoSize);
  const [playheadMode, setPlayheadModeState] = useState(loadPlayheadMode);
  const [layoutMsg, setLayoutMsg] = useState(null);
  const [layoutPasteOpen, setLayoutPasteOpen] = useState(false);
  const [layoutText, setLayoutText] = useState('');
  const [presetName, setPresetName] = useState('');
  const [presetsVersion, setPresetsVersion] = useState(0);
  useEffect(() => {
    const on = () => setPresetsVersion(v => v + 1);
    window.addEventListener('guitar-roll-presets-changed', on);
    return () => window.removeEventListener('guitar-roll-presets-changed', on);
  }, []);
  void presetsVersion;
  const presets = listLayoutPresets();
  const hasDefault = !!getDefaultLayout();
  const say = (ok, text) => setLayoutMsg({ ok, text });
  const download = (bundle, fileName) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const slug = (n) => (n || 'layout').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'layout';
  const saveCurrentAsPreset = () => {
    const e = saveLayoutPreset(presetName);
    setPresetName('');
    say(true, `Saved "${e.name}". It is listed below and in the Menu window's Layouts list.`);
  };
  // text or file content: a layout is applied and also kept in the list
  const takeLayoutText = (text, nameHint) => {
    let obj;
    try { obj = JSON.parse(text); } catch { say(false, 'That is not a layout file (it could not be read).'); return; }
    const r = applyLayoutBundle(obj);
    if (!r.ok) { say(false, r.text); return; }
    const e = saveLayoutPreset(nameHint || 'Imported layout', obj);
    say(true, `Layout applied and saved as "${e.name}".`);
  };
  const importLayoutFile = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = async () => {
      const f = input.files[0];
      if (f) takeLayoutText(await f.text(), f.name.replace(/\.json$/i, '').replace(/[-_]+/g, ' '));
    };
    input.click();
  };
  const copyCurrentLayout = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(currentLayoutBundle(), null, 2)); say(true, 'Layout copied as text.'); }
    catch { say(false, 'The browser would not let me copy. Use "Export layout…" instead.'); }
  };
  // Preferences-style layout: one tab per topic (like Ableton's Preferences).
  const [tab, setTab] = useState(() => { if (initialTab) return initialTab; try { return localStorage.getItem('guitar-roll-settings-tab') || 'look'; } catch { return 'look'; } });
  const [colorsView, setColorsView] = useState('list');   // list | edit
  const [projectView, setProjectView] = useState('main'); // main | sessions
  const selectTab = (id) => { setTab(id); try { localStorage.setItem('guitar-roll-settings-tab', id); } catch { /* ignore */ } };
  const openSchemes = () => { setTab('look'); setColorsView('list'); };
  const [editingScheme, setEditingScheme] = useState(null); // { name, originalName, colors }
  const [sessions, setSessions] = useState(listSessions);
  const [sessionName, setSessionName] = useState('');
  const [copyMsg, setCopyMsg] = useState('');
  const [exportHint, setExportHint] = useState('');
  const [confirm, setConfirm] = useState(null); // { message, onConfirm }
  const [schemeLibraryVersion, setSchemeLibraryVersion] = useState(0);
  const [nameConflict, setNameConflict] = useState(null); // { type, newName, oldName, colors }

  const refreshSessions = () => setSessions(listSessions());

  // Apply a color scheme to the app
  const applyScheme = (name, colors) => {
    onApplyState({
      synesthesia: colorsToSynesthesia(colors),
      sessionScheme: { name, colors },
    });
  };

  const normalizeSchemeColors = (colors) => (
    CHROMATIC_INTERNAL.map(name => (colors?.[name] || '#ffffff').toLowerCase()).join('|')
  );

  const findIdenticalScheme = (name, colors, schemes) => {
    const normalizedColors = normalizeSchemeColors(colors);

    return Object.entries(schemes).find(([schemeName, schemeColors]) => (
      schemeName !== name && normalizeSchemeColors(schemeColors) === normalizedColors
    ));
  };

  const showSessionNameConflict = (newName, colors, schemes) => {
    const identicalScheme = findIdenticalScheme(newName, colors, schemes);

    if (identicalScheme) {
      setNameConflict({
        type: 'session',
        newName,
        oldName: identicalScheme[0],
        colors,
      });
      openSchemes();
      return true;
    }

    return false;
  };

  const showSavedNameConflict = (newName, colors, schemes) => {
    const identicalScheme = findIdenticalScheme(newName, colors, schemes);

    if (identicalScheme) {
      setNameConflict({
        type: 'saved',
        newName,
        oldName: identicalScheme[0],
        colors,
      });
      openSchemes();
      return true;
    }

    return false;
  };

  const unapplySchemeFromSession = (name) => {
    const updates = {};

    if (appState.sessionScheme?.name === name) {
      updates.sessionScheme = null;
      updates.synesthesia = [];
    }

    if ((appState.tracks || []).some(track => track.schemeName === name)) {
      updates.tracks = (appState.tracks || []).map(track =>
        track.schemeName === name
          ? { ...track, schemeName: null }
          : track
      );
    }

    if (Object.keys(updates).length > 0) {
      onApplyState(updates);
    }
  };

  const removeSchemeFromSession = (name) => {
    const updates = {};

    if (appState.sessionScheme?.name === name) {
      updates.sessionScheme = null;
      updates.synesthesia = [];
    }

    if ((appState.tracks || []).some(track => track.schemeName === name)) {
      updates.tracks = (appState.tracks || []).map(track =>
        track.schemeName === name
          ? { ...track, schemeName: null }
          : track
      );
    }

    if (appState.sessionSchemes?.[name]) {
      updates.sessionSchemes = { ...appState.sessionSchemes };
      delete updates.sessionSchemes[name];
    }

    if (Object.keys(updates).length > 0) {
      onApplyState(updates);
    }
  };

  const deleteScheme = (name) => {
    setConfirm({
      message: `Delete color scheme "${name}"?`,
      onConfirm: () => {
        deleteColorScheme(name);
        removeSchemeFromSession(name);
        setConfirm(null);
      },
    });
  };

  const renameExistingSchemeToNewName = () => {
    if (!nameConflict) return;

    const { type, newName, oldName, colors } = nameConflict;

    if (type === 'saved') {
      saveColorScheme(newName, colors);
      deleteColorScheme(oldName);
      setSchemeLibraryVersion(version => version + 1);
    }

    const updates = {};
    const tracks = appState.tracks || [];

    if (tracks.some(track => track.schemeName === oldName || track.schemeName === newName)) {
      updates.tracks = tracks.map(track => {
        if (track.schemeName === oldName || track.schemeName === newName) {
          return { ...track, schemeName: newName };
        }
        return track;
      });
    }

    if (appState.sessionScheme?.name === oldName) {
      updates.sessionScheme = { name: newName, colors };
    }

    if (appState.sessionSchemes?.[oldName] || appState.sessionSchemes?.[newName]) {
      updates.sessionSchemes = { ...appState.sessionSchemes };
      delete updates.sessionSchemes[oldName];
      updates.sessionSchemes[newName] = colors;
    }

    if (Object.keys(updates).length > 0) {
      onApplyState(updates);
    }

    setNameConflict(null);
  };

  const useExistingSchemeName = () => {
    if (!nameConflict) return;

    if (nameConflict.type === 'saved') {
      saveColorScheme(nameConflict.oldName, nameConflict.colors);
      setSchemeLibraryVersion(version => version + 1);
    }

    setNameConflict(null);
  };

  // --- Colors tab: scheme manager / editor ---
  const renderSchemesView = () => {
    const savedSchemes = listColorSchemes();
    const sessionSchemeEntries = getSessionSchemes(appState, savedSchemes);
    const savedSchemesList = Object.entries(savedSchemes)
      .map(([name, colors]) => ({ name, colors }));

    const saveSchemeToLibrary = (scheme) => {
      if (showSavedNameConflict(scheme.name, scheme.colors, listColorSchemes())) {
        return;
      }

      saveColorScheme(scheme.name, scheme.colors);
      setSchemeLibraryVersion(version => version + 1);
    };

    function SchemePalette({ colors }) {
      return (
        <div className="scheme-colors-preview">
          {CHROMATIC_INTERNAL.map(n => (
            <div
              key={n}
              className="scheme-color-dot"
              style={{ background: colors?.[n] || '#ffffff' }}
            />
          ))}
        </div>
      );
    }

    function SchemeItem({ scheme, isActive, sources, isSessionItem }) {
      const isSavedScheme = Object.prototype.hasOwnProperty.call(savedSchemes, scheme.name);

      return (
        <div className="scheme-item">
          <div className="scheme-row">
            <span className="scheme-name">
              {scheme.name}
              {isActive && <span className="scheme-active-badge">Active</span>}
            </span>
          </div>

          <SchemePalette colors={scheme.colors} />

          {sources?.length > 0 && (
            <div className="scheme-source">
              Used by: {sources.join(', ')}
            </div>
          )}

          <div className="scheme-actions">
            {!isActive && (
              <button className="settings-btn-sm" onClick={() => applyScheme(scheme.name, scheme.colors)}>Apply</button>
            )}
            <button className="settings-btn-sm" onClick={() => {
              setEditingScheme({
                name: scheme.name,
                originalName: scheme.name,
                colors: { ...scheme.colors },
              });
              setColorsView('edit');
            }}>Edit</button>
            {isSessionItem && !isSavedScheme && (
              <button className="settings-btn-sm" onClick={() => saveSchemeToLibrary(scheme)}>
                Save
              </button>
            )}
            {isActive && (
              <button className="settings-btn-sm" onClick={() => unapplySchemeFromSession(scheme.name)}>
                Un-Apply
              </button>
            )}
            {isSessionItem ? (
              <button className="settings-btn-sm" onClick={() => removeSchemeFromSession(scheme.name)}>
                Remove
              </button>
            ) : (
              <button className="settings-btn-sm danger" onClick={() => deleteScheme(scheme.name)}>Delete</button>
            )}
          </div>
        </div>
      );
    }
    return (
      <>
          <div className="settings-section">
            <h3>Session Schemes</h3>

            <div className="schemes-list" key={schemeLibraryVersion}>
              {sessionSchemeEntries.length === 0 && (
                <p className="settings-empty">No color schemes are in this session.</p>
              )}
              {sessionSchemeEntries.map(scheme => (
                <SchemeItem
                  key={scheme.name}
                  scheme={scheme}
                  isActive={scheme.isActive}
                  sources={scheme.sources}
                  isSessionItem={true}
                />
              ))}
            </div>
          </div>

          <div className="settings-section" style={{ marginTop: 16 }}>
            <h3>Saved Color Schemes</h3>

            <div className="schemes-list" key={schemeLibraryVersion}>
              {savedSchemesList.length === 0 && (
                <p className="settings-empty">No saved color schemes.</p>
              )}
              {savedSchemesList.map(scheme => (
                <SchemeItem
                  key={scheme.name}
                  scheme={scheme}
                  isActive={false}
                  isSessionItem={false}
                />
              ))}
            </div>
          </div>

          <div className="settings-row-btns" style={{ marginTop: 12 }}>
            <button className="settings-btn" onClick={() => {
              setEditingScheme({
                name: '',
                originalName: '',
                colors: defaultSchemeColors(),
              });
              setColorsView('edit');
            }}>
              + Create Scheme
            </button>
          </div>

          <div className="settings-section" style={{ marginTop: 16 }}>
            <h3>String Colors</h3>
            {['E', 'A', 'D', 'G', 'B', 'e'].map((name, i) => (
              <div key={i} className="settings-row">
                <span className="settings-label">{name}</span>
                <input
                  type="color"
                  value={appState.stringColors[i]}
                  onChange={(e) => {
                    const next = [...appState.stringColors];
                    next[i] = e.target.value;
                    onApplyState({ stringColors: next });
                  }}
                />
                <HexInput
                  value={appState.stringColors[i]}
                  onChange={(v) => {
                    const next = [...appState.stringColors];
                    next[i] = v;
                    onApplyState({ stringColors: next });
                  }}
                />
              </div>
            ))}
          </div>
      </>
    );
  };

  const renderEditView = () => (
    <div>
      <button className="settings-link-btn" onClick={() => setColorsView('list')}>&larr; Back to Color Schemes</button>
          <h3 className="settings-subtitle">{editingScheme.originalName ? 'Edit Color Scheme' : 'New Color Scheme'}</h3>

          <div className="settings-row">
            <span className="settings-label">Name:</span>
            <input
              type="text"
              className="settings-input"
              value={editingScheme.name}
              onChange={e => setEditingScheme(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Scheme name"
            />
          </div>

          <div className="scheme-edit-grid">
            {CHROMATIC.map((displayName, i) => {
              const internalName = CHROMATIC_INTERNAL[i];
              return (
                <div key={internalName} className="settings-row">
                  <span className="settings-label" style={{ width: 30 }}>{displayName}</span>
                  <input
                    type="color"
                    value={editingScheme.colors[internalName] || '#ffffff'}
                    onChange={e => setEditingScheme(prev => ({
                      ...prev,
                      colors: { ...prev.colors, [internalName]: e.target.value }
                    }))}
                  />
                  <HexInput
                    value={editingScheme.colors[internalName] || '#ffffff'}
                    onChange={v => {
                      const n = internalName;
                      setEditingScheme(prev => ({
                        ...prev,
                        colors: { ...prev.colors, [n]: v }
                      }));
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div className="settings-row-btns" style={{ marginTop: 16 }}>
            <button className="settings-btn" onClick={() => {
              const originalName = editingScheme.originalName || '';
              const newName = editingScheme.name.trim();
              if (!newName) return;

              const colors = editingScheme.colors;
              const sessionSchemesForCheck = { ...(appState.sessionSchemes || {}) };
              if (originalName) {
                delete sessionSchemesForCheck[originalName];
              }

              if (showSessionNameConflict(newName, colors, sessionSchemesForCheck)) {
                return;
              }

              onApplyState({
                sessionSchemes: {
                  ...sessionSchemesForCheck,
                  [newName]: colors,
                },
              });
              setColorsView('list');
            }}>
              Add to Session
            </button>
            <button className="settings-btn" onClick={() => {
              const originalName = editingScheme.originalName || '';
              const newName = editingScheme.name.trim();
              if (!newName) return;

              const savedSchemesForCheck = listColorSchemes();
              if (originalName) {
                delete savedSchemesForCheck[originalName];
              }

              if (showSavedNameConflict(newName, editingScheme.colors, savedSchemesForCheck)) {
                return;
              }

              if (originalName && originalName !== newName) {
                saveColorScheme(newName, editingScheme.colors);
                deleteColorScheme(originalName);

                const updates = {};

                if (appState.sessionScheme?.name === originalName) {
                  updates.sessionScheme = {
                    name: newName,
                    colors: editingScheme.colors,
                  };
                }

                if ((appState.tracks || []).some(track => track.schemeName === originalName)) {
                  updates.tracks = (appState.tracks || []).map(track =>
                    track.schemeName === originalName
                      ? { ...track, schemeName: newName }
                      : track
                  );
                }

                if (appState.sessionSchemes?.[originalName]) {
                  updates.sessionSchemes = { ...appState.sessionSchemes };
                  delete updates.sessionSchemes[originalName];
                  updates.sessionSchemes[newName] = editingScheme.colors;
                }

                if (Object.keys(updates).length > 0) {
                  onApplyState(updates);
                }
              } else {
                saveColorScheme(newName, editingScheme.colors);
              }

              setSchemeLibraryVersion(version => version + 1);
              setColorsView('list');
            }}>
              Save Scheme
            </button>
            <button className="settings-btn" onClick={() => setColorsView('list')}>
              Cancel
            </button>
          </div>
    </div>
  );

  const renderSessionsView = () => {
    const sessionNames = Object.keys(sessions).sort((a, b) =>
      (sessions[b].savedAt || 0) - (sessions[a].savedAt || 0)
    );
    return (
      <div>
        <button className="settings-link-btn" onClick={() => setProjectView('main')}>&larr; Back to Project</button>
          <div className="settings-row" style={{ marginBottom: 12 }}>
            <input
              type="text"
              className="settings-input"
              value={sessionName}
              onChange={e => setSessionName(e.target.value)}
              placeholder="Session name"
            />
            <button className="settings-btn" onClick={() => {
              if (!sessionName.trim()) return;
              saveSession(sessionName.trim(), getSessionState(appState));
              refreshSessions();
              setSessionName('');
            }}>
              Save Current
            </button>
          </div>

          <div className="schemes-list">
            {sessionNames.length === 0 && (
              <p className="settings-empty">No saved sessions.</p>
            )}
            {sessionNames.map(name => (
              <div key={name} className="scheme-item">
                <span className="scheme-name">{name}</span>
                <span className="settings-date">
                  {sessions[name].savedAt ? new Date(sessions[name].savedAt).toLocaleDateString() : ''}
                </span>
                <span className="settings-date">{sessions[name].tracks ? sessions[name].tracks.reduce((s, t) => s + (t.notes?.length || 0), 0) : (sessions[name].notes?.length || 0)} notes</span>
                <div className="scheme-actions">
                  <button className="settings-btn-sm" onClick={() => {
                    const data = loadSession(name);
                    if (data) onApplyState(data);
                  }}>Load</button>
                  <button className="settings-btn-sm danger" onClick={() => {
                    setConfirm({
                      message: `Delete session "${name}"?`,
                      onConfirm: () => { deleteSession(name); refreshSessions(); setConfirm(null); },
                    });
                  }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
      </div>
    );
  };

  const TABS = [
    { id: 'look', label: 'Look & Feel' },
    { id: 'toolbar', label: 'Toolbar' },
    { id: 'playback', label: 'Playback' },
    { id: 'transcription', label: 'Transcription' },
    { id: 'fretboard', label: 'Fretboard' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'shortcuts', label: 'Shortcuts' },
    { id: 'project', label: 'Project' },
  ];
  const activeTab = TABS.some(t => t.id === tab) ? tab : 'look';

  let pane = null;
  if (activeTab === 'look') {
    pane = colorsView === 'edit' && editingScheme ? renderEditView() : (
      <>
          <div className="settings-section">
            <h3>Note Names</h3>
            <p className="settings-desc">Show black-key notes as sharps (C#, D#, F#...) or flats (Db, Eb, Gb...) on the fretboard, the piano roll, the timeline notes and the template roots.</p>
            <div className="settings-row">
              <select className="duration-select" value={flatNames ? 'flats' : 'sharps'} onChange={(e) => onFlatNamesChange(e.target.value === 'flats')}>
                <option value="sharps">Sharps (C#, D#, F#, G#, A#)</option>
                <option value="flats">Flats (Db, Eb, Gb, Ab, Bb)</option>
              </select>
            </div>
          </div>
          <div className="settings-section">
            <h3>Track List</h3>
            <p className="settings-desc">How the Tracks window looks. Cabinet is a minimal stack of coloured cards (title, speaker, volume); everything else is in the right-click menu. Both keep your tracks and groups as they are.</p>
            <div className="settings-row">
              <select className="duration-select" value={trackStyle || 'classic'} onChange={(e) => onTrackStyleChange(e.target.value)}>
                <option value="classic">Classic (tabs and rows)</option>
                <option value="cabinet">Cabinet (minimal cards)</option>
              </select>
            </div>
          </div>
          <div className="settings-section">
            <h3>Title Widths</h3>
            <p className="settings-desc">The longest a title may be, in pixels, in each place. A longer title scrolls as ticker tape. 0 means no limit (the title fills the space it has).</p>
            <TitleWidths />
          </div>
          <div className="settings-section">
            <h3>Accent Color</h3>
            <p className="settings-desc">Highlight color used for the play button, active tabs, selections and the loop region.</p>
            <div className="settings-row" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="color"
                value={accent || DEFAULT_ACCENT}
                onChange={(e) => onAccentChange(e.target.value)}
                style={{ width: 44, height: 28, padding: 0, border: '1px solid var(--line)', borderRadius: 4, background: 'transparent', cursor: 'pointer' }}
                aria-label="Accent color"
              />
              <span style={{ fontSize: 12, color: 'var(--mute)', fontFamily: 'var(--mono)' }}>{(accent || DEFAULT_ACCENT).toUpperCase()}</span>
              <button className="tool-btn" onClick={() => onAccentChange(DEFAULT_ACCENT)} disabled={(accent || DEFAULT_ACCENT).toLowerCase() === DEFAULT_ACCENT}>Reset</button>
            </div>
          </div>
        <div className="settings-section">
          <h3>Layout</h3>
          <p className="settings-desc">Drag a panel by its title bar to move it (drop it on the edge of another panel to dock beside it, so panels can stretch under or over each other; drop it on a panel's middle to swap; double-click a divider that two stacks share, and each pair gets its own line), and resize panels from the lines between them (the others adapt). Each panel's title bar has buttons to minimise it to a strip and to undock it into a floating window you can move and resize from any edge; double-click a title bar to minimise or restore it.</p>
          <button className="settings-btn" onClick={() => window.dispatchEvent(new Event('guitar-roll-reset-layout'))}>Reset layout</button>
          <div className="settings-row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <button className="settings-btn" onClick={() => window.dispatchEvent(new Event('guitar-roll-layout-free'))} title="Every window floats with its own edges, nothing is shared. They snap to each other; hold Alt to move freely.">Free layout (own edges per window)</button>
            <button className="settings-btn" onClick={() => window.dispatchEvent(new Event('guitar-roll-layout-tile'))} title="Back to the tiled layout (windows share dividers). Rearranges the windows into the built-in tiled layout.">Back to tiled layout</button>
          </div>
        </div>
        <div className="settings-section">
          <h3>Saved layouts</h3>
          <p className="settings-desc">Keep named layouts here (window arrangement, toolbar and track height), switch between them, or share them. The Menu window also has a Layouts list for switching quickly.</p>
          <div className="settings-row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <input className="settings-input" value={presetName} placeholder="Name for the current layout" style={{ width: 200 }}
              onChange={(e) => setPresetName(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') saveCurrentAsPreset(); }} />
            <button className="settings-btn" onClick={saveCurrentAsPreset}>Save current layout</button>
          </div>
          <div className="layout-presets">
                        {presets.map(pr => (
              <div key={pr.id} className="layout-preset-row">
                <span className="layout-preset-name">{pr.name}{pr.builtin && <small style={{ marginLeft: 8, color: 'var(--mute)' }}>built in</small>}</span>
                <button className="settings-btn-sm" onClick={() => { const r = applyLayoutBundle(pr.bundle); say(r.ok, r.ok ? `Switched to "${pr.name}".` : r.text); }}>Apply</button>
                <button className="settings-btn-sm" onClick={() => { setDefaultLayout(pr.bundle); say(true, `"${pr.name}" is now the default layout.`); }}>Make default</button>
                <button className="settings-btn-sm" onClick={() => { download(pr.bundle, `guitar-roll-${slug(pr.name)}.json`); say(true, `Saved guitar-roll-${slug(pr.name)}.json.`); }}>Export</button>
                {!pr.builtin && <button className="settings-btn-sm danger" onClick={() => deleteLayoutPreset(pr.id)}>Delete</button>}
              </div>
            ))}
          </div>
        </div>
        <div className="settings-section">
          <h3>Default layout</h3>
          <p className="settings-desc">{hasDefault ? 'Your own default layout is in use: "Reset layout" and new browsers start from it.' : 'The built-in layout is the default. Save the current one as your default and "Reset layout" and new browsers will start from it.'}</p>
          <div className="settings-row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="settings-btn" onClick={() => { setDefaultLayout(); say(true, 'The current layout is now your default.'); }}>Save current layout as default</button>
            {hasDefault && <button className="settings-btn" onClick={() => { clearDefaultLayout(); say(true, 'Back to the built-in default layout.'); }}>Use the built-in default</button>}
          </div>
        </div>
        <div className="settings-section">
          <h3>Share a layout</h3>
          <div className="settings-row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="settings-btn" onClick={() => { download(currentLayoutBundle(), 'guitar-roll-layout.json'); say(true, 'Saved guitar-roll-layout.json.'); }}>Export current layout…</button>
            <button className="settings-btn" onClick={copyCurrentLayout}>Copy as text</button>
            <button className="settings-btn" onClick={importLayoutFile}>Import layout…</button>
            <button className="settings-btn" onClick={() => setLayoutPasteOpen(o => !o)}>Paste layout text…</button>
          </div>
          {layoutPasteOpen && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <textarea
                className="settings-input" rows={5} value={layoutText} placeholder="Paste a layout here"
                onChange={(e) => setLayoutText(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
                style={{ width: '100%', fontFamily: 'var(--mono)', fontSize: 11 }}
              />
              <button className="settings-btn" style={{ alignSelf: 'flex-start' }} onClick={() => takeLayoutText(layoutText, 'Pasted layout')} disabled={!layoutText.trim()}>Apply pasted layout</button>
            </div>
          )}
          {layoutMsg && <p className="settings-desc" style={{ marginTop: 8, color: layoutMsg.ok ? 'var(--ok)' : 'var(--danger)' }}>{layoutMsg.text}</p>}
        </div>
        <h3 className="settings-subtitle" style={{ marginTop: 24 }}>Colors</h3>
        {renderSchemesView()}
        <div className="settings-section" style={{ marginTop: 16 }}>
          <h3>Instance Color Menu</h3>
          <div className="settings-row">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selectingSchemeClosesMenu ?? true}
                onChange={(e) => onSelectingSchemeClosesMenuChange(e.target.checked)}
              />
              Selecting a scheme closes the instance-color menu
            </label>
          </div>
        </div>
      </>
    );
  } else if (activeTab === 'playback') {
    pane = (<>
          <div className="settings-section">
            <h3>Metronome</h3>
            <p className="settings-desc">How loud the metronome click is. 100% is the original level; you can go up to 150%.</p>
            <MetronomeVolume />
          </div>
          <div className="settings-section">
            <h3>Playhead behaviour</h3>
            <p className="settings-desc">What the playhead does when you pause with Space and when you press Enter.</p>
            <div className="settings-checks">
              {Object.entries(PLAYHEAD_MODES).map(([key, label]) => (
                <label key={key} className="settings-check" style={{ alignItems: 'flex-start' }}>
                  <input type="radio" name="playhead-mode" checked={playheadMode === key}
                    onChange={() => { setPlayheadModeState(key); savePlayheadMode(key); }} />
                  <span>
                    <strong>{label}</strong>
                    <span className="settings-desc" style={{ display: 'block', margin: '2px 0 0' }}>
                      {key === 'checkpoint'
                        ? 'Pausing with Space sends the playhead back to where you pressed play. Enter then moves it to where the playback was when you paused; Enter again goes to the beginning.'
                        : 'Pausing with Space leaves the playhead where it stopped, and Space again carries on from there. Enter moves it to where you last pressed play; Enter again goes to the beginning.'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="settings-section">
            <h3>Hover Sound Preview</h3>
            <p className="settings-desc">Play the note under the cursor on hover.</p>
            <div className="settings-checks">
              {[
                { key: 'fretboard', label: 'Fretboard' },
                { key: 'pianoRoll', label: 'Piano Roll Keys' },
                { key: 'timelineNotes', label: 'Timeline Notes' },
              ].map(({ key, label }) => (
                <label key={key} className="settings-check">
                  <input
                    type="checkbox"
                    checked={hoverPreview[key] || false}
                    onChange={(e) => onHoverPreviewChange({ ...hoverPreview, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="settings-row" style={{ marginTop: 6 }}>
              <span style={{ fontSize: 13, color: 'var(--soft)', marginRight: 8 }}>Volume</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((hoverPreview.volume ?? 0.3) * 100)}
                onChange={(e) => onHoverPreviewChange({ ...hoverPreview, volume: Number(e.target.value) / 100 })}
                style={{ width: 120 }}
              />
              <NumField style={{ fontSize: 12, color: 'var(--mute)', marginLeft: 6 }} value={Math.round((hoverPreview.volume ?? 0.3) * 100)} suffix="%" min={0} max={100} onCommit={(n) => onHoverPreviewChange({ ...hoverPreview, volume: n / 100 })} />
            </div>
          </div>
    </>);
  } else if (activeTab === 'toolbar') {
    const cfg = toolbarCfg || { order: [], hidden: {}, size: 'normal' };
    const labelOf = (id) => TOOLBAR_ITEMS.find(i => i.id === id)?.label || id;
    const move = (from, to) => {
      if (from === to || to < 0 || to >= cfg.order.length) return;
      const order = [...cfg.order];
      const [m] = order.splice(from, 1);
      order.splice(to, 0, m);
      onToolbarChange({ order });
    };
    pane = (
      <>
        <div className="settings-section">
          <h3>Toolbar</h3>
          <p className="settings-desc">
            Choose which controls appear in the toolbar, put them in the order you like (drag a row, or use the arrows),
            and pick its size. You can also right-click the toolbar itself to switch controls on and off.
          </p>
          <div className="settings-row">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }}>
              Size
              <select className="duration-select" value={cfg.size} onChange={(e) => onToolbarChange({ size: e.target.value })}>
                {Object.entries(TOOLBAR_SIZES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <button className="settings-btn" onClick={onToolbarReset}>Reset toolbar</button>
          </div>
          <div className="toolbar-editor" style={{ marginTop: 10 }}>
            {cfg.order.map((id, idx) => (
              <div
                key={id}
                className={`toolbar-editor-row${cfg.hidden[id] ? ' off' : ''}`}
                draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(idx)); } catch { /* ignore */ } window.__tbDrag = idx; }}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                onDrop={(e) => { e.preventDefault(); const from = window.__tbDrag; window.__tbDrag = null; if (from != null) move(from, idx); }}
              >
                <span className="toolbar-editor-grip" title="Drag to reorder">⠿</span>
                <label className="toolbar-editor-name">
                  <input
                    type="checkbox"
                    checked={!cfg.hidden[id]}
                    onChange={(e) => onToolbarChange({ hidden: { ...cfg.hidden, [id]: !e.target.checked } })}
                  />
                  {labelOf(id)}
                </label>
                <button className="toolbar-editor-btn" onClick={() => move(idx, idx - 1)} disabled={idx === 0} aria-label="Move up">↑</button>
                <button className="toolbar-editor-btn" onClick={() => move(idx, idx + 1)} disabled={idx === cfg.order.length - 1} aria-label="Move down">↓</button>
              </div>
            ))}
          </div>
        </div>
      </>
    );
  } else if (activeTab === 'transcription') {
    const tx = txSettings || {};
    pane = (
      <>
        <div className="settings-section">
          <h3>Draft from audio</h3>
          <p className="settings-desc">
            Right-click an audio track and choose "Transcribe to a draft track…". The recording is
            analysed in your browser (nothing is uploaded) and the notes are put on the grid using the
            tempo map and sync points, then fingered on the fretboard. Treat it as a first draft to
            correct by ear: faint notes are the ones the model was least sure of.
          </p>
          <div className="settings-row">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }}>
              Sensitivity
              <select className="duration-select" value={tx.sensitivity} onChange={(e) => onTxSettingsChange({ sensitivity: e.target.value })}>
                {Object.entries(SENSITIVITY).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
              </select>
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }}>
              Shortest note
              <input type="range" min={30} max={250} step={10} value={tx.minNoteMs} onChange={(e) => onTxSettingsChange({ minNoteMs: Number(e.target.value) })} style={{ width: 140 }} />
              <NumField style={{ fontSize: 12, color: 'var(--mute)', minWidth: 48 }} value={tx.minNoteMs} suffix=" ms" min={30} max={250} onCommit={(n) => onTxSettingsChange({ minNoteMs: n })} />
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }} title="Notes that start within this time of each other are treated as one chord (a strum spreads over a few tens of ms)">
              Chord grouping
              <input type="range" min={0} max={120} step={5} value={tx.chordMs} onChange={(e) => onTxSettingsChange({ chordMs: Number(e.target.value) })} style={{ width: 140 }} />
              <NumField style={{ fontSize: 12, color: 'var(--mute)', minWidth: 48 }} value={tx.chordMs} suffix=" ms" min={0} max={120} onCommit={(n) => onTxSettingsChange({ chordMs: n })} />
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
              <input type="checkbox" checked={tx.harmonicFilter ?? true} onChange={(e) => onTxSettingsChange({ harmonicFilter: e.target.checked })} />
              Ignore overtones (weak notes an octave or more above a stronger note)
            </label>
          </div>
          <span className="settings-sublabel" style={{ marginTop: 12 }}>Too many bass notes?</span>
          <div className="settings-row" style={{ marginTop: 4 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }} title="Notes below this are ignored">
              Lowest note
              <select className="duration-select" value={tx.lowestMidi ?? 40} onChange={(e) => onTxSettingsChange({ lowestMidi: Number(e.target.value) })}>
                <option value={40}>E2 (open low E)</option>
                <option value={43}>G2</option>
                <option value={45}>A2 (open A string)</option>
                <option value={47}>B2</option>
                <option value={50}>D3 (open D string)</option>
                <option value={52}>E3</option>
                <option value={55}>G3 (open G string)</option>
              </select>
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }} title="Below E3 a note must be at least this strong compared with the typical note. 0 = off">
              Bass strength needed
              <input type="range" min={0} max={100} step={5} value={Math.round((tx.bassStrength ?? 0.4) * 100)} onChange={(e) => onTxSettingsChange({ bassStrength: Number(e.target.value) / 100 })} style={{ width: 140 }} />
              <NumField style={{ fontSize: 12, color: 'var(--mute)', minWidth: 48 }} value={Math.round((tx.bassStrength ?? 0.4) * 100)} suffix="%" min={0} max={100} onCommit={(n) => onTxSettingsChange({ bassStrength: n / 100 })} />
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }} title="The model sometimes adds the pitch an octave below a real note. Deliberate octave pairs of equal strength are kept either way">
              <input type="checkbox" checked={tx.octaveDownFilter ?? true} onChange={(e) => onTxSettingsChange({ octaveDownFilter: e.target.checked })} />
              Ignore a weak note an octave below a stronger one
            </label>
          </div>
          <span className="settings-sublabel" style={{ marginTop: 14 }}>Check the notes against the attacks</span>
          <div className="settings-row" style={{ marginTop: 4 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }} title="A real note starts with a pluck. The attacks are detected separately from the pitch model. Hammer-ons and slides start without one, which is why 'all notes' can remove real notes">
              Require an attack under a note
              <select className="duration-select" value={tx.attackGate ?? 'bass'} onChange={(e) => onTxSettingsChange({ attackGate: e.target.value })}>
                <option value="off">Off</option>
                <option value="bass">Low notes only (recommended)</option>
                <option value="all">All notes</option>
              </select>
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }} title="At most this many notes can start at the same attack (a guitar has six strings). The strongest are kept. Use 1 to 3 for a melody">
              Most notes per attack
              <input type="range" min={1} max={6} step={1} value={tx.maxPerAttack ?? 6} onChange={(e) => onTxSettingsChange({ maxPerAttack: Number(e.target.value) })} style={{ width: 120 }} />
              <NumField style={{ fontSize: 12, color: 'var(--mute)', minWidth: 20 }} value={tx.maxPerAttack ?? 6} min={1} max={6} onCommit={(n) => onTxSettingsChange({ maxPerAttack: n })} />
            </label>
          </div>
          <span className="settings-sublabel" style={{ marginTop: 14 }}>What it has learned from you</span>
          <p className="settings-desc" style={{ marginTop: 4 }}>
            Write a stretch of a recording by hand, then right-click the audio track and choose "Teach it from my notes…".
            It compares its own findings with yours and learns which of its notes to trust, so later drafts have fewer
            false notes. It prefers missing a note to inventing one. Everything stays in this browser.
          </p>
          <div className="settings-row">
            <span style={{ fontSize: 13, color: 'var(--soft)' }}>
              {learned
                ? `Taught with ${learned.samples} candidates (${learned.positives} real). On those it keeps ${Math.round(learned.recall * 100)}% of the real notes and ${Math.round(learned.precision * 100)}% of what it keeps is right.`
                : 'Not taught yet.'}
            </span>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
              <input type="checkbox" checked={tx.useLearned ?? true} onChange={(e) => onTxSettingsChange({ useLearned: e.target.checked })} />
              Use what it learned when transcribing
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }} title="How sure it must be before a note is kept. Higher = fewer notes, fewer mistakes">
              Aim for
              <select className="duration-select" value={tx.targetPrecision ?? 0.85} onChange={(e) => { const v = Number(e.target.value); onTxSettingsChange({ targetPrecision: v }); onRetrain(v); }}>
                <option value={0.75}>75% of its notes right (more notes)</option>
                <option value={0.85}>85% right</option>
                <option value={0.92}>92% right</option>
                <option value={0.97}>97% right (only the surest)</option>
              </select>
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }} title="Nudge how strict it is, without retraining">
              Fine tune
              <span style={{ fontSize: 11, color: 'var(--mute)' }}>more notes</span>
              <input type="range" min={-20} max={20} step={2} value={Math.round((tx.learnStrictness ?? 0) * 100)} onChange={(e) => onTxSettingsChange({ learnStrictness: Number(e.target.value) / 100 })} style={{ width: 120 }} />
              <span style={{ fontSize: 11, color: 'var(--mute)' }}>fewer notes</span>
            </label>
          </div>
          <div className="settings-row" style={{ marginTop: 8 }}>
            <button className="settings-btn" onClick={() => { if (window.confirm('Forget everything it has learned from your notes?')) onForgetLearning(); }} disabled={!learned}>Forget what it learned</button>
          </div>

          <div className="settings-row" style={{ marginTop: 14 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
              <input type="checkbox" checked={tx.heatAfter ?? true} onChange={(e) => onTxSettingsChange({ heatAfter: e.target.checked })} />
              Show the pitch heat map behind the roll after transcribing
            </label>
          </div>
        </div>
      </>
    );
  } else if (activeTab === 'fretboard') {
    pane = (<>
          <div className="settings-section">
            <h3>Fretboard</h3>
            <span className="settings-sublabel">Auto-scroll to keep frets in view</span>
            <div className="settings-checks">
              {[
                { key: 'onHover', label: 'On note hover' },
                { key: 'onInput', label: 'On note input' },
                { key: 'onPlayback', label: 'During playback' },
              ].map(({ key, label }) => (
                <label key={key} className="settings-check">
                  <input
                    type="checkbox"
                    checked={autoScroll?.[key] ?? true}
                    onChange={(e) => onAutoScrollChange({ ...autoScroll, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>
            <span className="settings-sublabel">Note marker under the cursor</span>
            <div className="settings-checks">
              {[
                { key: 'fretboard', label: 'On fretboard hover' },
                { key: 'pianoRoll', label: 'On piano roll hover' },
              ].map(({ key, label }) => (
                <label key={key} className="settings-check">
                  <input
                    type="checkbox"
                    checked={hoverPill?.[key] ?? true}
                    onChange={(e) => onHoverPillChange({ ...hoverPill, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>

            <span className="settings-sublabel">Main set-up</span>
            <p className="settings-desc">The set-up you pick here is your main one: new tracks, tabs and sessions start with it, and so do tracks that have no set-up of their own. Give a single track a different set-up in its track options.</p>
            <SetupsPanel tuning={tuning} shape={fretShape} onSetupChange={onSetupChange} />

            <span className="settings-sublabel">Display</span>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showFretNumbers ?? true}
                  onChange={(e) => onShowFretNumbersChange(e.target.checked)}
                />
                Show fret numbers
              </label>
            </div>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }} title="Light up the fret numbers of the selected position area in the accent colour">
                <input
                  type="checkbox"
                  checked={highlightPosition ?? true}
                  disabled={showFretNumbers === false}
                  onChange={(e) => onHighlightPositionChange(e.target.checked)}
                />
                Highlight the position area in the fret numbers
              </label>
            </div>

            <span className="settings-sublabel">Open strings</span>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={openDots ?? true}
                  onChange={(e) => onOpenDotsChange(e.target.checked)}
                />
                Show a note dot on open strings (off: just the string glow)
              </label>
            </div>
            <div className="settings-row" style={{ marginTop: 6 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={openScroll ?? true}
                  onChange={(e) => onOpenScrollChange(e.target.checked)}
                />
                Open strings can trigger auto-scroll
              </label>
            </div>

            <span className="settings-sublabel">Playback visuals</span>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)' }}>
                Note fade-out
                <select
                  className="duration-select"
                  value={noteFade ?? 'normal'}
                  onChange={(e) => onNoteFadeChange(e.target.value)}
                  title="How long notes take to fade on the fretboard during playback. It follows each note's length and the tempo."
                >
                  <option value="off">Off (hold until the note ends)</option>
                  <option value="short">Short</option>
                  <option value="normal">Normal</option>
                  <option value="long">Long</option>
                </select>
              </label>
            </div>

            <span className="settings-sublabel">Selection</span>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showSelectedOnFretboard ?? true}
                  onChange={(e) => onShowSelectedOnFretboardChange(e.target.checked)}
                />
                Show selected notes on the fretboard
              </label>
            </div>

            <span className="settings-sublabel">Input behavior</span>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={fretboardAutoForward ?? false}
                  onChange={(e) => onFretboardAutoForwardChange(e.target.checked)}
                />
                Auto-forward after note input / duration change
              </label>
            </div>
            <div className="settings-row" style={{ marginTop: 6 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: fretboardAutoForward ? '#ccc' : '#888', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={fretboardAutoForwardExcludeAdjacent ?? true}
                  onChange={(e) => onFretboardAutoForwardExcludeAdjacentChange(e.target.checked)}
                  disabled={!fretboardAutoForward}
                />
                Exclude adjacent mode from auto-forward
              </label>
            </div>
          </div>
    </>);
  } else if (activeTab === 'timeline') {
    pane = (<>
          <div className="settings-section">
            <h3>Piano keys</h3>
            <p className="settings-desc">The key column beside the piano roll. Make it narrower, or hide it to give the notes more room.</p>
            <div className="settings-row">
              <select className="duration-select" value={pianoSize} onChange={(e) => { setPianoSizeState(e.target.value); setPianoSize(e.target.value); }}>
                {Object.entries(PIANO_SIZES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </div>
          </div>
          <div className="settings-section">
            <h3>Tuplet Grid Lines</h3>
            <p className="settings-desc">Subdivision lines between beats in the grid.</p>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={tupletLines?.visible ?? true}
                  onChange={(e) => onTupletLinesChange({ ...tupletLines, visible: e.target.checked })}
                />
                Show subdivision lines
              </label>
            </div>
            <div className="settings-row" style={{ marginTop: 6 }}>
              <span style={{ fontSize: 13, color: 'var(--soft)', marginRight: 8 }}>Opacity</span>
              <input
                type="range"
                min={5}
                max={100}
                value={Math.round((tupletLines?.opacity ?? 0.35) * 100)}
                onChange={(e) => onTupletLinesChange({ ...tupletLines, opacity: Number(e.target.value) / 100 })}
                style={{ width: 120 }}
                disabled={!(tupletLines?.visible ?? true)}
              />
              <NumField style={{ fontSize: 12, color: 'var(--mute)', marginLeft: 6 }} value={Math.round((tupletLines?.opacity ?? 0.35) * 100)} suffix="%" min={5} max={100} disabled={!(tupletLines?.visible ?? true)} onCommit={(n) => onTupletLinesChange({ ...tupletLines, opacity: n / 100 })} />
            </div>
          </div>
          <div className="settings-section">
            <h3>Timeline</h3>
            <p className="settings-desc">On-screen controls for the timeline pane.</p>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showTimelineVerticalZoomButtons !== false}
                  onChange={(e) => onShowTimelineVerticalZoomButtonsChange(e.target.checked)}
                />
                Dock vertical zoom buttons (top-right)
              </label>
            </div>

              <div className="settings-row" style={{ marginTop: 6 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={swungDisplay ?? false}
                    onChange={(e) => onSwungDisplayChange(e.target.checked)}
                  />
                  Swung grid display
                </label>
              </div>

              <div className="settings-row" style={{ marginTop: 6 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={resetMultOnSubdiv ?? true}
                    onChange={(e) => onResetMultOnSubdivChange(e.target.checked)}
                  />
                  Changing ÷ number resets × to 1
                </label>
              </div>

              <div className="settings-row" style={{ marginTop: 6 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={rhythmAltersSelected ?? true}
                    onChange={(e) => onRhythmAltersSelectedChange(e.target.checked)}
                  />
                  Changing ÷ or × alters selected note lengths
                </label>
              </div>
          </div>
    </>);
  } else if (activeTab === 'shortcuts') {
    pane = <HotkeysPage onHotkeysChange={onHotkeysChange} />;
  } else if (activeTab === 'project') {
    pane = projectView === 'sessions' ? renderSessionsView() : (<>
          <div className="settings-section">
            <h3>Autosave</h3>
            <p className="settings-desc">Back up this session in your browser while you work.</p>
            <div className="settings-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--soft)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={autoSave ?? true}
                  onChange={(e) => onAutoSaveChange(e.target.checked)}
                />
                Autosave every 30 seconds
              </label>
            </div>
            <div className="settings-row-btns">
              <button
                className="settings-btn"
                onClick={() => {
                  if (!window.confirm('Replace the current session with the last autosave?')) return;
                  if (!onRestoreAutosave?.()) window.alert('There is no autosave yet.');
                  else onClose();
                }}
              >
                Restore last autosave
              </button>
            </div>
          </div>
          <div className="settings-section">
            <h3>Sessions</h3>
            <p className="settings-desc">Save in this browser, move between devices as files, or share as a link.</p>
            <div className="settings-row-btns">
              <button className="settings-btn" onClick={() => { refreshSessions(); setProjectView('sessions'); }}>
                Save / Load Session
              </button>
            </div>
            <div className="settings-row-btns">
              <button
                className="settings-btn"
                title="Saves the session. If it has audio tracks it saves a .zip with the audio files inside, so importing it brings back the audio and sync points."
                onClick={async () => {
                  const state = getSessionState(appState);
                  try {
                    if (sessionHasAudio(state)) {
                      const r = await exportSessionZip(state, `${appState.projectName || 'guitar-roll'}.zip`);
                      if (r.saved) {
                        setCopyMsg(`Exported with ${r.audioCount} audio file${r.audioCount === 1 ? '' : 's'}${r.missing.length ? ` (${r.missing.length} missing)` : ''}`);
                        setTimeout(() => setCopyMsg(''), 3500);
                        setExportHint(r.saved === 'download' ? DOWNLOAD_HINT : '');
                      }
                    } else {
                      const how = await exportToFile(state, `${appState.projectName || 'guitar-roll'}.json`);
                      setExportHint(how === 'download' ? DOWNLOAD_HINT : '');
                    }
                  } catch (error) {
                    console.warn('Export failed', error);
                    window.alert('Could not export: ' + (error.message || error));
                  }
                }}
              >
                Export to File
              </button>
              <button className="settings-btn" onClick={async () => {
                try {
                  const { data, audioCount } = await importSessionFile();
                  onApplyState(data);
                  if (audioCount) { setCopyMsg(`Imported with ${audioCount} audio file${audioCount > 1 ? 's' : ''}`); setTimeout(() => setCopyMsg(''), 3000); }
                } catch (error) {
                  console.warn('Import failed', error);
                  if (error && error !== 'No file') window.alert('Could not import this file: ' + (error.message || error));
                }
              }}>
                Import from File
              </button>
            </div>
            {exportHint && <p className="settings-desc" style={{ marginTop: 6 }}>{exportHint}</p>}
            <div className="settings-row-btns">
              <button className="settings-btn" onClick={() => {
                const url = stateToUrl(getSessionState(appState));
                navigator.clipboard.writeText(url);
                setCopyMsg('Link copied!');
                setTimeout(() => setCopyMsg(''), 2000);
              }}>
                Copy Share Link
              </button>
              {copyMsg && <span className="settings-copy-msg">{copyMsg}</span>}
            </div>
          </div>
    </>);
  }

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-prefs" onClick={e => e.stopPropagation()}>
        <nav className="settings-tabs" aria-label="Settings sections">
          <div className="settings-tabs-title">Settings</div>
          {TABS.map(t => (
            <button
              key={t.id}
              className={`settings-tab${activeTab === t.id ? ' active' : ''}`}
              onClick={() => selectTab(t.id)}
            >{t.label}</button>
          ))}
        </nav>
        <div className="settings-pane">
          <button className="settings-x" onClick={onClose} title="Close" aria-label="Close">&times;</button>
          <h2 className="settings-pane-title">{TABS.find(t => t.id === activeTab)?.label}</h2>
          {pane}
        </div>
      </div>
        {confirm && (
          <ConfirmDialog message={confirm.message} onConfirm={confirm.onConfirm} onCancel={() => setConfirm(null)} />
        )}
        {nameConflict && (
          <div className="confirm-overlay" onClick={() => setNameConflict(null)}>
            <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="confirm-message">
                {nameConflict.type === 'session'
                  ? `You have an identical scheme in the session already (${nameConflict.oldName}).`
                  : `You have an identical scheme in Saved already (${nameConflict.oldName}).`}
              </div>
              <div className="confirm-actions vertical">
                <button
                  className="settings-btn"
                  onClick={renameExistingSchemeToNewName}
                >
                  Rename "{nameConflict.oldName}" to "{nameConflict.newName}"
                </button>
                <button
                  className="settings-btn"
                  onClick={useExistingSchemeName}
                >
                  Rename "{nameConflict.newName}" to "{nameConflict.oldName}"
                </button>
                <button className="settings-btn" onClick={() => setNameConflict(null)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}

function HotkeysPage({ onHotkeysChange }) {
  const [hotkeys, setHotkeys] = useState(loadHotkeys);
  const [recording, setRecording] = useState(null); // hotkey id being recorded
  const [search, setSearch] = useState('');
  const qWords = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchesSearch = (...parts) => { const t = parts.filter(Boolean).join(' ').toLowerCase(); return qWords.every(w => t.includes(w)); };
  const conflicts = findConflicts(hotkeys);

  const handleRecord = (id) => {
    setRecording(id);
  };

  useEffect(() => {
    if (!recording) return;
    const handler = (e) => {
      e.preventDefault();
      e.stopPropagation();

      // Ignore lone modifier keys
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;

      const newKey = {
        ...hotkeys[recording],
        key: e.key,
        modifiers: (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) ? {
          ctrl: e.ctrlKey || e.metaKey || undefined,
          shift: e.shiftKey || undefined,
          alt: e.altKey || undefined,
        } : undefined,
      };

      const updated = { ...hotkeys, [recording]: newKey };
      setHotkeys(updated);
      saveHotkeys(updated);
      if (onHotkeysChange) onHotkeysChange(updated);
      setRecording(null);
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [recording, hotkeys, onHotkeysChange]);

  const handleReset = () => {
    const defaults = getDefaultHotkeys();
    setHotkeys(defaults);
    saveHotkeys(defaults);
    if (onHotkeysChange) onHotkeysChange(defaults);
  };

  return (
    <div>
      <div className="settings-pane-actions">
        <p className="settings-desc" style={{ margin: 0 }}>Click a key to rebind it. Hover a shortcut for details.</p>
        <button className="settings-btn" onClick={handleReset}>Reset to Defaults</button>
      </div>
      <input
        className="settings-input"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && search) { e.stopPropagation(); setSearch(''); } }}
        placeholder="Search shortcuts by name or key (e.g. “zoom”, “alt”, “ctrl + z”)…"
        spellCheck={false}
        style={{ width: '100%', boxSizing: 'border-box', margin: '8px 0' }}
      />

        {conflicts.length > 0 && (
          <div className="hotkey-conflicts">
            {conflicts.map((c, i) => (
              <div key={i} className="hotkey-conflict">
                Conflict: "{c.label1}" and "{c.label2}" share the same key
              </div>
            ))}
          </div>
        )}

        <div className="hotkeys-list">
          {EDITABLE_HOTKEYS.map(id => {
            const hk = hotkeys[id];
            if (!hk) return null;
            if (qWords.length && !matchesSearch(hk.label, hk.description, formatHotkey(hk))) return null;
            const isRecording = recording === id;
            const hasConflict = conflicts.some(c => c.id1 === id || c.id2 === id);
            return (
              <div key={id} className={`hotkey-row ${hasConflict ? 'conflict' : ''}`} title={hk.description}>
                <span className="hotkey-label">{hk.label}</span>
                <button
                  className={`hotkey-key ${isRecording ? 'recording' : ''}`}
                  onClick={() => handleRecord(id)}
                >
                  {isRecording ? 'Press a key...' : formatHotkey(hk)}
                </button>
              </div>
            );
          })}
        </div>

        {/* Non-editable shortcuts */}
        <div className="settings-group">Fixed Shortcuts</div>
        <div className="hotkeys-list">
          {[
            { label: 'Undo', display: 'Ctrl + Z' },
            { label: 'Redo', display: 'Ctrl + Y / Ctrl + Shift + Z' },
            { label: 'Copy', display: 'Ctrl + C' },
            { label: 'Paste', display: 'Ctrl + V' },
            ...(REFERENCE_ACTIONS || []),
          ].filter(a => !qWords.length || matchesSearch(a.label, a.description, a.display)).map((a, i) => (
            <div key={`ref-${i}`} className="hotkey-row" title={a.description}>
              <span className="hotkey-label">{a.label}</span>
              <span className="hotkey-key fixed">{a.display}</span>
            </div>
          ))}
        </div>

    </div>
  );
}
