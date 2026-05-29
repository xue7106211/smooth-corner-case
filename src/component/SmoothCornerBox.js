/**
 * <smooth-corner-box> 自定义元素
 *
 * 用法：
 *   <smooth-corner-box radius="24" smoothness="1" xi="1">
 *     任意子内容
 *   </smooth-corner-box>
 *
 * 属性：
 *   radius     : 圆角半径 (px)，默认 16
 *   smoothness : 平滑度 t ∈ [0, 1]，默认 1
 *   xi         : 平滑因子 ξ，默认 1
 *   bg         : 背景颜色（写在 SVG fill 上），默认 transparent → 透明（仅作为遮罩）
 *
 * 实现：
 *   - 使用「SVG path」作为 clip-path 引用，可避免每次尺寸变化都重写 path 字符串
 *   - shadow DOM 隔离样式
 */
import { buildSmoothRectPath } from '../core/smoothCorner.js';

const NAME = 'smooth-corner-box';

let UID = 0;

export class SmoothCornerBox extends HTMLElement {
  static get observedAttributes() {
    return ['radius', 'smoothness', 'xi'];
  }

  constructor() {
    super();
    this._uid = ++UID;
    this._ro = null;
    this._shadow = this.attachShadow({ mode: 'open' });
    this._shadow.innerHTML = `
      <style>
        :host {
          display: inline-block;
          position: relative;
          /* clip-path 在 :host 上生效 */
        }
        ::slotted(*) {
          /* 子元素由 host 的 clip-path 裁剪，无需额外 */
        }
      </style>
      <slot></slot>
    `;
  }

  connectedCallback() {
    this._ro = new ResizeObserver(() => this._update());
    this._ro.observe(this);
    this._update();
  }

  disconnectedCallback() {
    if (this._ro) this._ro.disconnect();
    this._ro = null;
  }

  attributeChangedCallback() {
    this._update();
  }

  _update() {
    const rect = this.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const radius = numberAttr(this, 'radius', 16);
    const smoothness = clamp(numberAttr(this, 'smoothness', 1), 0, 1);
    const xi = Math.max(0, numberAttr(this, 'xi', 1));
    const d = buildSmoothRectPath(rect.width, rect.height, radius, smoothness, xi);
    this.style.clipPath = `path('${d}')`;
    this.style.webkitClipPath = `path('${d}')`;
  }
}

function numberAttr(el, name, def) {
  const v = el.getAttribute(name);
  if (v == null || v === '') return def;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : def;
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

export function registerSmoothCorner(name = NAME) {
  if (!customElements.get(name)) {
    customElements.define(name, SmoothCornerBox);
  }
}

// 默认自动注册
registerSmoothCorner();
