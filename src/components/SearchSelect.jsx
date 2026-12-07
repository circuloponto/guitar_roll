import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// A drop-down you can type into: click it (or just start typing while it is focused), filter the list, Up/Down + Enter
// to pick, Esc to close. options: [{ value, label, group? }] (options without a group come first).
export default function SearchSelect({ value, options, onChange, title, className = 'duration-select', placeholder = 'Search…', minWidth = 200, fill = false }) {
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hi, setHi] = useState(0);
  const [pos, setPos] = useState({ left: 0, top: 0, width: 220, up: false });

  const current = options.find(o => o.value === value);
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!q) return options;
    const words = q.split(/\s+/);
    return options.filter(o => { const t = `${o.label} ${o.group || ''}`.toLowerCase(); return words.every(w => t.includes(w)); });
  }, [options, q]);

  // Sections in display order: ungrouped first, then each group.
  const rows = useMemo(() => {
    const out = [];
    const groups = [];
    shown.forEach(o => { if (!o.group && !groups.includes('')) groups.push(''); else if (o.group && !groups.includes(o.group)) groups.push(o.group); });
    groups.forEach(g => {
      if (g) out.push({ header: g });
      shown.filter(o => (o.group || '') === g).forEach(o => out.push({ opt: o }));
    });
    return out;
  }, [shown]);
  const flat = rows.filter(r => r.opt).map(r => r.opt);

  const openIt = () => {
    const r = btnRef.current.getBoundingClientRect();
    const width = Math.max(r.width, minWidth);
    const below = window.innerHeight - r.bottom, up = below < 280 && r.top > below;
    const avail = (up ? r.top : below) - 16;
    setPos({ maxH: Math.max(120, Math.min(280, avail)), left: Math.min(r.left, window.innerWidth - width - 8), top: up ? r.top : r.bottom + 2, width, up });
    setQuery('');
    setOpen(true);
  };
  const close = () => { setOpen(false); setQuery(''); };
  const pick = (o) => { if (!o) return; onChange(o.value); close(); btnRef.current?.blur(); };

  useEffect(() => { if (open) setHi(Math.max(0, flat.findIndex(o => o.value === value))); /* eslint-disable-next-line */ }, [open]);
  useEffect(() => { setHi(0); }, [q]);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!listRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) close(); };
    window.addEventListener('mousedown', away, true);
    return () => window.removeEventListener('mousedown', away, true);
  }, [open]);
  useEffect(() => { if (open) listRef.current?.querySelector('[data-hi="1"]')?.scrollIntoView({ block: 'nearest' }); }, [hi, open, rows]);

  const onInputKey = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); btnRef.current?.blur(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) openIt(); else setHi(h => Math.min(flat.length - 1, h + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (open) pick(flat[hi]); }
    else if (e.key === 'Tab') close();
  };

  let idx = -1;
  return (
    <>
      <input ref={btnRef} type="search" className={className} title={title} spellCheck={false} autoComplete="off"
        value={open ? query : (current?.label ?? '')} placeholder={open ? placeholder : ''}
        onFocus={(e) => { if (!open) openIt(); e.target.select?.(); }}
        onClick={() => { if (!open) openIt(); }}
        onChange={(e) => { if (!open) openIt(); setQuery(e.target.value); }}
        onKeyDown={onInputKey}
        style={{ width: fill ? '100%' : Math.min(220, minWidth), boxSizing: 'border-box', cursor: 'text' }} />
      {open && createPortal(
        <div ref={listRef} className="tab-context-menu" onMouseDown={(e) => e.stopPropagation()}
          style={{ left: pos.left, top: pos.up ? undefined : pos.top, bottom: pos.up ? window.innerHeight - pos.top + 2 : undefined, width: pos.width, minWidth: 0, zIndex: 100000, padding: 4 }}>
          <div style={{ maxHeight: pos.maxH || 280, overflowY: 'auto' }}>
            {rows.length === 0 && <div className="tab-context-menu-title">No matches</div>}
            {rows.map((r, i) => {
              if (r.header) return <div key={'h' + i} className="tab-context-menu-label">{r.header}</div>;
              idx += 1;
              const on = idx === hi, sel = r.opt.value === value;
              return (
                <button key={r.opt.value} type="button" className="tab-context-menu-item" data-hi={on ? '1' : '0'}
                  style={{ background: on ? 'var(--accent-soft)' : undefined, color: sel ? 'var(--accent-hi)' : undefined }}
                  onMouseEnter={((n) => () => setHi(n))(idx)} onClick={() => pick(r.opt)}>{r.opt.label}</button>
              );
            })}
          </div>
        </div>, document.body)}
    </>
  );
}
