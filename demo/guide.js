/**
 * 平滑圆角算法 · 动态讲解说明书的交互逻辑
 *
 * 关键点：所有可视化都直接调用 src 里的真实算法函数，
 * 保证讲解内容与源码 100% 一致，源码改了这里也跟着变。
 */
import {
  buildSmoothRectPath,
  computeCornerSide,
  computeEffectiveT
} from '../src/index.js';

/* ------------------------------------------------------------------ *
 * SVG 小工具
 * ------------------------------------------------------------------ */
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};
const clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); };
const $ = (sel) => document.querySelector(sel);

const COLOR = {
  vertex: '#1a1d24',
  p1: '#0a84ff',
  bez: '#5b3df5',
  q: '#00b386',
  normal: '#ff5a5f',
  smooth: '#0a84ff',
  hull: '#b9a6ff',
  guide: '#ff5a5f'
};

function dot(x, y, r, fill, extra = {}) {
  return el('circle', { cx: x, cy: y, r, fill, ...extra });
}
function seg(x1, y1, x2, y2, attrs = {}) {
  return el('line', { x1, y1, x2, y2, ...attrs });
}
function label(x, y, str, attrs = {}) {
  const t = el('text', {
    x, y,
    'font-size': 12,
    'font-family': 'ui-monospace, Menlo, monospace',
    fill: '#1a1d24',
    ...attrs
  });
  t.textContent = str;
  return t;
}
function pathEl(d, attrs = {}) {
  return el('path', { d, fill: 'none', 'vector-effect': 'non-scaling-stroke', ...attrs });
}
function vb(svg) {
  const [, , w, h] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
  return { w, h };
}
function fmt(n) {
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(2)).toString();
}
function roundedRect(w, h, r) {
  if (r <= 0) return `M0 0H${w}V${h}H0Z`;
  return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
}
// 局部 (a,b) 交换为 (b,a)，与源码 swap 一致
const swap = (p) => [p[1], p[0]];

/* ================================================================== *
 * ① 概念对比：普通圆角 vs 平滑圆角
 * ================================================================== */
function renderIntro() {
  const svg = $('#introStage');
  const { w, h } = vb(svg);
  clear(svg);

  const W = 200, H = 130, R = 46, t = 1, xi = 1;
  const ox = (w - W) / 2, oy = (h - H) / 2;
  const g = el('g', { transform: `translate(${ox} ${oy})` });

  // 普通圆角（红）
  g.appendChild(pathEl(roundedRect(W, H, R), {
    stroke: COLOR.normal, 'stroke-width': 2, 'stroke-dasharray': '6 5'
  }));
  // 平滑圆角（蓝）
  g.appendChild(pathEl(buildSmoothRectPath(W, H, R, t, xi), {
    stroke: COLOR.smooth, 'stroke-width': 2.5
  }));

  // 标出左上角的两个「圆弧↔贝塞尔」连接点（即 P1）
  const horiz = computeCornerSide(R, t, xi);
  const vert = computeCornerSide(R, t, xi);
  const cps = [horiz.P1, swap(vert.P1)];
  cps.forEach((p) => g.appendChild(dot(p[0], p[1], 4, COLOR.q, { stroke: '#fff', 'stroke-width': 1.5 })));

  svg.appendChild(g);
}

/* ================================================================== *
 * 通用：把单个角的局部点画到屏幕（②③ 共用）
 * ------------------------------------------------------------------ *
 * 局部坐标：原点=直角顶点，x 轴沿直边，y 轴垂直（向下）。
 * ================================================================== */
