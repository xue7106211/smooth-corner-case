/**
 * applySmoothCorner(el, options)
 *
 * 通过 CSS clip-path: path(...) 把任意 HTMLElement 裁剪成平滑圆角矩形。
 * 自动随尺寸变化（ResizeObserver）重新计算。
 *
 * 注：clip-path 仅裁剪可见区域，不影响 box-shadow 与 border。
 */
import { buildSmoothRectPath } from '../core/smoothCorner.js';

const STATE = new WeakMap();

export function applySmoothCorner(el, options = {}) {
  if (!(el instanceof HTMLElement)) return;
  const opts = {
    radius: 16,
    smoothness: 1,    // t0 ∈ [0, 1]
    xi: 1,            // ξ
    ...options
  };

  const update = () => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const d = buildSmoothRectPath(rect.width, rect.height, opts.radius, opts.smoothness, opts.xi);
    el.style.clipPath = `path('${d}')`;
    el.style.webkitClipPath = `path('${d}')`;
  };

  // 清理旧的 observer
  if (STATE.has(el)) STATE.get(el).ro.disconnect();

  const ro = new ResizeObserver(update);
  ro.observe(el);
  STATE.set(el, { ro, opts });
  update();
}

export function removeSmoothCorner(el) {
  if (!(el instanceof HTMLElement)) return;
  const s = STATE.get(el);
  if (s) {
    s.ro.disconnect();
    STATE.delete(el);
  }
  el.style.clipPath = '';
  el.style.webkitClipPath = '';
}
