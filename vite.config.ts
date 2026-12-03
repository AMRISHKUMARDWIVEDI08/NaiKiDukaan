import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// Shown in feedback reports so a bug can be matched to a deployment (Vercel provides the commit).
const APP_VERSION = (process.env.VERCEL_GIT_COMMIT_SHA ?? 'dev').slice(0, 7)

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  // Public values only. NEXT_PUBLIC_* is accepted so the WalletConnect id can use either name.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [react(), nodePolyfills()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      '@tanstack/react-query',
      'wagmi',
      'wagmi/chains',
      'wagmi/connectors',
      'viem',
      'viem/chains',
      '@reown/appkit',
      '@reown/appkit/react',
      '@reown/appkit/networks',
      '@reown/appkit-adapter-wagmi',
      'framer-motion',
      'lucide-react',
      'sonner',
      'clsx',
      'tailwind-merge',
      'vite-plugin-node-polyfills/shims/buffer',
      'vite-plugin-node-polyfills/shims/global',
      'vite-plugin-node-polyfills/shims/process',
    ],
    // Prevent Vite from re-bundling AppKit on every HMR cycle
    exclude: ['connectkit'],
  },
  server: {
    allowedHosts: true,
    cors: true,
    // The booking API (server/) runs separately: bun run server. /api reaches it through this proxy.
    proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: false } },
  },
})