function buildCornerScene(svg, R, t, xi, opts = {}) {
  const { w, h } = vb(svg);
  clear(svg);

  const side = computeCornerSide(R, t, xi);
  const Rp = side.Rprime || R;
  const extent = Math.max(2 * R, Rp, R * 1.2);
  const originX = 56, originY = 40;
  const avail = Math.min(w - originX - 30, h - originY - 60);
  const scale = avail / extent;

  const L2S = (p) => [originX + scale * p[0], originY + scale * p[1]];

  // x 侧四点
  const P1 = L2S(side.P1), P2 = L2S(side.P2), P3 = L2S(side.P3), P4 = L2S(side.P4);
  // y 侧四点（分量交换）
  const P1y = L2S(swap(side.P1)), P2y = L2S(swap(side.P2)),
        P3y = L2S(swap(side.P3)), P4y = L2S(swap(side.P4));
  const O = L2S([0, 0]);
  const Q = L2S([R, R]);

  const g = el('g');

  // 参考圆
  if (opts.showCircle) {
    g.appendChild(el('circle', {
      cx: Q[0], cy: Q[1], r: scale * R,
      fill: 'none', stroke: COLOR.q, 'stroke-width': 1,
      'stroke-dasharray': '4 4', opacity: 0.5, 'vector-effect': 'non-scaling-stroke'
    }));
  }

  // 两条直边（延伸一小段，示意直线部分）
  g.appendChild(seg(P4[0], P4[1], P4[0] + 46, P4[1], {
    stroke: COLOR.smooth, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke'
  }));
  g.appendChild(seg(P4y[0], P4y[1], P4y[0], P4y[1] + 46, {
    stroke: COLOR.smooth, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke'
  }));

  // 主曲线：贝塞尔 → 圆弧 → 贝塞尔
  const r = scale * R;
  let d = `M${P4[0]} ${P4[1]}`;
  if (side.hasBezier) d += `C${P3[0]} ${P3[1]} ${P2[0]} ${P2[1]} ${P1[0]} ${P1[1]}`;
  else d += `L${P1[0]} ${P1[1]}`;
  d += `A${r} ${r} 0 0 0 ${P1y[0]} ${P1y[1]}`;
  if (side.hasBezier) d += `C${P2y[0]} ${P2y[1]} ${P3y[0]} ${P3y[1]} ${P4y[0]} ${P4y[1]}`;
  else d += `L${P4y[0]} ${P4y[1]}`;
  g.appendChild(pathEl(d, { stroke: COLOR.smooth, 'stroke-width': 2.5 }));

  // 控制多边形
  if (opts.showHull && side.hasBezier) {
    const hull = (pts) => {
      const l = el('polyline', {
        points: pts.map((p) => p.join(',')).join(' '),
        fill: 'none', stroke: COLOR.hull, 'stroke-width': 1,
        'stroke-dasharray': '3 3', 'vector-effect': 'non-scaling-stroke'
      });
      g.appendChild(l);
    };
    hull([P4, P3, P2, P1]);
    hull([P4y, P3y, P2y, P1y]);
  }

  // 圆心到两切点的半径线（可选，③ 用）
  if (opts.showRadii) {
    [P1, P1y].forEach((p) =>
      g.appendChild(seg(Q[0], Q[1], p[0], p[1], {
        stroke: COLOR.q, 'stroke-width': 1, opacity: 0.6,
        'stroke-dasharray': '2 3', 'vector-effect': 'non-scaling-stroke'
      })));
  }

  return { g, svg, L2S, O, Q, P1, P2, P3, P4, P1y, P2y, P3y, P4y, scale, side, originX, originY };
}

/* ------------------------------ ② 解剖 ------------------------------ */
function renderAnatomy() {
  const R = +$('#a_R').value, t = +$('#a_t').value, xi = +$('#a_xi').value;
  $('#a_R_o').value = R; $('#a_t_o').value = t.toFixed(2); $('#a_xi_o').value = xi.toFixed(2);

  const showCircle = $('#a_showCircle').checked;
  const showHull = $('#a_showHull').checked;
  const showLabels = $('#a_showLabels').checked;

  const s = buildCornerScene($('#anatomyStage'), R, t, xi, { showCircle, showHull });
  const { g } = s;

  // 点
  g.appendChild(dot(s.O[0], s.O[1], 4, COLOR.vertex));
  g.appendChild(dot(s.Q[0], s.Q[1], 4, COLOR.q, { stroke: '#fff', 'stroke-width': 1 }));
  [s.P2, s.P3, s.P4, s.P2y, s.P3y, s.P4y].forEach((p) =>
    g.appendChild(dot(p[0], p[1], 3.2, COLOR.bez)));
  [s.P1, s.P1y].forEach((p) =>
    g.appendChild(dot(p[0], p[1], 4, COLOR.p1, { stroke: '#fff', 'stroke-width': 1 })));

  if (showLabels) {
    const L = (p, txt, dx = 7, dy = -7) =>
      g.appendChild(label(p[0] + dx, p[1] + dy, txt, { fill: '#3a3f4b' }));
    L(s.O, 'O', -16, 14);
    L(s.Q, 'Q', 8, 4);
    L(s.P4, 'P4'); L(s.P3, 'P3'); L(s.P2, 'P2'); L(s.P1, 'P1');
    L(s.P4y, "P4'", -28, 4); L(s.P1y, "P1'", -30, 4);
  }
  s.svg.appendChild(g);
}

