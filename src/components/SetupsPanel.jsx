import { useState } from 'react';
import TuningEditor from './TuningEditor';
import NumField from './NumField';
import { displayName } from '../utils/noteNames';
import { defaultDots } from '../utils/pitchMap';
import { listSetups, saveSetup, deleteSetup, sameSetup } from '../utils/setups';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const letters = (tuning) => tuning.map(m => displayName(NAMES[((m % 12) + 12) % 12])).join(' ');

// Number of frets and where the inlay dots are: click a fret number to cycle none / dot / double dot.
function ShapeEditor({ frets, dots, doubles, onChange }) {
  const setFrets = (n) => {
    const oldDef = defaultDots(frets);
    const wasDefault = oldDef.dots.join() === [...dots].sort((a, b) => a - b).join() && oldDef.doubles.join() === [...doubles].sort((a, b) => a - b).join();
    if (wasDefault) { const d = defaultDots(n); onChange(n, d.dots, d.doubles); }
    else onChange(n, dots.filter(f => f <= n), doubles.filter(f => f <= n));
  };
  const cycle = (f) => {
    const isD = doubles.includes(f), isS = dots.includes(f);
    if (!isS) onChange(frets, [...dots, f], doubles.filter(x => x !== f));              // none -> dot
    else if (!isD) onChange(frets, dots, [...doubles, f]);                              // dot -> double
    else onChange(frets, dots.filter(x => x !== f), doubles.filter(x => x !== f));      // double -> none
  };
  return (
    <div className="shape-editor">
      <div className="shape-row">
        <span>Frets</span>
        <button className="settings-btn" disabled={frets <= 12} onClick={() => setFrets(frets - 1)}>−</button>
        <NumField className="shape-frets" value={frets} min={12} max={36} onCommit={setFrets} />
        <button className="settings-btn" disabled={frets >= 36} onClick={() => setFrets(frets + 1)}>+</button>
        <button className="settings-btn" onClick={() => { const d = defaultDots(frets); onChange(frets, d.dots, d.doubles); }} title="Standard inlay dots for this many frets">Standard dots</button>
      </div>
      <div className="shape-dots-label">Inlay dots: click a fret to cycle none, dot, double dot</div>
      <div className="shape-chips">
        {Array.from({ length: frets }, (_, i) => i + 1).map(f => {
          const isD = doubles.includes(f), isS = dots.includes(f);
          return (
            <button key={f} className={`shape-chip${isD ? ' double' : isS ? ' single' : ''}`} onClick={() => cycle(f)} title={isD ? 'Double dot' : isS ? 'Dot' : 'No dot'}>
              <span className="shape-chip-n">{f}</span>
              <span className="shape-chip-dot">{isD ? '••' : isS ? '•' : ' '}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Set-ups: the fretboard you are using right now (edited live), and a list of saved set-ups to switch between.
export default function SetupsPanel({ tuning, shape, onSetupChange }) {
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState(null); // { id?, name, tuning, frets, dots, doubles }
  void version;
  const setups = listSetups();
  const current = { tuning, frets: shape.frets, dots: shape.dots, doubles: shape.doubles };
  const use = (s) => onSetupChange({ tuning: s.tuning.slice(), frets: s.frets, dots: s.dots.slice(), doubles: s.doubles.slice() }, s.tuning.length - tuning.length);
  const summary = (s) => `${s.tuning.length} strings · ${letters(s.tuning)} · ${s.frets} frets`;

  const startNew = () => { const d = defaultDots(24); setDraft({ name: '', tuning: [40, 45, 50, 55, 59, 64], frets: 24, dots: d.dots, doubles: d.doubles }); };
  const startEdit = (s) => setDraft({ id: s.id, name: s.name, tuning: s.tuning.slice(), frets: s.frets, dots: s.dots.slice(), doubles: s.doubles.slice() });
  const saveDraft = (andUse) => {
    const entry = saveSetup(draft);
    setVersion(v => v + 1); setDraft(null);
    if (andUse) use(entry);
  };

  return (
    <div className="setups">
      <div className="setups-current">
        <div className="setups-title">Current set-up <span className="setups-sub">(changes apply straight away)</span></div>
        <TuningEditor tuning={tuning} onChange={(t, shift) => onSetupChange({ tuning: t }, shift)} />
        <ShapeEditor frets={shape.frets} dots={shape.dots} doubles={shape.doubles} onChange={(frets, dots, doubles) => onSetupChange({ frets, dots, doubles }, 0)} />
      </div>

      <div className="setups-list-wrap">
        <div className="setups-title">My set-ups</div>
        <div className="setups-list">
          {setups.map(s => {
            const inUse = sameSetup(s, current);
            return (
              <div key={s.id} className={`setup-row${inUse ? ' in-use' : ''}`}>
                <div className="setup-info">
                  <div className="setup-name">{s.name}{inUse && <span className="setup-badge">In use</span>}</div>
                  <div className="setup-sum">{summary(s)}</div>
                </div>
                <button className="settings-btn" disabled={inUse} onClick={() => use(s)} title="Use this set-up now">Use</button>
                {!s.builtin && <button className="settings-btn" onClick={() => startEdit(s)}>Edit</button>}
                {!s.builtin && <button className="settings-btn" onClick={() => { if (window.confirm(`Delete the set-up "${s.name}"?`)) { deleteSetup(s.id); setVersion(v => v + 1); } }}>Delete</button>}
              </div>
            );
          })}
        </div>
        {!draft && (
          <div className="tuning-btns" style={{ marginTop: 8 }}>
            <button className="settings-btn" onClick={startNew}>+ New set-up</button>
            <button className="settings-btn" onClick={() => setDraft({ name: '', ...current, tuning: tuning.slice(), dots: shape.dots.slice(), doubles: shape.doubles.slice() })} title="Keep the fretboard you have now as a set-up">Save current as set-up</button>
          </div>
        )}
        {draft && (
          <div className="setup-draft">
            <div className="setups-title">{draft.id ? 'Edit set-up' : 'New set-up'}</div>
            <input className="settings-input" placeholder="Name, e.g. Drop D baritone" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} spellCheck={false} />
            <TuningEditor tuning={draft.tuning} onChange={(t) => setDraft({ ...draft, tuning: t })} />
            <ShapeEditor frets={draft.frets} dots={draft.dots} doubles={draft.doubles} onChange={(frets, dots, doubles) => setDraft({ ...draft, frets, dots, doubles })} />
            <div className="tuning-btns" style={{ marginTop: 8 }}>
              <button className="settings-btn" onClick={() => saveDraft(false)}>Save set-up</button>
              <button className="settings-btn" onClick={() => saveDraft(true)} title="Save it and switch the fretboard to it now">Save &amp; use</button>
              <button className="settings-btn" onClick={() => setDraft(null)}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
