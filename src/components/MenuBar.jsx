import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { File as FileIcon, Pencil, Settings as SettingsIcon } from 'lucide-react';

// File / Edit / Prefs: three icon buttons, each opening a drop-down of actions.
// menus: [{ id, label, icon, items: [{ label, onClick, hint?, disabled? } | 'sep'] }]
export default function MenuBar({ menus }) {
  const [open, setOpen] = useState(null); // { id, x, y }
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(null);
    const down = (e) => { if (!e.target.closest?.('.menubar-pop') && !e.target.closest?.('.menubar-btn')) close(); };
    const key = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    window.addEventListener('blur', close);
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); window.removeEventListener('blur', close); };
  }, [open]);
  const cur = open && menus.find(m => m.id === open.id);
  return (
    <span className="menubar" ref={ref}>
      {menus.map((m) => {
        const Icon = m.icon;
        return (
          <button
            key={m.id}
            className={`tool-btn menubar-btn${open?.id === m.id ? ' active' : ''}`}
            title={m.label}
            aria-label={m.label}
            aria-haspopup="menu"
            aria-expanded={open?.id === m.id}
            onClick={(e) => {
              if (open?.id === m.id) { setOpen(null); return; }
              const r = e.currentTarget.getBoundingClientRect();
              setOpen({ id: m.id, x: r.left, y: r.bottom + 4 });
            }}
          ><Icon size={16} /></button>
        );
      })}
      {cur && createPortal(
        <div className="tab-context-menu menubar-pop" style={{ left: Math.min(open.x, window.innerWidth - 220), top: open.y, zIndex: 100000 }} role="menu">
          <div className="tab-context-menu-title">{cur.label}</div>
          {cur.items.map((it, i) => it === 'sep'
            ? <div key={i} className="tab-context-menu-divider" />
            : (
              <button key={i} className="tab-context-menu-item" role="menuitem" disabled={it.disabled}
                onClick={() => { setOpen(null); it.onClick(); }}>
                {it.label}{it.hint && <span className="tab-context-menu-key">{it.hint}</span>}
              </button>
            ))}
        </div>,
        document.body,
      )}
    </span>
  );
}

export const MENU_ICONS = { file: FileIcon, edit: Pencil, prefs: SettingsIcon };