/* ------------------------------ ③ 公式 ------------------------------ */
function renderFormula() {
  const R = +$('#f_R').value, t = +$('#f_t').value, xi = +$('#f_xi').value;
  $('#f_R_o').value = R; $('#f_t_o').value = t.toFixed(2); $('#f_xi_o').value = xi.toFixed(2);

  const side = computeCornerSide(R, t, xi);
  // 从返回的控制点反推每个中间量（同时演示它们之间的关系）
  const theta = side.theta;
  const p = side.P2[0];
  const x = side.P3[0] - side.P2[0];
  const y = side.P4[0] - side.P3[0];
  const m = side.P1[0];
  const n = side.P1[1];
  const k = x !== 0 ? y / x : NaN;
  const Rp = side.Rprime;

  const set = (id, v) => { $(id).textContent = v; };
  set('#f_theta', `${theta.toFixed(4)} rad`);
  set('#f_p', fmtN(p));
  set('#f_m', fmtN(m));
  set('#f_n', fmtN(n));
  set('#f_x', fmtN(x));
  set('#f_k', Number.isNaN(k) ? '—' : k.toFixed(4));
  set('#f_y', fmtN(y));
  set('#f_Rp', fmtN(Rp));

  const sum = p + x + y;
  const ok = Math.abs(sum - Rp) < 1e-6;
  $('#f_identity').innerHTML = ok
    ? `<strong>恒等式成立 ✓</strong> &nbsp; p + x + y = ${fmtN(sum)} = R′。这说明三段长度精确拼成等效半径，是算法自洽的核心。`
    : `p + x + y = ${fmtN(sum)} ，R′ = ${fmtN(Rp)}`;

  // 可视化：带 p/x/y 标注
  const s = buildCornerScene($('#formulaStage'), R, t, xi, { showCircle: true, showRadii: true });
  const { g, L2S } = s;

  // x 轴维度刻度
  const axisY = s.O[1];
  const marks = [
    [0, p, 'p', COLOR.guide],
    [p, p + x, 'x', '#ff9f0a'],
    [p + x, p + x + y, 'y', '#34c759']
  ];
  marks.forEach(([a, b, name, col]) => {
    if (b - a < 0.01) return;
    const A = L2S([a, 0]), B = L2S([b, 0]);
    const ty = axisY + 22;
    g.appendChild(seg(A[0], ty, B[0], ty, { stroke: col, 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' }));
    g.appendChild(seg(A[0], ty - 4, A[0], ty + 4, { stroke: col, 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' }));
    g.appendChild(seg(B[0], ty - 4, B[0], ty + 4, { stroke: col, 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' }));
    g.appendChild(label((A[0] + B[0]) / 2 - 3, ty + 16, name, { fill: col, 'font-weight': 700 }));
  });

  // m, n 虚线（P1 到两轴）
  g.appendChild(seg(s.P1[0], s.P1[1], s.P1[0], s.O[1], { stroke: COLOR.p1, 'stroke-width': 1, 'stroke-dasharray': '2 3', opacity: 0.7, 'vector-effect': 'non-scaling-stroke' }));
  g.appendChild(seg(s.P1[0], s.P1[1], s.originX, s.P1[1], { stroke: COLOR.p1, 'stroke-width': 1, 'stroke-dasharray': '2 3', opacity: 0.7, 'vector-effect': 'non-scaling-stroke' }));

  // 点
  g.appendChild(dot(s.O[0], s.O[1], 4, COLOR.vertex));
  g.appendChild(dot(s.Q[0], s.Q[1], 4, COLOR.q, { stroke: '#fff', 'stroke-width': 1 }));
  [s.P2, s.P3, s.P4].forEach((pt) => g.appendChild(dot(pt[0], pt[1], 3, COLOR.bez)));
  g.appendChild(dot(s.P1[0], s.P1[1], 4, COLOR.p1, { stroke: '#fff', 'stroke-width': 1 }));
  g.appendChild(label(s.P1[0] + 7, s.P1[1] - 6, 'P1(m,n)', { fill: COLOR.p1 }));

  s.svg.appendChild(g);
}
function fmtN(n) { return Number.isFinite(n) ? n.toFixed(2) : '—'; }

/* ================================================================== *
 * ④ 坍缩规则
 * ================================================================== */
function renderCollapse() {
  const W = +$('#c_W').value, H = +$('#c_H').value, R = +$('#c_R').value;
  const t0 = +$('#c_t').value, xi = +$('#c_xi').value;
  $('#c_W_o').value = W; $('#c_H_o').value = H; $('#c_R_o').value = R;
  $('#c_t_o').value = t0.toFixed(2); $('#c_xi_o').value = xi.toFixed(2);

  const R0 = Math.max(0, Math.min(R, Math.min(W, H) / 2));
  const w0 = 2 * (1 + xi * t0) * R0;
  const tH = computeEffectiveT(R0, t0, xi, W);
  const tV = computeEffectiveT(R0, t0, xi, H);

  $('#c_R0').textContent = fmtN(R0);
  $('#c_w0').textContent = fmtN(w0);
  $('#c_tH').textContent = tH.toFixed(3);
  $('#c_tV').textContent = tV.toFixed(3);

  let state;
  if (R0 >= Math.min(W, H) / 2 && Math.abs(W - H) < 1) state = '当前 R≥min(W,H)/2 且 W≈H → <strong>正圆</strong>。';
  else if (R0 >= Math.min(W, H) / 2) state = '当前 R 顶满短边 → 短边方向变成<strong>半圆胶囊端</strong>。';
  else if (tH < t0 || tV < t0) state = `边长不足以容纳两个 R′，对应方向的 t 已被<strong>自动调低</strong>（t_横=${tH.toFixed(2)}, t_纵=${tV.toFixed(2)}）。`;
  else state = '两个方向都满足 L ≥ w₀，<strong>正常平滑圆角</strong>，t 保持为 t₀。';
  $('#c_state').innerHTML = state;

  const svg = $('#collapseStage');
  const { w, h } = vb(svg);
  clear(svg);
  const scale = Math.min((w - 40) / W, (h - 40) / H, 1.4);
  const tx = (w - W * scale) / 2, ty = (h - H * scale) / 2;
  const g = el('g', { transform: `translate(${tx} ${ty}) scale(${scale})` });

  // 外接矩形参考
  g.appendChild(el('rect', {
    x: 0, y: 0, width: W, height: H, fill: 'none',
    stroke: '#c9cede', 'stroke-width': 1, 'stroke-dasharray': '5 4',
    'vector-effect': 'non-scaling-stroke'
  }));
  // 平滑圆角形状
  g.appendChild(pathEl(buildSmoothRectPath(W, H, R, t0, xi), {
    fill: 'rgba(10,132,255,0.10)', stroke: COLOR.smooth, 'stroke-width': 2.5
  }));
  svg.appendChild(g);
}

/* ================================================================== *
 * ⑤ 局部 → 全局坐标映射
 * ================================================================== */
function renderMapping() {
  const svg = $('#mapStage');
  const { w, h } = vb(svg);
  clear(svg);

  const W = 300, H = 220, R = 70, t = 1, xi = 1;
  const scale = Math.min((w - 60) / W, (h - 80) / H, 1);
  const tx = (w - W * scale) / 2, ty = (h - H * scale) / 2;
  const g = el('g', { transform: `translate(${tx} ${ty}) scale(${scale})` });

  // 整体轮廓
  g.appendChild(pathEl(buildSmoothRectPath(W, H, R, t, xi), {
    fill: 'rgba(10,132,255,0.06)', stroke: COLOR.smooth, 'stroke-width': 2
  }));

  const horiz = computeCornerSide(R, t, xi);
  const vert = computeCornerSide(R, t, xi);
  const corners = {
    tl: { ox: 0, oy: 0, sx: 1, sy: 1, on: $('#m_tl').checked },
    tr: { ox: W, oy: 0, sx: -1, sy: 1, on: $('#m_tr').checked },
    br: { ox: W, oy: H, sx: -1, sy: -1, on: $('#m_br').checked },
    bl: { ox: 0, oy: H, sx: 1, sy: -1, on: $('#m_bl').checked }
  };
  const trans = (c, p) => [c.ox + c.sx * p[0], c.oy + c.sy * p[1]];

  for (const key in corners) {
    const c = corners[key];
    if (!c.on) continue;

    // 顶点
    g.appendChild(dot(c.ox, c.oy, 4 / scale, COLOR.vertex));
    // sx, sy 方向箭头（短）
    const aLen = 34;
    arrow(g, c.ox, c.oy, c.ox + c.sx * aLen, c.oy, '#ff9f0a', scale);
    arrow(g, c.ox, c.oy, c.ox, c.oy + c.sy * aLen, '#34c759', scale);
    g.appendChild(label(c.ox + c.sx * (aLen + 4) - (c.sx < 0 ? 14 : 0), c.oy + 4, 'x', { fill: '#ff9f0a', 'font-size': 11 / scale }));
    g.appendChild(label(c.ox - 4, c.oy + c.sy * (aLen + 12), 'y', { fill: '#34c759', 'font-size': 11 / scale }));

    // 该角的两个 P1（圆弧切点）
    const p1a = trans(c, horiz.P1);
    const p1b = trans(c, swap(vert.P1));
    [p1a, p1b].forEach((p) => g.appendChild(dot(p[0], p[1], 3.5 / scale, COLOR.p1, { stroke: '#fff', 'stroke-width': 1 / scale })));

    // 角标签
    g.appendChild(label(
      c.ox + c.sx * 12 - (c.sx < 0 ? 22 : 0),
      c.oy + c.sy * 20 + (c.sy < 0 ? 0 : 4),
      `${key}(${c.sx > 0 ? '+' : '−'},${c.sy > 0 ? '+' : '−'})`,
      { fill: '#3a3f4b', 'font-size': 11 / scale }
    ));
  }
  svg.appendChild(g);
}
function arrow(g, x1, y1, x2, y2, col, scale) {
  g.appendChild(seg(x1, y1, x2, y2, { stroke: col, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }));
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const ah = 7 / scale;
  const a1 = ang + Math.PI * 0.82, a2 = ang - Math.PI * 0.82;
  g.appendChild(seg(x2, y2, x2 + ah * Math.cos(a1), y2 + ah * Math.sin(a1), { stroke: col, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }));
  g.appendChild(seg(x2, y2, x2 + ah * Math.cos(a2), y2 + ah * Math.sin(a2), { stroke: col, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }));
}

/* ================================================================== *
 * ⑥ SVG 路径逐步生成
 * ================================================================== */
const ARG_COUNT = { M: 2, L: 2, H: 1, V: 1, C: 6, A: 7, Z: 0 };
function parsePath(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  const cmds = [];
  let i = 0, cur = [0, 0], start = [0, 0];
  while (i < tokens.length) {
    const c = tokens[i++];
    if (!(c in ARG_COUNT)) continue;
    const n = ARG_COUNT[c];
    const a = [];
    for (let j = 0; j < n; j++) a.push(parseFloat(tokens[i++]));
    const startPt = [cur[0], cur[1]];
    let end = [cur[0], cur[1]];
    if (c === 'M') { end = [a[0], a[1]]; start = [a[0], a[1]]; }
    else if (c === 'L') end = [a[0], a[1]];
    else if (c === 'H') end = [a[0], cur[1]];
    else if (c === 'V') end = [cur[0], a[0]];
    else if (c === 'C') end = [a[4], a[5]];
    else if (c === 'A') end = [a[5], a[6]];
    else if (c === 'Z') end = [start[0], start[1]];
    cmds.push({ cmd: c, args: a, start: startPt, end, raw: c + a.map((x) => fmt(x)).join(' ') });
    cur = end;
  }
  return cmds;
}
const CMD_DESC = {
  M: '移动起点 (Move)',
  L: '直线段 (Line)',
  H: '水平直线 (H)',
  V: '垂直直线 (V)',
  C: '三次贝塞尔 (Cubic)',
  A: '圆弧 (Arc)',
  Z: '闭合路径 (Close)'
};

const pathState = { cmds: [], idx: 0, timer: null, W: 0, H: 0, scale: 1, tx: 0, ty: 0 };

function rebuildPath() {
  const W = +$('#p_W').value, H = +$('#p_H').value, R = +$('#p_R').value;
  const t = +$('#p_t').value, xi = +$('#p_xi').value;
  $('#p_W_o').value = W; $('#p_H_o').value = H; $('#p_R_o').value = R;
  $('#p_t_o').value = t.toFixed(2); $('#p_xi_o').value = xi.toFixed(2);

  const d = buildSmoothRectPath(W, H, R, t, xi);
  pathState.cmds = parsePath(d);
  pathState.W = W; pathState.H = H;

  const svg = $('#pathStage');
  const { w, h } = vb(svg);
  pathState.scale = Math.min((w - 40) / W, (h - 40) / H, 1.4);
  pathState.tx = (w - W * pathState.scale) / 2;
  pathState.ty = (h - H * pathState.scale) / 2;

  $('#p_total').textContent = pathState.cmds.length;
  if (pathState.idx > pathState.cmds.length) pathState.idx = pathState.cmds.length;

  buildCmdList();
  renderPathStep();
}

function buildCmdList() {
  const box = $('#p_cmds');
  box.innerHTML = '';
  pathState.cmds.forEach((c, i) => {
    const row = document.createElement('div');
    row.className = 'cmd';
    row.dataset.i = i;
    row.innerHTML =
      `<span class="badge">${c.cmd}</span>` +
      `<span><span class="desc">${CMD_DESC[c.cmd] || c.cmd}</span> ` +
      `<span class="raw">${c.args.map((x) => fmt(x)).join(' ')}</span></span>`;
    row.addEventListener('click', () => { stopPlay(); pathState.idx = i + 1; renderPathStep(); });
    box.appendChild(row);
  });
}

function renderPathStep() {
  const svg = $('#pathStage');
  clear(svg);
  const { cmds, idx, scale, tx, ty } = pathState;
  const g = el('g', { transform: `translate(${tx} ${ty}) scale(${scale})` });

  // 外接框参考
  g.appendChild(el('rect', {
    x: 0, y: 0, width: pathState.W, height: pathState.H, fill: 'none',
    stroke: '#e6e8ef', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke'
  }));

  // 已绘制部分（0..idx-1）
  if (idx > 0) {
    const done = cmds.slice(0, idx).map((c) => c.raw).join('');
    g.appendChild(pathEl(done, { stroke: COLOR.smooth, 'stroke-width': 2.5 }));
  }

  // 当前段高亮 + 控制点
  if (idx > 0 && idx <= cmds.length) {
    const cur = cmds[idx - 1];
    if (cur.cmd !== 'M' && cur.cmd !== 'Z') {
      const single = `M${fmt(cur.start[0])} ${fmt(cur.start[1])}${cur.raw}`;
      g.appendChild(pathEl(single, { stroke: '#fab387', 'stroke-width': 4 }));
    }
    // 贝塞尔控制点
    if (cur.cmd === 'C') {
      const [x1, y1, x2, y2] = cur.args;
      g.appendChild(seg(cur.start[0], cur.start[1], x1, y1, { stroke: COLOR.bez, 'stroke-width': 1, 'stroke-dasharray': '3 3', 'vector-effect': 'non-scaling-stroke' }));
      g.appendChild(seg(x2, y2, cur.end[0], cur.end[1], { stroke: COLOR.bez, 'stroke-width': 1, 'stroke-dasharray': '3 3', 'vector-effect': 'non-scaling-stroke' }));
      g.appendChild(dot(x1, y1, 3.5 / scale, COLOR.bez));
      g.appendChild(dot(x2, y2, 3.5 / scale, COLOR.bez));
    }
    // 当前段终点
    g.appendChild(dot(cur.end[0], cur.end[1], 4 / scale, '#fab387', { stroke: '#fff', 'stroke-width': 1 / scale }));
  } else if (idx === 0 && cmds.length) {
    // 仅起点
    g.appendChild(dot(cmds[0].end[0], cmds[0].end[1], 4 / scale, COLOR.smooth, { stroke: '#fff', 'stroke-width': 1 / scale }));
  }

  svg.appendChild(g);

  // 更新计数 + 列表高亮 + d 字符串
  $('#p_idx').textContent = idx;
  document.querySelectorAll('#p_cmds .cmd').forEach((row) => {
    row.classList.toggle('active', +row.dataset.i === idx - 1);
  });
  const active = $(`#p_cmds .cmd[data-i="${idx - 1}"]`);
  if (active) active.scrollIntoView({ block: 'nearest' });

  renderDString();
  $('#p_prev').disabled = idx <= 0;
  $('#p_next').disabled = idx >= cmds.length;
}

function renderDString() {
  const box = $('#p_dstring');
  box.innerHTML = '';
  pathState.cmds.forEach((c, i) => {
    const span = document.createElement('span');
    span.className = 'tok' + (i === pathState.idx - 1 ? ' active' : '');
    span.innerHTML = `<span class="op">${c.cmd}</span>${c.args.map((x) => fmt(x)).join(' ')} `;
    box.appendChild(span);
  });
}

function stopPlay() {
  if (pathState.timer) { clearInterval(pathState.timer); pathState.timer = null; $('#p_play').textContent = '▶ 自动播放'; }
}

function bindPath() {
  ['p_W', 'p_H', 'p_R', 'p_t', 'p_xi'].forEach((id) =>
    $('#' + id).addEventListener('input', () => { stopPlay(); rebuildPath(); }));

  $('#p_next').addEventListener('click', () => {
    stopPlay();
    if (pathState.idx < pathState.cmds.length) { pathState.idx++; renderPathStep(); }
  });
  $('#p_prev').addEventListener('click', () => {
    stopPlay();
    if (pathState.idx > 0) { pathState.idx--; renderPathStep(); }
  });
  $('#p_all').addEventListener('click', () => { stopPlay(); pathState.idx = pathState.cmds.length; renderPathStep(); });
  $('#p_play').addEventListener('click', () => {
    if (pathState.timer) { stopPlay(); return; }
    if (pathState.idx >= pathState.cmds.length) pathState.idx = 0;
    $('#p_play').textContent = '⏸ 暂停';
    pathState.timer = setInterval(() => {
      if (pathState.idx >= pathState.cmds.length) { stopPlay(); return; }
      pathState.idx++; renderPathStep();
    }, 650);
  });
}

/* ================================================================== *
 * 绑定与初始化
 * ================================================================== */
function bind(ids, fn) { ids.forEach((id) => $('#' + id).addEventListener('input', fn)); }

function init() {
  renderIntro();

  bind(['a_R', 'a_t', 'a_xi'], renderAnatomy);
  ['a_showCircle', 'a_showHull', 'a_showLabels'].forEach((id) => $('#' + id).addEventListener('change', renderAnatomy));
  renderAnatomy();

  bind(['f_R', 'f_t', 'f_xi'], renderFormula);
  renderFormula();

  bind(['c_W', 'c_H', 'c_R', 'c_t', 'c_xi'], renderCollapse);
  renderCollapse();

  ['m_tl', 'm_tr', 'm_br', 'm_bl'].forEach((id) => $('#' + id).addEventListener('change', renderMapping));
  renderMapping();

  bindPath();
  rebuildPath();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
