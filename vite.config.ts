/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const APP_NAME = '맥체인 성경 읽기';

/**
 * 앱이 놓일 주소의 경로. GitHub Pages는 https://아이디.github.io/저장소이름/ 에 올라가므로
 * 배포할 때 BASE_PATH=/저장소이름/ 을 넘긴다 (.github/workflows/deploy.yml). 로컬에서는 '/'.
 * 주의: 배포 주소(저장소 이름)를 바꾸면 기기에 저장된 기록이 새 주소로 따라오지 않는다.
 */
declare const process: { env: Record<string, string | undefined> };
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 새 버전은 사용자가 [지금 바꾸기]를 누르거나, 앱을 완전히 닫았다 열 때 적용된다.
      // (메모를 쓰는 도중에 저절로 새로 고쳐지지 않도록)
      registerType: 'prompt',
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: '《맥체인 수업》 52스텝 순서로 성경 1,189장을 한 장씩 읽어 가는 앱',
        lang: 'ko',
        dir: 'ltr',
        start_url: base,
        scope: base,
        id: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#F7F3EA',
        theme_color: '#F7F3EA',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 인터넷 없이도 글꼴까지 그대로 보이도록 화면, 글꼴(woff2), 아이콘을 모두 미리 저장한다.
        // 옛 브라우저용 woff는 빼서 처음 설치할 때 받는 양을 줄인다.
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,ico}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
