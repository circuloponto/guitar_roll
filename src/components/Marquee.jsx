import { useEffect, useRef, useState } from 'react';

const GAP = 28; // px of space between the end of the text and its repeat

// Ticker-tape text: fits normally, and only when the text is wider than its box does it scroll. It runs in one
// direction and wraps around (the text comes back in from the other side). Put the sizing CSS on `className`.
export default function Marquee({ children, className = '', title, as: Tag = 'span', ...rest }) {
  const box = useRef(null);
  const first = useRef(null);
  const [dist, setDist] = useState(0);
  useEffect(() => {
    const measure = () => {
      if (!box.current || !first.current) return;
      const w = first.current.offsetWidth;
      setDist(w - box.current.clientWidth > 2 ? w + GAP : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current); ro.observe(first.current);
    return () => ro.disconnect();
  }, [children]);
  return (
    <Tag ref={box} className={`marquee ${dist ? 'marquee-run' : ''} ${className}`} title={title} {...rest}
      style={{ ...(rest.style || {}), ...(dist ? { '--mq-d': `-${dist}px`, '--mq-t': `${Math.max(5, dist / 35 + 1.5)}s` } : null) }}>
      <span className="marquee-in">
        <span ref={first} className="marquee-copy">{children}</span>
        {dist > 0 && <span className="marquee-dup" style={{ left: `calc(100% + ${GAP}px)` }} aria-hidden="true"><span className="marquee-copy">{children}</span></span>}
      </span>
    </Tag>
  );
}

// The same for a text input (the session title): while it is idle and the text overflows, a scrolling copy of the
// text is shown over it (the input's own text is hidden); click or type in it and it is the plain input again.
export function MarqueeInput(props) {
  const ref = useRef(null);
  const [idle, setIdle] = useState(true);
  const [over, setOver] = useState(null); // { dist, font, padLeft, color } while the text does not fit
  const lastTouch = useRef(-1e9);
  const { onKeyDown, onMouseDown, onChange, onFocus, onBlur, style, className = '', ...rest } = props;
  const touch = () => { lastTouch.current = performance.now(); setIdle(false); };

  // idle again 2.5 s after the last key or click (focused or not), and straight away when it loses focus
  useEffect(() => {
    if (idle) return undefined;
    const t = setInterval(() => { if (performance.now() - lastTouch.current > 2500) setIdle(true); }, 400);
    return () => clearInterval(t);
  }, [idle]);

  useEffect(() => {
    const measure = () => {
      const el = ref.current; if (!el) return;
      const cs = getComputedStyle(el);
      const probe = document.createElement('span');
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${cs.font};letter-spacing:${cs.letterSpacing}`;
      probe.textContent = el.value; document.body.appendChild(probe);
      const w = probe.offsetWidth; probe.remove();
      const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setOver(w - inner > 2 ? { dist: w + GAP, font: cs.font, padLeft: parseFloat(cs.paddingLeft), padRight: parseFloat(cs.paddingRight), color: cs.color, w } : null);
    };
    measure();
    const ro = new ResizeObserver(measure); if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [props.value]);

  const running = idle && over;
  return (
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <input ref={ref} {...rest} className={className} value={props.value}
        style={{ ...style, ...(running ? { color: 'transparent', caretColor: 'transparent' } : null) }}
        onKeyDown={(e) => { touch(); onKeyDown?.(e); }}
        onMouseDown={(e) => { touch(); onMouseDown?.(e); }}
        onChange={(e) => { touch(); onChange?.(e); }}
        onFocus={(e) => { touch(); onFocus?.(e); }}
        onBlur={(e) => { lastTouch.current = -1e9; setIdle(true); onBlur?.(e); }} />
      {running && (
        <span aria-hidden="true" style={{ position: 'absolute', left: over.padLeft, right: over.padRight, top: 0, bottom: 0, overflow: 'hidden', pointerEvents: 'none', display: 'flex', alignItems: 'center', font: over.font, color: over.color }}>
          <span className="marquee-run" style={{ '--mq-d': `-${over.dist}px`, '--mq-t': `${Math.max(5, over.dist / 35 + 1.5)}s`, display: 'inline-flex', whiteSpace: 'pre' }}>
            <span className="marquee-in" style={{ display: 'inline-flex' }}>
              <span>{props.value}</span><span style={{ width: GAP }} /><span>{props.value}</span>
            </span>
          </span>
        </span>
      )}
    </span>
  );
}
