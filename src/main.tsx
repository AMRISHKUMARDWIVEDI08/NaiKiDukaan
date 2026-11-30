/*
 *  ███████╗████████╗██╗   ██╗██████╗ ██╗ ██████╗
 *  ██╔════╝╚══██╔══╝██║   ██║██╔══██╗██║██╔═══██╗
 *  ███████╗   ██║   ██║   ██║██║  ██║██║██║   ██║
 *  ╚════██║   ██║   ██║   ██║██║  ██║██║██║   ██║
 *  ███████║   ██║   ╚██████╔╝██████╔╝██║╚██████╔╝
 *  ╚══════╝   ╚═╝    ╚═════╝ ╚═════╝ ╚═╝ ╚═════╝
 *
 *  Built with Arc Studio
 *  https://studio.arc.io
 */

import './tracing'
import './console-capture'
import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { WagmiProvider } from 'wagmi'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
// config.ts calls createAppKit() at module level — no provider wrapper needed.
// Imported dynamically so AppKit's heavy Lit bundle doesn't block first paint.
import { config } from './config'
import App from './App'

const queryClient = new QueryClient()

// Guard against HMR calling createRoot twice on the same container.
// Without this, rapid reloads of main.tsx corrupt the React root and produce
// a blank white screen.
const rootEl = document.getElementById('root')!
if (!rootEl.dataset.reactRoot) {
  rootEl.dataset.reactRoot = 'true'
  createRoot(rootEl).render(
    <StrictMode>
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          <App />
          <Toaster position="top-center" />
        </QueryClientProvider>
      </WagmiProvider>
    </StrictMode>,
  )
}
