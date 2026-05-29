import { defineConfig } from 'vite'

/**
 * 同一份配置同时支持：
 *   - npm run dev / preview      → 跑 demo 站点 (默认)
 *   - npm run build:lib          → 打包组件库 (lib 模式)
 *   - npm run build              → 打包 demo 静态站点
 */
export default defineConfig(({ mode }) => {
  if (mode === 'lib') {
    return {
      build: {
        outDir: 'dist',
        sourcemap: true,
        emptyOutDir: true,
        lib: {
          entry: 'src/index.js',
          name: 'SmoothCorner',
          fileName: (format) => `smooth-corner.${format}.js`,
          formats: ['es', 'umd']
        }
      }
    }
  }

  return {
    root: '.',
    server: { port: 5173, open: false },
    build: { outDir: 'demo-dist', emptyOutDir: true }
  }
})
