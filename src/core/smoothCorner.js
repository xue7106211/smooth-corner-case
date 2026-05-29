/**
 * 平滑圆角 (Smooth Corner / G2 连续圆角) 核心算法
 *
 * 思想：在普通圆角（圆弧 + 直线 G1 连续）的基础上，
 * 在圆弧两端各加一段三次贝塞尔曲线，使连接点处曲率连续 (G2)。
 *
 * 一个圆角（按顺时针顺序）由：
 *   直边 → P4 → 三次贝塞尔(P3, P2, P1) → 圆弧 → P1' → 三次贝塞尔(P2', P3', P4') → 下一直边
 * 组成。其中带 ' 的点位于「另一方向」，不带 ' 的点位于当前方向。
 *
 * 关键公式（以局部坐标系，原点为直角顶点，沿当前直边方向为 x 轴，垂直方向为 y 轴）：
 *   θ   = π * t / 4              // P1 在圆上离切点的圆心角
 *   p   = R * (1 - tan(θ/2))     // P2.x（在直边 / x 轴上）
 *   m   = R * (1 - sin θ)        // P1.x
 *   n   = R * (1 - cos θ)        // P1.y
 *   x   = 3R*tan(θ/2) / [2(1+cosθ)]                 // |P2P3|
 *   k   = 2(ξt+tan(θ/2))(1+cosθ) / [3*tan(θ/2)] - 1 // y/x
 *   y   = k * x                                     // |P3P4|
 *   R'  = (1+ξt) * R = p + x + y                    // 等效圆角半径
 *
 * 圆心 Q 在局部坐标 (R, R) 处。
 *
 * 参数：
 *   R  : 用户期望的圆角半径
 *   t  : 平滑程度 ∈ [0, 1]，0 = 普通圆角，1 = 全贝塞尔（最平滑）
 *   ξ  : 平滑因子 ξ ≥ 0，调节贝塞尔曲线对直线段的「消耗」长度
 *
 * 坍缩规则（边长 L 不足容纳两个 R' 时）：
 *   w0 = 2 * (1+ξt0) * R
 *     L >= w0     → t = t0       （正常）
 *     2R < L < w0 → t = (L/(2R) - 1) / ξ
 *     L <= 2R     → t = 0         （直线消失，仅留圆弧 → 胶囊；当 w=h=2R 时为正圆）
 */

const QUARTER_PI = Math.PI / 4;

/**
 * 给定 R, t0, ξ, 与该方向的边长 L，返回这一方向实际生效的 t。
 */
export function computeEffectiveT(R, t0, xi, L) {
  if (R <= 0) return 0;
  if (xi <= 0) {
    // ξ = 0 时 R' 永远等于 R：只要 L >= 2R 即正常，否则降为 0
    return L >= 2 * R ? t0 : 0;
  }
  const w0 = 2 * (1 + xi * t0) * R;
  if (L >= w0) return t0;
  if (L <= 2 * R) return 0;
  const t = (L / (2 * R) - 1) / xi;
  return Math.max(0, Math.min(t0, t));
}

/**
 * 计算单方向上的圆角控制点（局部坐标）。
 * 返回的所有点都用于「沿 x 轴方向」绘制贝塞尔。
 */
export function computeCornerSide(R, t, xi) {
  if (R <= 0) {
    return zeroSide();
  }
  if (t <= 0) {
    // 普通圆角退化：贝塞尔为 0 长度，所有 P1..P4 = (R, 0)；圆弧为 1/4 圆
    return {
      R,
      t: 0,
      theta: 0,
      Rprime: R,
      P1: [R, 0],
      P2: [R, 0],
      P3: [R, 0],
      P4: [R, 0],
      hasBezier: false
    };
  }

  const theta = QUARTER_PI * t;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const tanHalf = Math.tan(theta / 2);

  const p = R * (1 - tanHalf);
  const m = R * (1 - sinT);
  const n = R * (1 - cosT);
  const x = (3 * R * tanHalf) / (2 * (1 + cosT));
  const k = (2 * (xi * t + tanHalf) * (1 + cosT)) / (3 * tanHalf) - 1;
  const y = k * x;
  const Rprime = (1 + xi * t) * R;

  return {
    R,
    t,
    theta,
    Rprime,
    P1: [m, n],
    P2: [p, 0],
    P3: [p + x, 0],
    P4: [p + x + y, 0],
    hasBezier: true
  };
}

function zeroSide() {
  return {
    R: 0, t: 0, theta: 0, Rprime: 0,
    P1: [0, 0], P2: [0, 0], P3: [0, 0], P4: [0, 0],
    hasBezier: false
  };
}

/**
 * 主入口：把矩形 (w, h) 与圆角 (R, t, ξ) 转为 SVG path 字符串。
 *
 * 设计要点：
 *   - R 自动 clamp 到 min(w/2, h/2)
 *   - 横向（顶/底边方向）和纵向（左/右边方向）独立计算 t（依据各自边长 w / h）
 *   - 一个角由「横向贝塞尔 + 圆弧 + 纵向贝塞尔」构成；对侧的角对称镜像
 */
