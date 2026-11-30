import { displayName } from '../utils/noteNames';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = (midi) => NAMES[((midi % 12) + 12) % 12];
const fullName = (midi) => `${displayName(nameOf(midi))}${Math.floor(midi / 12) - 1}`;

export const TUNING_PRESETS = [
  { id: 'standard', label: 'Standard (E A D G B E)', tuning: [40, 45, 50, 55, 59, 64] },
  { id: 'dropd', label: 'Drop D (D A D G B E)', tuning: [38, 45, 50, 55, 59, 64] },
  { id: 'dbldropd', label: 'Double Drop D (D A D G B D)', tuning: [38, 45, 50, 55, 59, 62] },
  { id: 'dadgad', label: 'DADGAD', tuning: [38, 45, 50, 55, 57, 62] },
  { id: 'opend', label: 'Open D (D A D F# A D)', tuning: [38, 45, 50, 54, 57, 62] },
  { id: 'openg', label: 'Open G (D G D G B D)', tuning: [38, 43, 50, 55, 59, 62] },
  { id: 'opene', label: 'Open E (E B E G# B E)', tuning: [40, 47, 52, 56, 59, 64] },
  { id: 'halfdown', label: 'Half step down (Eb Ab Db Gb Bb Eb)', tuning: [39, 44, 49, 54, 58, 63] },
  { id: 'wholedown', label: 'Whole step down (D G C F A D)', tuning: [38, 43, 48, 53, 57, 62] },
  { id: 'seven', label: '7-string (B E A D G B E)', tuning: [35, 40, 45, 50, 55, 59, 64] },
  { id: 'eight', label: '8-string (F# B E A D G B E)', tuning: [30, 35, 40, 45, 50, 55, 59, 64] },
  { id: 'bass4', label: 'Bass, 4 strings (E A D G)', tuning: [28, 33, 38, 43] },
  { id: 'bass5', label: 'Bass, 5 strings (B E A D G)', tuning: [23, 28, 33, 38, 43] },
];

