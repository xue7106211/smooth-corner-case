const v = Math.PI / 4;
function x(t, s, o, i) {
  if (t <= 0) return 0;
  if (o <= 0)
    return i >= 2 * t ? s : 0;
  const r = 2 * (1 + o * s) * t;
  if (i >= r) return s;
  if (i <= 2 * t) return 0;
  const e = (i / (2 * t) - 1) / o;
  return Math.max(0, Math.min(s, e));
}
function C(t, s, o) {
  if (t <= 0)
    return k();
  if (s <= 0)
    return {
      R: t,
      t: 0,
      theta: 0,
      Rprime: t,
      P1: [t, 0],
      P2: [t, 0],
      P3: [t, 0],
      P4: [t, 0],
      hasBezier: !1
    };
  const i = v * s, r = Math.sin(i), e = Math.cos(i), u = Math.tan(i / 2), m = t * (1 - u), a = t * (1 - r), l = t * (1 - e), f = 3 * t * u / (2 * (1 + e)), p = (2 * (o * s + u) * (1 + e) / (3 * u) - 1) * f, d = (1 + o * s) * t;
  return {
    R: t,
    t: s,
    theta: i,
    Rprime: d,
    P1: [a, l],
    P2: [m, 0],
    P3: [m + f, 0],
    P4: [m + f + p, 0],
    hasBezier: !0
  };
}
function k() {
  return {
    R: 0,
    t: 0,
    theta: 0,
    Rprime: 0,
    P1: [0, 0],
    P2: [0, 0],
    P3: [0, 0],
    P4: [0, 0],
    hasBezier: !1
  };
}
function _(t, s, o, i = 1, r = 1) {
  if (t <= 0 || s <= 0) return "";
  const e = Math.max(0, Math.min(o, Math.min(t, s) / 2));
  if (e <= 0)
    return `M0 0H${n(t)}V${n(s)}H0Z`;
  const u = x(e, i, r, t), m = x(e, i, r, s), a = C(e, u, r), l = C(e, m, r), f = a.Rprime, $ = l.Rprime, p = (h) => [h[1], h[0]], d = {
    tl: { ox: 0, oy: 0, sx: 1, sy: 1 },
    tr: { ox: t, oy: 0, sx: -1, sy: 1 },
    br: { ox: t, oy: s, sx: -1, sy: -1 },
    bl: { ox: 0, oy: s, sx: 1, sy: -1 }
  }, b = (h, P) => [h.ox + h.sx * P[0], h.oy + h.sy * P[1]];
  let c = `M${n(a.P4[0])} 0`;
  return c += `L${n(t - f)} 0`, c += M(d.tr, a, l, p, b, e), c += `L${n(t)} ${n(s - $)}`, c += M(
    d.br,
    l,
    a,
    p,
    b,
    e,
    /* enterIsVert */
    !0
  ), c += `L${n(f)} ${n(s)}`, c += M(d.bl, a, l, p, b, e), c += `L0 ${n($)}`, c += M(
    d.tl,
    l,
    a,
    p,
    b,
    e,
    /* enterIsVert */
    !0
  ), c += "Z", c;
}
function M(t, s, o, i, r, e, u = !1) {
  const m = (P) => u ? i(P) : P, a = (P) => u ? P : i(P), l = r(t, m(s.P3)), f = r(t, m(s.P2)), $ = r(t, m(s.P1)), p = r(t, a(o.P1)), d = r(t, a(o.P2)), b = r(t, a(o.P3)), c = r(t, a(o.P4));
  let h = "";
  return s.hasBezier ? h += `C${n(l[0])} ${n(l[1])} ${n(f[0])} ${n(f[1])} ${n($[0])} ${n($[1])}` : h += `L${n($[0])} ${n($[1])}`, h += `A${n(e)} ${n(e)} 0 0 1 ${n(p[0])} ${n(p[1])}`, o.hasBezier ? h += `C${n(d[0])} ${n(d[1])} ${n(b[0])} ${n(b[1])} ${n(c[0])} ${n(c[1])}` : h += `L${n(c[0])} ${n(c[1])}`, h;
}
function n(t) {
  return Number.isInteger(t) ? String(t) : Number(t.toFixed(4)).toString();
}
const E = "smooth-corner-box";
let T = 0;
class z extends HTMLElement {
  static get observedAttributes() {
    return ["radius", "smoothness", "xi"];
  }
  constructor() {
    super(), this._uid = ++T, this._ro = null, this._shadow = this.attachShadow({ mode: "open" }), this._shadow.innerHTML = `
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
    this._ro = new ResizeObserver(() => this._update()), this._ro.observe(this), this._update();
  }
  disconnectedCallback() {
    this._ro && this._ro.disconnect(), this._ro = null;
  }
  attributeChangedCallback() {
    this._update();
  }
  _update() {
    const s = this.getBoundingClientRect();
    if (s.width <= 0 || s.height <= 0) return;
    const o = g(this, "radius", 16), i = B(g(this, "smoothness", 1), 0, 1), r = Math.max(0, g(this, "xi", 1)), e = _(s.width, s.height, o, i, r);
    this.style.clipPath = `path('${e}')`, this.style.webkitClipPath = `path('${e}')`;
  }
}
function g(t, s, o) {
  const i = t.getAttribute(s);
  if (i == null || i === "") return o;
  const r = parseFloat(i);
  return Number.isFinite(r) ? r : o;
}
function B(t, s, o) {
  return Math.max(s, Math.min(o, t));
}
function H(t = E) {
  customElements.get(t) || customElements.define(t, z);
}
H();
const y = /* @__PURE__ */ new WeakMap();
function w(t, s = {}) {
  if (!(t instanceof HTMLElement)) return;
  const o = {
    radius: 16,
    smoothness: 1,
    // t0 ∈ [0, 1]
    xi: 1,
    // ξ
    ...s
  }, i = () => {
    const e = t.getBoundingClientRect();
    if (e.width <= 0 || e.height <= 0) return;
    const u = _(e.width, e.height, o.radius, o.smoothness, o.xi);
    t.style.clipPath = `path('${u}')`, t.style.webkitClipPath = `path('${u}')`;
  };
  y.has(t) && y.get(t).ro.disconnect();
  const r = new ResizeObserver(i);
  r.observe(t), y.set(t, { ro: r, opts: o }), i();
}
function A(t) {
  if (!(t instanceof HTMLElement)) return;
  const s = y.get(t);
  s && (s.ro.disconnect(), y.delete(t)), t.style.clipPath = "", t.style.webkitClipPath = "";
}
export {
  z as SmoothCornerBox,
  w as applySmoothCorner,
  _ as buildSmoothRectPath,
  C as computeCornerSide,
  x as computeEffectiveT,
  H as registerSmoothCorner,
  A as removeSmoothCorner
};
//# sourceMappingURL=smooth-corner.es.js.map
