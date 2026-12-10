import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base: './' 使用相對路徑，部署到任何 GitHub Pages repo 名稱都不需修改。
export default defineConfig({
  base: './',
  plugins: [react()],
  // KaTeX 與中文字型打包後主程式約 600 kB，屬預期大小
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