// Compact read-only summary: note letters on top, a small 4-fret picture, "( N strings )" below.
export function MiniFretboard({ tuning }) {
  const n = tuning.length;
  const W = 200, H = 70, padX = 14, top = 6;
  const gx = (i) => (n === 1 ? W / 2 : padX + (i * (W - padX * 2)) / (n - 1));
  return (
    <div className="mini-fb">
      <div className="mini-fb-names">{tuning.map(m => displayName(nameOf(m))).join(' ')}</div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${n} strings`}>
        <rect x={padX - 8} y={top} width={W - padX * 2 + 16} height={H - top - 4} rx="3" fill="var(--ink)" stroke="var(--hairline)" />
        <rect x={padX - 8} y={top - 2} width={W - padX * 2 + 16} height="4" rx="2" fill="#d4c9a8" />
        {[1, 2, 3, 4].map(f => <line key={f} x1={padX - 8} x2={W - padX + 8} y1={top + ((H - top - 4) * f) / 4} y2={top + ((H - top - 4) * f) / 4} stroke="#555" />)}
        {tuning.map((m, i) => <line key={i} x1={gx(i)} x2={gx(i)} y1={top} y2={H - 4} stroke="#ddd" strokeWidth={Math.max(1, 2.8 - (i * 1.8) / Math.max(1, n - 1))} />)}
      </svg>
      <div className="mini-fb-count">( {n} string{n === 1 ? '' : 's'} )</div>
    </div>
  );
}

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// A small fretboard picture (4 frets) showing the strings and their tuning, with controls to change both.
export default function TuningEditor({ tuning, onChange }) {
  const n = tuning.length;
  const W = 232, H = 118, padX = 26, top = 14, bottom = 100;
  const gx = (i) => (n === 1 ? W / 2 : padX + (i * (W - padX * 2)) / (n - 1));
  const preset = TUNING_PRESETS.find(p => same(p.tuning, tuning));
  const options = [];
  for (let m = 21; m <= 88; m++) options.push(m);
  return (
    <div className="tuning-editor">
      <div className="tuning-diagram">
        <svg width={W} height={H + 30} viewBox={`0 0 ${W} ${H + 30}`} role="img" aria-label={`${n} strings`}>
          <rect x={padX - 12} y={top} width={W - padX * 2 + 24} height={bottom - top} rx="3" fill="var(--ink)" stroke="var(--hairline)" />
          <rect x={padX - 12} y={top - 2} width={W - padX * 2 + 24} height="4" rx="2" fill="#d4c9a8" />
          {[1, 2, 3, 4].map(f => <line key={f} x1={padX - 12} x2={W - padX + 12} y1={top + ((bottom - top) * f) / 4} y2={top + ((bottom - top) * f) / 4} stroke="#555" strokeWidth="1" />)}
          {tuning.map((m, i) => (
            <g key={i}>
              <line x1={gx(i)} x2={gx(i)} y1={top} y2={bottom} stroke="#ddd" strokeWidth={Math.max(1, 3.2 - (i * 2.2) / Math.max(1, n - 1))} />
              <text x={gx(i)} y={bottom + 16} textAnchor="middle" fontSize={n > 7 ? 11 : 13} fontWeight="600" fill="var(--accent-hi)">{displayName(nameOf(m))}</text>
            </g>
          ))}
        </svg>
        <div className="tuning-caption">
          <div className="tuning-names">{tuning.map(m => displayName(nameOf(m))).join(' ')}</div>
          <div className="tuning-count">( {n} string{n === 1 ? '' : 's'} )</div>
        </div>
      </div>

      <div className="tuning-controls">
        <label className="tuning-row">
          Tuning
          <select className="duration-select" value={preset ? preset.id : 'custom'}
            onChange={(e) => { const p = TUNING_PRESETS.find(x => x.id === e.target.value); if (p) onChange(p.tuning.slice(), p.tuning.length - n); }}>
            {!preset && <option value="custom">Custom</option>}
            {TUNING_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <div className="tuning-strings" title="Pick each string's open note, lowest string first">
          {tuning.map((m, i) => (
            <select key={i} className="duration-select tuning-string-select" value={m}
              onChange={(e) => { const next = tuning.slice(); next[i] = Number(e.target.value); onChange(next, 0); }}
              aria-label={`String ${i + 1}`}>
              {options.map(o => <option key={o} value={o}>{fullName(o)}</option>)}
            </select>
          ))}
        </div>
        <div className="tuning-btns">
          <button className="settings-btn" disabled={n >= 12 || tuning[0] - 5 < 21} onClick={() => onChange([tuning[0] - 5, ...tuning], 1)} title="Add a lower string (a fourth below the lowest); your notes stay on their strings">+ Low string</button>
          <button className="settings-btn" disabled={n >= 12 || tuning[n - 1] + 5 > 88} onClick={() => onChange([...tuning, tuning[n - 1] + 5], 0)} title="Add a higher string (a fourth above the highest)">+ High string</button>
          <button className="settings-btn" disabled={n <= 3} onClick={() => onChange(tuning.slice(1), -1)} title="Remove the lowest string (notes on it are removed)">− Low string</button>
          <button className="settings-btn" disabled={n <= 3} onClick={() => onChange(tuning.slice(0, -1), 0)} title="Remove the highest string (notes on it are removed)">− High string</button>
          <button className="settings-btn" disabled={!!preset && preset.id === 'standard'} onClick={() => onChange(TUNING_PRESETS[0].tuning.slice(), 6 - n)}>Standard</button>
        </div>
        <p className="settings-desc" style={{ margin: '4px 0 0' }}>Your notes keep their frets and strings, so they sound different in a new tuning, like retuning a real instrument.</p>
      </div>
    </div>
  );
}
