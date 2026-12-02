/**
 * BalanceCard — live Arc Testnet ERC-20 USDC balance.
 *
 * Uses a standalone viem publicClient — no wagmi connector routing.
 * Wagmi's useReadContract routes eth_call through the connected wallet's
 * EIP-1193 provider, which rejects calls for unknown chains (Arc Testnet).
 * The standalone client has no connector — it calls the RPC directly.
 *
 * Same-origin /rpc proxy (netlify.toml) used on Netlify to bypass
 * Brave Shields blocking third-party fetch() on Android.
 */

import { useLang } from '@/lib/langContext'
import { useAccount } from 'wagmi'
import { createPublicClient, http, erc20Abi } from 'viem'
import { useQuery } from '@tanstack/react-query'
import { RefreshCw, AlertTriangle, Wifi } from 'lucide-react'
import { TokenUSDC } from '@web3icons/react'
// Arc Testnet constants — inline to avoid missing @/onchain-facts module
const ARC_TESTNET_CHAIN_ID = 5042002
const USDC_ADDRESS = '0x3600000000000000000000000000000000000000' as const
const USDC_DECIMALS = 6
const ARC_CHAIN_NAME = 'Arc Testnet'

// Always call rpc.testnet.arc.io directly.
// The Arc Testnet RPC returns CORS headers that allow the Netlify domain —
// verified by live probe (access-control-allow-origin matches both Netlify URLs).
// The /rpc proxy in netlify.toml is blocked by Netlify's auth wall (HTTP 401)
// before the redirect rule fires, so the proxy must not be used.
const RPC_URL = 'https://rpc.testnet.arc.io'

const arcPublicClient = createPublicClient({
  chain: {
    id: ARC_TESTNET_CHAIN_ID,
    name: ARC_CHAIN_NAME,
    nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
    rpcUrls: { default: { http: [RPC_URL] } },
  },
  transport: http(RPC_URL),
})

export function BalanceCard() {
  const { t } = useLang()
  const { address } = useAccount()

  const { data: rawBalance, isLoading, isFetching, error: readError, refetch } = useQuery({
    queryKey: ['usdc-balance', address],
    queryFn: async () => {
      if (!address) return null
      return arcPublicClient.readContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [address],
      })
    },
    enabled: !!address,
    refetchInterval: 8_000,
    staleTime: 4_000,
  })

  const formatted = rawBalance !== undefined && rawBalance !== null
    ? (Number(rawBalance) / 10 ** USDC_DECIMALS).toFixed(4)
    : null

  const errorMessage = readError
    ? (readError as { shortMessage?: string }).shortMessage ?? readError.message.split('\n')[0] ?? 'Balance read failed'
    : null

  return (
    <div
      className="rounded-3xl overflow-hidden"
      style={{
        background: 'linear-gradient(135deg,#0E2A20 0%,#143A2D 40%,#0e2a1e 100%)',
        border: '1px solid rgba(230,193,104,0.3)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
      }}
    >
      {/* Top accent stripe */}
      <div style={{ height: '2px', background: 'linear-gradient(90deg,#E6C168,#FBF5E6,rgba(230,193,104,0.2))' }} />

      <div className="p-4">
        {/* Label row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'rgba(230,193,104,0.15)', border: '1px solid rgba(230,193,104,0.25)' }}
              aria-hidden="true"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <rect x="2" y="4" width="12" height="9" rx="2" stroke="#E6C168" strokeWidth="1.4"/>
                <path d="M5 4V3a1 1 0 011-1h4a1 1 0 011 1v1" stroke="#E6C168" strokeWidth="1.4"/>
                <circle cx="8" cy="8.5" r="1.5" fill="#E6C168"/>
              </svg>
            </div>
            <p className="text-[13px] font-bold uppercase tracking-widest" style={{ color: 'rgba(251,245,230,0.82)', letterSpacing: '0.12em' }}>
              Available Balance
            </p>
          </div>
          {!!address && (
            <button
              onClick={() => { void refetch() }}
              disabled={isFetching}
              aria-label="Refresh balance"
              className="flex items-center justify-center rounded-lg transition-all"
              style={{
                width: '32px', height: '32px',
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(230,193,104,0.2)',
                opacity: isFetching ? 0.4 : 1,
                cursor: isFetching ? 'not-allowed' : 'pointer',
              }}
            >
              <RefreshCw
                className="size-3.5"
                style={{ color: 'rgba(251,245,230,0.84)', animation: isFetching ? 'spin 1s linear infinite' : undefined }}
              />
            </button>
          )}
        </div>

        {/* Balance content */}
        {!address ? (
          <div className="py-2">
            <p
              className="font-bold"
              style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '2.5rem', color: 'rgba(251,245,230,0.2)', letterSpacing: '-0.03em' }}
            >
              — —
            </p>
            <p className="text-[13px] mt-2" style={{ color: 'rgba(251,245,230,0.78)' }}>
              Connect wallet to see your balance
            </p>
          </div>
        ) : isLoading ? (
          <div className="py-2">
            <div className="h-10 w-44 rounded-xl animate-pulse mb-2" style={{ background: 'rgba(255,255,255,0.08)' }} />
            <div className="h-3 w-28 rounded-md animate-pulse" style={{ background: 'rgba(255,255,255,0.05)' }} />
          </div>
        ) : errorMessage ? (
          <div className="py-1">
            <div className="flex items-center gap-2 mb-1.5">
              <AlertTriangle className="size-4 shrink-0" style={{ color: 'var(--danger)' }} />
              <span className="text-[15px] font-bold" style={{ color: 'var(--danger)' }}>{t('bal.unavailable')}</span>
            </div>
            <p className="text-[13px] leading-relaxed mb-3" style={{ color: 'rgba(251,245,230,0.78)' }}>{errorMessage}</p>
            <button
              onClick={() => { void refetch() }}
              className="text-[13px] font-bold px-4 py-2 rounded-xl"
              style={{
                background: 'rgba(230,193,104,0.15)',
                color: 'var(--accent)',
                border: '1px solid rgba(230,193,104,0.35)',
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <div>
            {/* Main balance figure */}
            <div className="flex items-end gap-2.5 mb-2">
              <TokenUSDC variant="branded" size={32} className="mb-1 shrink-0" />
              <span
                className="font-bold tabular-nums leading-none"
                style={{
                  fontFamily: 'Space Grotesk, sans-serif',
                  fontSize: '2.6rem',
                  background: 'var(--gold-gradient)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.65))',
                  letterSpacing: '-0.04em',
                  opacity: isFetching ? 0.5 : 1,
                  transition: 'opacity 0.3s',
                }}
              >
                {formatted ?? '—'}
              </span>
              <span
                className="font-bold mb-1"
                style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1.1rem', color: 'rgba(251,245,230,0.8)', letterSpacing: '-0.01em' }}
              >
                USDC
              </span>
            </div>

            {/* Status row */}
            <div className="flex items-center gap-1.5">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: 'var(--success)', boxShadow: '0 0 6px rgba(90,173,122,0.7)' }}
                aria-hidden="true"
              />
              <p className="text-[13px] font-medium" style={{ color: 'rgba(251,245,230,0.82)' }}>
                Connected · {ARC_CHAIN_NAME}
              </p>
              <Wifi className="size-3 ml-auto" style={{ color: 'rgba(90,173,122,0.6)' }} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
