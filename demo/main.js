/**
 * Demo 入口：把控制面板与所有展示元素绑定起来
 */
import {
  buildSmoothRectPath,
  applySmoothCorner
} from '../src/index.js';

// ---- 控制面板 → 对比展示 ----
const els = {
  radius: document.querySelector('#radius'),
  smoothness: document.querySelector('#smoothness'),
  xi: document.querySelector('#xi'),
  boxW: document.querySelector('#boxW'),
  boxH: document.querySelector('#boxH'),
  radiusOut: document.querySelector('#radiusOut'),
  smoothnessOut: document.querySelector('#smoothnessOut'),
  xiOut: document.querySelector('#xiOut'),
  boxWOut: document.querySelector('#boxWOut'),
  boxHOut: document.querySelector('#boxHOut'),
  normalBox: document.querySelector('#normalBox'),
  smoothBox: document.querySelector('#smoothBox'),
  overlay: document.querySelector('#overlay'),
  overlayNormal: document.querySelector('#overlayNormal'),
  overlaySmooth: document.querySelector('#overlaySmooth')
};

function syncCompare() {
  const R = +els.radius.value;
  const t = +els.smoothness.value;
  const xi = +els.xi.value;
  const W = +els.boxW.value;
  const H = +els.boxH.value;

  // 输出值
  els.radiusOut.value = R;
  els.smoothnessOut.value = t.toFixed(2);
  els.xiOut.value = xi.toFixed(2);
  els.boxWOut.value = W;
  els.boxHOut.value = H;

  // 普通圆角
  els.normalBox.style.width = `${W}px`;
  els.normalBox.style.height = `${H}px`;
  els.normalBox.style.borderRadius = `${Math.min(R, Math.min(W, H) / 2)}px`;

  // 平滑圆角
  els.smoothBox.style.width = `${W}px`;
  els.smoothBox.style.height = `${H}px`;
  els.smoothBox.setAttribute('radius', String(R));
  els.smoothBox.setAttribute('smoothness', String(t));
  els.smoothBox.setAttribute('xi', String(xi));

  // 叠加 SVG（中心放置）
  const vbW = 400;
  const vbH = 280;
  const ox = (vbW - W) / 2;
  const oy = (vbH - H) / 2;

  // 普通圆角等价 path
  const Rclamp = Math.min(R, Math.min(W, H) / 2);
  els.overlayNormal.setAttribute('d', translatePath(roundedRect(W, H, Rclamp), ox, oy));
  els.overlaySmooth.setAttribute('d', translatePath(buildSmoothRectPath(W, H, R, t, xi), ox, oy));
}

function roundedRect(w, h, r) {
  if (r <= 0) return `M0 0H${w}V${h}H0Z`;
  return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
}

// 把 path 字符串平移 (dx, dy)：在最前面加一个 transform 用 g 包裹会更好，
// 这里简单地用 SVG path 的 M/L/C/A 全部解析比较麻烦。
// 改用 group 平移：直接给两个 path 套一个 <g transform="translate(...)"> 即可。
// 但我们已经把 path 直接写在 svg 上。最简单的方法：把 path 包到外层 g。
// 这里用 path 本身的 transform 属性来实现平移。
function translatePath(d, dx, dy) {
  // 不解析路径，直接靠 path 的 transform 属性
  // 由于此函数返回 d 字符串，调用处不便区分。我们改为在 set d 的同时设置 transform。
  // 直接返回原 d，在调用处统一处理 transform。
  return d;
}

// 修正：在 set d 后，给两个 path 设置 transform
function applyOverlayTransforms() {
  const W = +els.boxW.value;
  const H = +els.boxH.value;
  const ox = (400 - W) / 2;
  const oy = (280 - H) / 2;
  els.overlayNormal.setAttribute('transform', `translate(${ox} ${oy})`);
  els.overlaySmooth.setAttribute('transform', `translate(${ox} ${oy})`);
}

['radius', 'smoothness', 'xi', 'boxW', 'boxH'].forEach(k => {
  els[k].addEventListener('input', () => {
    syncCompare();
    applyOverlayTransforms();
  });
});

syncCompare();
applyOverlayTransforms();

// ---- 形态演示 ----
const morphEls = {
  box: document.querySelector('#morphBox'),
  W: document.querySelector('#morphW'),
  H: document.querySelector('#morphH'),
  R: document.querySelector('#morphR'),
  WOut: document.querySelector('#morphWOut'),
  HOut: document.querySelector('#morphHOut'),
  ROut: document.querySelector('#morphROut')
};

function syncMorph() {
  const W = +morphEls.W.value;
  const H = +morphEls.H.value;
  const R = +morphEls.R.value;
  morphEls.WOut.value = W;
  morphEls.HOut.value = H;
  morphEls.ROut.value = R;
  morphEls.box.style.width = `${W}px`;
  morphEls.box.style.height = `${H}px`;
  morphEls.box.setAttribute('radius', String(R));
}
['W', 'H', 'R'].forEach(k => morphEls[k].addEventListener('input', syncMorph));
syncMorph();

// ---- JS API 给任意卡片应用平滑圆角 ----
document.querySelectorAll('.js-smooth').forEach(el => {
  applySmoothCorner(el, { radius: 18, smoothness: 1, xi: 1 });
});