export function buildSmoothRectPath(w, h, R, t0 = 1, xi = 1) {
  if (w <= 0 || h <= 0) return '';

  const R0 = Math.max(0, Math.min(R, Math.min(w, h) / 2));
  if (R0 <= 0) {
    return `M0 0H${fmt(w)}V${fmt(h)}H0Z`;
  }

  const tH = computeEffectiveT(R0, t0, xi, w);
  const tV = computeEffectiveT(R0, t0, xi, h);

  const horiz = computeCornerSide(R0, tH, xi);
  const vert = computeCornerSide(R0, tV, xi);

  const RhP = horiz.Rprime;
  const RvP = vert.Rprime;

  // 把纵向控制点的「沿其轴的 x」映射回全局空间时，要把分量交换：
  //   纵向局部 (a, b) → 全局相对直角顶点的 (b, a)
  const swap = (p) => [p[1], p[0]];

  // 4 个直角顶点 + 当前角的局部坐标系朝向
  // sx, sy 用于把局部 (x, y) 翻折到对应象限
  const corners = {
    tl: { ox: 0, oy: 0, sx: 1, sy: 1 },
    tr: { ox: w, oy: 0, sx: -1, sy: 1 },
    br: { ox: w, oy: h, sx: -1, sy: -1 },
    bl: { ox: 0, oy: h, sx: 1, sy: -1 }
  };

  // 把局部点 (lx, ly) 映射到全局坐标
  const trans = (c, p) => [c.ox + c.sx * p[0], c.oy + c.sy * p[1]];

  // 顺时针绘制：从左上角的横向 P4 出发
  let d = `M${fmt(horiz.P4[0])} 0`;

  // 顶边 → 右上角横向 P4
  d += `L${fmt(w - RhP)} 0`;

  // 右上角：进入贝塞尔(横向, 反向) → 圆弧 → 离开贝塞尔(纵向, 正向)
  d += corner(corners.tr, horiz, vert, swap, trans, R0);

  // 右边 → 右下角纵向 P4
  d += `L${fmt(w)} ${fmt(h - RvP)}`;

  // 右下角：进入贝塞尔(纵向反向) → 圆弧 → 离开贝塞尔(横向正向)
  d += corner(corners.br, vert, horiz, swap, trans, R0, /* enterIsVert */ true);

  // 底边 → 左下角横向 P4
  d += `L${fmt(RhP)} ${fmt(h)}`;

  // 左下角：横向反向 → 圆弧 → 纵向正向
  d += corner(corners.bl, horiz, vert, swap, trans, R0);

  // 左边 → 左上角纵向 P4
  d += `L0 ${fmt(RvP)}`;

  // 左上角：纵向反向 → 圆弧 → 横向正向
  d += corner(corners.tl, vert, horiz, swap, trans, R0, /* enterIsVert */ true);

  d += 'Z';
  return d;
}

/**
 * 输出一个圆角的 SVG 命令片段。
 *
 * 起点：上一段 L 命令已经把笔放在「进入侧的 P4」的全局位置。
 * 结束：曲线终点是「离开侧的 P4」的全局位置。
 *
 * 进入贝塞尔：从 P4_in → P3_in → P2_in → P1_in (顺时针，所以是 reverse)
 * 圆弧：       从 P1_in → P1_out
 * 离开贝塞尔：从 P1_out → P2_out → P3_out → P4_out
 */
function corner(c, enterSide, exitSide, swap, trans, R, enterIsVert = false) {
  // 进入侧的局部点（在「进入方向轴」上）
  // - enterIsVert = false（默认）：进入侧是横向，沿当前角的 x 轴
  // - enterIsVert = true ：进入侧是纵向，沿当前角的 y 轴 → 局部坐标需要 swap
  const ePoint = (P) => (enterIsVert ? swap(P) : P);
  const xPoint = (P) => (enterIsVert ? P : swap(P));

  // 进入贝塞尔的控制点和终点（顺时针看，从 P4 → P3 → P2 → P1）
  const cp1 = trans(c, ePoint(enterSide.P3));
  const cp2 = trans(c, ePoint(enterSide.P2));
  const arcStart = trans(c, ePoint(enterSide.P1));

  // 圆弧终点（离开方向上的 P1）
  const arcEnd = trans(c, xPoint(exitSide.P1));

  // 离开贝塞尔（P1 → P2 → P3 → P4）
  const cp3 = trans(c, xPoint(exitSide.P2));
  const cp4 = trans(c, xPoint(exitSide.P3));
  const end = trans(c, xPoint(exitSide.P4));

  let s = '';

  if (enterSide.hasBezier) {
    s += `C${fmt(cp1[0])} ${fmt(cp1[1])} ${fmt(cp2[0])} ${fmt(cp2[1])} ${fmt(arcStart[0])} ${fmt(arcStart[1])}`;
  } else {
    s += `L${fmt(arcStart[0])} ${fmt(arcStart[1])}`;
  }

  // 圆弧（顺时针 → sweep = 1）
  s += `A${fmt(R)} ${fmt(R)} 0 0 1 ${fmt(arcEnd[0])} ${fmt(arcEnd[1])}`;

  if (exitSide.hasBezier) {
    s += `C${fmt(cp3[0])} ${fmt(cp3[1])} ${fmt(cp4[0])} ${fmt(cp4[1])} ${fmt(end[0])} ${fmt(end[1])}`;
  } else {
    s += `L${fmt(end[0])} ${fmt(end[1])}`;
  }

  return s;
}

/**
 * 数值格式化：保留至 4 位小数并去掉冗余 0。
 */
function fmt(n) {
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(4)).toString();
}
