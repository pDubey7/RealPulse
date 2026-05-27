import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During local dev, proxy /api and /ws to the gateway so the frontend uses
// the same relative paths it will use behind nginx in production.
export default defineConfig({
  plugins: [react()],
  // sockjs-client expects a Node-style `global` object in the browser.
  define: {
    global: 'globalThis',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          map: ['leaflet', 'react-leaflet', 'leaflet.heat'],
          charts: ['recharts'],
          motion: ['framer-motion', 'gsap'],
          ws: ['@stomp/stompjs', 'sockjs-client'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/ws': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
