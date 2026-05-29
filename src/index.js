/**
 * smooth-corner: 平滑圆角 Web 组件库
 *
 * 暴露：
 *   - buildSmoothRectPath: 生成 SVG path
 *   - SmoothCornerBox 自定义元素 <smooth-corner-box>
 *   - applySmoothCorner / removeSmoothCorner：把任意 DOM 节点设置为平滑圆角
 */
export { buildSmoothRectPath, computeCornerSide, computeEffectiveT } from './core/smoothCorner.js';
export { SmoothCornerBox, registerSmoothCorner } from './component/SmoothCornerBox.js';
export { applySmoothCorner, removeSmoothCorner } from './component/applySmoothCorner.js';
