/**
 * wagmi + Reown AppKit configuration — NaiKiDukaan
 * Built with Arc Studio — https://studio.arc.io
 *
 * Uses Reown AppKit with WagmiAdapter.
 * Arc Testnet (chain ID 5042002) is defined via defineChain since it is not
 * in @reown/appkit/networks. All RPC and explorer values come from
 * the verified Arc Studio onchain-facts registry.
 *
 * Brave Wallet on Android connects as an injected provider (EIP-6963).
 * WalletConnect (VITE_REOWN_PROJECT_ID) additionally enables MetaMask Mobile,
 * Rainbow, OKX, Trust, Bitget, and Coinbase Wallet app.
 */

import { http } from 'wagmi'
import { mainnet, defineChain } from '@reown/appkit/networks'
import type { AppKitNetwork } from '@reown/appkit/networks'
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import { createAppKit } from '@reown/appkit/react'
import { registerChain } from './tracing'

// ── Arc Testnet ─────────────────────────────────────────────────────────────
// Defined here because Arc Testnet is not in @reown/appkit/networks.
// Values match @/onchain-facts exactly — do not hand-edit these.
export const arcTestnetChain = defineChain({
  id: 5042002,
  caipNetworkId: 'eip155:5042002',
  chainNamespace: 'eip155',
  name: 'Arc Testnet',
  nativeCurrency: {
    name: 'USDC',
    symbol: 'USDC',
    decimals: 18, // native gas view — payments use ERC-20 (6 decimals)
  },
  rpcUrls: {
    default: { http: ['https://rpc.testnet.arc.io'] },
  },
  blockExplorers: {
    default: { name: 'Arc Explorer', url: 'https://explorer.testnet.arc.io' },
  },
  testnet: true,
})

// Pre-register chain RPC URL so trace events show the correct chain name
registerChain(arcTestnetChain.id, 'https://rpc.testnet.arc.io')

// ── Project ID ───────────────────────────────────────────────────────────────
// A Reown / WalletConnect project id is a PUBLIC identifier (it ships in every
// browser bundle), not a secret. Order: VITE_REOWN_PROJECT_ID, then
// NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID, then the default below so hosts that
// build without a .env file (e.g. Git-connected Vercel) still work.
// In the Reown dashboard, allow every domain this app runs on.
const DEFAULT_PROJECT_ID = 'ee6f9f911e1b0b8526ce31bc2660ee13'
const projectId =
  (import.meta.env.VITE_REOWN_PROJECT_ID as string | undefined)?.trim() ||
  (import.meta.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID as string | undefined)?.trim() ||
  DEFAULT_PROJECT_ID

// ── Networks ─────────────────────────────────────────────────────────────────
// Arc Testnet is the primary chain. Mainnet is included for ENS resolution only.
const networks: [AppKitNetwork, ...AppKitNetwork[]] = [arcTestnetChain, mainnet]

// ── WagmiAdapter ─────────────────────────────────────────────────────────────
// WagmiAdapter enables EIP-6963 wallet discovery by default — Brave Wallet
// announces itself as 'com.brave.wallet' and appears automatically.
export const wagmiAdapter = new WagmiAdapter({
  projectId,
  networks,
  transports: {
    [arcTestnetChain.id]: http('https://rpc.testnet.arc.io'),
    [mainnet.id]: http(),
  },
})

// ── AppKit modal ─────────────────────────────────────────────────────────────
// createAppKit is called once at module level — never inside a React component.
createAppKit({
  adapters: [wagmiAdapter],
  networks,
  projectId,
  metadata: {
    name: 'NaiKiDukaan',
    description: 'Premium barber shop payments powered by USDC on Arc Testnet',
    url: typeof window !== 'undefined' ? window.location.origin : 'https://arc.io',
    icons: ['https://arc.io/favicon.ico'],
  },
  // The modal is opened ONLY by the user tapping a connect button (AppKitButton).
  // Nothing in the app calls open() on load, and extra features stay off so no
  // additional widgets or network calls run in the background.
  features: {
    analytics: false,
    email: false,
    socials: false,
    onramp: false,
    swaps: false,
  },
  // allWallets: SHOW ensures the "All Wallets" button is always visible.
  // On Android Brave with internet, Brave appears first (EIP-6963 + featuredWalletIds).
  // In sandbox/offline, the list falls back to MetaMask + Trust (network fetch fails).
  allWallets: 'SHOW',
  // Verified wallet IDs from Reown's ConstantsUtil.ts registry.
  // These IDs require a successful network call to cloud.reown.com to render.
  featuredWalletIds: [
    '163d2cf19babf05eb8962e9748f9ebe613ed52ebf9c8107c9a0f104bfcf161b3', // Brave (verified)
    'c57ca95b47569778a828d19178114f4db188b89b763c899ba0be274e97267d96', // MetaMask
    '4622a2b2d6af1c9844944291e5e7351a6aa24cd7b23099efac1b2fd875da31a0', // Trust
    '1ae92b26df02f0abca6304df07debccd18262fdf5fe82daa81593582dac9a369', // Rainbow
    'fd20dc426fb37566d803205b19bbc1d4096b248ac04548e3cfb6b3a38bd033aa', // Coinbase
  ],
  themeMode: 'dark',
  themeVariables: {
    '--w3m-accent': '#C9A84C',
    '--w3m-color-mix': '#0a0a0a',
    '--w3m-color-mix-strength': 40,
    '--w3m-font-family': "'DM Sans', sans-serif",
    '--w3m-border-radius-master': '4px',
  },
})

// ── Exports ───────────────────────────────────────────────────────────────────
// wagmiAdapter.wagmiConfig replaces the old `config` export — all other files
// that import `config` from here continue to compile without changes.
export const config = wagmiAdapter.wagmiConfig

/** True when a Reown Project ID is configured. */
export const walletConnectReady = Boolean(projectId)
