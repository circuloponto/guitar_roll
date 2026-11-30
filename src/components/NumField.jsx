import { useEffect, useRef, useState } from 'react';

// The number next to a slider: click it to type an exact value (Enter or clicking away applies it, Esc cancels).
// `value` is what is shown (e.g. 80 for 80%); `onCommit(n)` gets the typed number, clamped to min/max.
export default function NumField({ value, onCommit, min = 0, max = 100, step = 1, suffix = '', className = '', style, title, disabled = false }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const ref = useRef(null);
  const selectOnUp = useRef(true); // the first mouse-up after opening must not drop the selection
  const decimals = (String(step).split('.')[1] || '').length;
  const shown = Number.isFinite(value) ? (decimals ? Number(value).toFixed(decimals) : String(Math.round(value))) : '';

  useEffect(() => {
    if (!editing) return undefined;
    const el = ref.current;
    el?.focus(); el?.select();
    const t = setTimeout(() => { el?.focus(); el?.select(); }, 30); // again after the browser has settled the click
    return () => clearTimeout(t);
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const n = parseFloat(String(text).replace(',', '.'));
    if (!Number.isFinite(n)) return;
    let v = Math.min(max, Math.max(min, n));
    if (decimals) v = Number(v.toFixed(decimals)); else v = Math.round(v);
    if (v !== value) onCommit(v);
  };

  if (editing) {
    return (
      <input
        ref={ref} className={`num-field-input ${className}`} type="text" inputMode="decimal" value={text} spellCheck={false}
        style={{ ...style, width: Math.max(34, (String(max).length + decimals + 2) * 8), minWidth: 0 }}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onFocus={(e) => e.target.select()}
        onMouseUp={(e) => { if (selectOnUp.current) { e.preventDefault(); selectOnUp.current = false; } }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          else if (e.key === 'Escape') { e.preventDefault(); setEditing(false); }
        }}
      />
    );
  }
  return (
    <span
      className={`num-field ${className}`} style={style} role="button" tabIndex={disabled ? -1 : 0}
      title={title || 'Click to type an exact value'}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (!disabled) { selectOnUp.current = true; setText(shown); setEditing(true); } }}
      onKeyDown={(e) => { if (!disabled && (e.key === 'Enter')) { e.stopPropagation(); setText(shown); setEditing(true); } }}
    >{shown}{suffix}</span>
  );
}
