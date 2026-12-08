// Keeps every pop-up menu / drop-down inside the window: whatever opens off an edge is nudged back in, and a
// menu taller than the window gets its own scrollbar. Runs on any fixed-position pop-up, whoever opened it.
const SELECTOR = '.tab-context-menu, .subdiv-menu, .arr-opts, .instance-color-menu';
const MARGIN = 8;

function fit(el) {
  if (!el.isConnected) return;
  const vw = window.innerWidth, vh = window.innerHeight;
  let r = el.getBoundingClientRect();
  if (!r.width && !r.height) return;
  if (getComputedStyle(el).position !== 'fixed') return;
  // taller than the window: cap the height and scroll
  if (r.height > vh - 2 * MARGIN) {
    el.style.maxHeight = `${vh - 2 * MARGIN}px`;
    el.style.overflowY = 'auto';
    r = el.getBoundingClientRect();
  }
  const dx = r.right > vw - MARGIN ? (vw - MARGIN) - r.right : (r.left < MARGIN ? MARGIN - r.left : 0);
  let dy = 0;
  if (r.bottom > vh - MARGIN) dy = (vh - MARGIN) - r.bottom;
  if (r.top + dy < MARGIN) dy = MARGIN - r.top;
  if (!dx && !dy) return;
  const cs = getComputedStyle(el);
  if (dx) {
    if (el.style.left || cs.left !== 'auto') el.style.left = `${parseFloat(cs.left) + dx}px`;
    else el.style.right = `${parseFloat(cs.right) - dx}px`;
  }
  if (dy) {
    if (cs.top !== 'auto' && !(el.style.bottom && !el.style.top)) el.style.top = `${parseFloat(cs.top) + dy}px`;
    else el.style.bottom = `${parseFloat(cs.bottom) - dy}px`;
  }
}

export function installPopupFitting() {
  let queued = false;
  const run = () => { queued = false; document.querySelectorAll(SELECTOR).forEach(fit); };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  window.addEventListener('resize', schedule);
}
