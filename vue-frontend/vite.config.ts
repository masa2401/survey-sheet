import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { URL, fileURLToPath } from 'node:url'
import vueDevTools from 'vite-plugin-vue-devtools'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/',
  plugins: [vue(), vueDevTools(), tailwindcss()],
  build: {
    // 画面に同梱したライブラリの著作権の表示を、ビルド結果に入れる
    license: { fileName: 'third-party-licenses.md' },
  },
  server: {
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8080',
    },
    // compose の中では、Gotenberg が http://frontend:5173 でページを開く
    allowedHosts: ['frontend'],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    env: {
      TZ: 'Asia/Tokyo',
    },
    setupFiles: ['./vitest.setup.ts'],
    restoreMocks: true,
    exclude: [...configDefaults.exclude, '**/e2e/**'],
    coverage: {
      exclude: [
        ...(configDefaults.coverage?.exclude ?? []),
        'src/views/NotFound.vue',
        // shadcn-vue が生成したコンポーネント。自前のロジックを持たないため計測対象外にする
        'src/components/ui/**',
      ],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
