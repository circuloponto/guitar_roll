import { useEffect, useRef, useState } from 'react';

// Ticker-tape text: fits normally, and only when the text is wider than its box does it pan across (pause, scroll to the end,
// pause, scroll back). Put the sizing/overflow CSS on `className`; it is the clipping box.
export default function Marquee({ children, className = '', title, as: Tag = 'span', ...rest }) {
  const box = useRef(null);
  const inner = useRef(null);
  const [d, setD] = useState(0);
  useEffect(() => {
    const measure = () => {
      if (!box.current || !inner.current) return;
      const over = inner.current.scrollWidth - box.current.clientWidth;
      setD(over > 2 ? over + 4 : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current); ro.observe(inner.current);
    return () => ro.disconnect();
  }, [children]);
  return (
    <Tag ref={box} className={`marquee ${d ? 'marquee-run' : ''} ${className}`} title={title} {...rest}
      style={{ ...(rest.style || {}), ...(d ? { '--mq-d': `-${d}px`, '--mq-t': `${Math.max(4, d / 28 + 3)}s` } : null) }}>
      <span ref={inner} className="marquee-in">{children}</span>
    </Tag>
  );
}

// The same for a text input (the session title): while it is not focused and the text overflows, it pans by itself.
export function MarqueeInput(props) {
  const ref = useRef(null);
  const activity = useRef(-1e9); // last time the user typed/clicked in it: it holds still while being edited
  const { onKeyDown, onMouseDown, onChange, ...rest } = props;
  const touch = () => { activity.current = performance.now(); };
  useEffect(() => {
    let raf, pos = 0, dir = 1, wait = 0, last = 0;
    const tick = (now) => {
      const el = ref.current;
      const dt = last ? Math.min(50, now - last) : 16; last = now;
      if (el && now - activity.current > 2500) {
        const max = el.scrollWidth - el.clientWidth;
        if (max > 2) {
          if (now >= wait) {
            pos = Math.max(0, Math.min(max, pos + dir * 0.04 * dt)); // our own float position: scrollLeft may round
            el.scrollLeft = Math.round(pos);
            if (pos >= max && dir > 0) { dir = -1; wait = now + 1200; }
            else if (pos <= 0 && dir < 0) { dir = 1; wait = now + 1200; }
          }
        } else { pos = 0; if (el.scrollLeft) el.scrollLeft = 0; }
      } else { pos = 0; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <input ref={ref} {...rest}
    onKeyDown={(e) => { touch(); onKeyDown?.(e); }}
    onMouseDown={(e) => { touch(); onMouseDown?.(e); }}
    onChange={(e) => { touch(); onChange?.(e); }} />;
}
