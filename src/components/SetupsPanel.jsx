import { useState } from 'react';
import { createPortal } from 'react-dom';
import TuningEditor, { MiniFretboard } from './TuningEditor';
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

// Set-ups: a simple summary of the fretboard in use, a drop-down to switch, and a pop-up to add or edit a set-up.
export default function SetupsPanel({ tuning, shape, onSetupChange }) {
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState(null); // { id?, name, tuning, frets, dots, doubles }
  void version;
  const setups = listSetups();
  const current = { tuning, frets: shape.frets, dots: shape.dots, doubles: shape.doubles };
  const match = setups.find(s => sameSetup(s, current));
  const use = (s) => onSetupChange({ tuning: s.tuning.slice(), frets: s.frets, dots: s.dots.slice(), doubles: s.doubles.slice() }, s.tuning.length - tuning.length);
  const label = (s) => `${s.name} (${letters(s.tuning)})`;
  const copyOf = (s, withId) => ({ ...(withId && s.id && !s.builtin ? { id: s.id } : {}), name: s.name || '', tuning: s.tuning.slice(), frets: s.frets, dots: s.dots.slice(), doubles: s.doubles.slice() });

  const startNew = () => { const d = defaultDots(24); setDraft({ name: '', tuning: [40, 45, 50, 55, 59, 64], frets: 24, dots: d.dots, doubles: d.doubles }); };
  const startEdit = () => setDraft(copyOf({ ...current, name: match ? match.name : '', id: match?.id, builtin: match?.builtin }, true));
  const saveDraft = () => { const entry = saveSetup(draft); setVersion(v => v + 1); setDraft(null); use(entry); };
  const remove = () => {
    if (!draft.id || !window.confirm(`Delete the set-up "${draft.name}"?`)) return;
    deleteSetup(draft.id); setVersion(v => v + 1); setDraft(null);
  };

  return (
    <div className="setups">
      <div className="setup-summary">
        <div className="setup-summary-name">{match ? match.name : 'Custom set-up'}</div>
        <MiniFretboard tuning={tuning} />
        <div className="setup-summary-meta">{shape.frets} frets</div>
      </div>

      <div className="setup-choose">
        <select className="duration-select" value={match ? match.id : 'custom'} onChange={(e) => { const s = setups.find(x => x.id === e.target.value); if (s) use(s); }} aria-label="Choose set-up">
          {!match && <option value="custom">Custom set-up ({letters(tuning)})</option>}
          {setups.map(s => <option key={s.id} value={s.id}>{label(s)}</option>)}
        </select>
        <button className="settings-btn" onClick={startEdit} title="Change the tuning, strings, frets and inlay dots">Edit</button>
        <button className="settings-btn" onClick={startNew}>+ Add set-up</button>
      </div>

      {draft && createPortal(
        <div className="setup-overlay" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => { if (e.target === e.currentTarget) setDraft(null); }}>
          <div className="setup-dialog" role="dialog" aria-label={draft.id ? 'Edit set-up' : 'New set-up'}>
            <div className="setups-title" style={{ fontSize: 14 }}>{draft.id ? 'Edit set-up' : 'New set-up'}</div>
            <input className="settings-input" placeholder="Name, e.g. My 7 string" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} spellCheck={false} autoFocus />
            <TuningEditor tuning={draft.tuning} onChange={(t) => setDraft({ ...draft, tuning: t })} />
            <ShapeEditor frets={draft.frets} dots={draft.dots} doubles={draft.doubles} onChange={(frets, dots, doubles) => setDraft({ ...draft, frets, dots, doubles })} />
            <div className="tuning-btns setup-dialog-btns">
              <button className="settings-btn setup-primary" onClick={saveDraft} title="Save this set-up and use it now">Save &amp; use</button>
              <button className="settings-btn" onClick={() => setDraft(null)}>Cancel</button>
              {draft.id && <button className="settings-btn" style={{ marginLeft: 'auto' }} onClick={remove}>Delete</button>}
            </div>
          </div>
        </div>, document.body)}
    </div>
  );
}
