/**
 * MerchantRefund: "Process refund" for a paid booking that was declined or cancelled.
 *
 * The payment contract cannot reverse a payment (customers pay the shop wallet
 * directly), so a refund is a normal USDC transfer from the shop wallet to the
 * customer's VERIFIED payer address. The merchant either sends it from the connected
 * shop wallet here, or sends it themselves and pastes the transaction hash. Either way
 * the server reads the transaction on Arc Testnet and the booking stays "Refund
 * pending" until it confirms the right token, amount and destination. No private key
 * is ever requested or stored.
 */
import { useState } from 'react'
import { toast } from 'sonner'
import { useAccount, useConfig, useSwitchChain, useWriteContract } from 'wagmi'
import { waitForTransactionReceipt } from 'wagmi/actions'
import { erc20Abi, parseUnits } from 'viem'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/lib/api'
import { recordRefund, type BookingDto } from '@/lib/bookings'

const ARC_CHAIN_ID = 5042002
const USDC = '0x3600000000000000000000000000000000000000' as const
const HASH_RE = /^0x[0-9a-fA-F]{64}$/

export function MerchantRefund({ booking, shopWallet, onDone }: { booking: BookingDto; shopWallet: string; onDone: () => void }) {
  const { address, chainId } = useAccount()
  const config = useConfig()
  const { switchChainAsync } = useSwitchChain()
  const { writeContractAsync } = useWriteContract()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<'send' | 'verify' | null>(null)
  const [manualHash, setManualHash] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const payer = booking.payerWallet
  const onShopWallet = Boolean(address && address.toLowerCase() === shopWallet.toLowerCase())

  const submit = async (hash: string) => {
    setBusy('verify')
    setMessage(null)
    try {
      for (let i = 0; i < 12; i++) {
        const r = await recordRefund(booking.id, hash)
        if (r.verification === 'verified') {
          toast.success('Refund verified on Arc Testnet.')
          onDone()
          return
        }
        await new Promise(resolve => setTimeout(resolve, 2500))
      }
      setMessage('The transaction is not visible on Arc Testnet yet. The booking stays Refund pending. Try "Verify refund" again shortly.')
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'Could not verify the refund.')
    } finally {
      setBusy(null)
    }
  }

  const sendFromWallet = async () => {
    if (!payer) return
    setBusy('send')
    setMessage(null)
    try {
      if (chainId !== ARC_CHAIN_ID) await switchChainAsync({ chainId: ARC_CHAIN_ID })
      const hash = await writeContractAsync({
        address: USDC,
        abi: erc20Abi,
        functionName: 'transfer',
        args: [payer as `0x${string}`, parseUnits(booking.totalUsdc, 6)],
        chainId: ARC_CHAIN_ID,
      })
      setManualHash(hash)
      await waitForTransactionReceipt(config, { hash, chainId: ARC_CHAIN_ID })
      await submit(hash)
    } catch (e) {
      const msg = (e as { shortMessage?: string; message?: string })?.shortMessage ?? (e as Error)?.message ?? 'Could not send the refund.'
      setMessage(/rejected|denied/i.test(msg) ? 'Cancelled in your wallet. Nothing was sent.' : msg)
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="rounded-xl text-[14px] font-bold"
          style={{ minHeight: '48px', background: 'var(--platinum-gradient)', color: '#06130E' }}
        >
          Process refund
        </button>
      ) : (
        <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: 'rgba(14,42,32,0.6)', border: '1px solid var(--border-strong)' }}>
          <p className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Refund details</p>
          <dl className="text-[13px] flex flex-col gap-1.5">
            <div className="flex justify-between gap-3"><dt style={{ color: 'var(--muted)' }}>Amount</dt><dd className="font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{booking.totalUsdc} USDC</dd></div>
            <div className="flex justify-between gap-3"><dt style={{ color: 'var(--muted)' }}>Token</dt><dd style={{ color: 'var(--ink)' }}>USDC (0x3600…0000)</dd></div>
            <div className="flex justify-between gap-3"><dt style={{ color: 'var(--muted)' }}>Network</dt><dd style={{ color: 'var(--ink)' }}>Arc Testnet (5042002)</dd></div>
            <div><dt style={{ color: 'var(--muted)' }}>Send to the verified payer wallet</dt><dd className="mono break-all mt-0.5" style={{ color: 'var(--ink)' }}>{payer}</dd></div>
          </dl>
          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
            Payments go straight to the shop wallet and the contract cannot reverse them, so this is a normal USDC transfer. The booking stays
            Refund pending until the server verifies it on Arc Testnet. This is an Arc Testnet demo: the USDC has no real monetary value.
          </p>

          {onShopWallet ? (
            <button
              onClick={() => void sendFromWallet()}
              disabled={busy !== null}
              className="rounded-xl text-[14px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              style={{ minHeight: '48px', background: 'var(--platinum-gradient)', color: '#06130E' }}
            >
              {busy === 'send' && <Loader2 className="size-4 animate-spin" />} Send {booking.totalUsdc} USDC from this wallet
            </button>
          ) : (
            <p className="text-[12px]" style={{ color: 'var(--accent)' }}>
              Connect the shop wallet to send from here, or send the refund yourself and paste its transaction hash below.
            </p>
          )}

          <label className="text-[13px] font-semibold" style={{ color: 'var(--muted)' }} htmlFor={`rh-${booking.id}`}>
            Already sent? Refund transaction hash
          </label>
          <input
            id={`rh-${booking.id}`}
            value={manualHash}
            onChange={e => setManualHash(e.target.value.trim())}
            placeholder="0x…"
            spellCheck={false}
            autoCapitalize="off"
            className="mono w-full rounded-xl px-3 text-[13px] outline-none"
            style={{ minHeight: '44px', background: 'linear-gradient(180deg,#0A2018,#0E2A20)', border: '1px solid var(--border-strong)', color: 'var(--ink)' }}
          />
          <button
            onClick={() => void submit(manualHash)}
            disabled={busy !== null || !HASH_RE.test(manualHash)}
            className="rounded-xl text-[14px] font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            style={{ minHeight: '48px', background: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--ink)' }}
          >
            {busy === 'verify' && <Loader2 className="size-4 animate-spin" />} Verify refund
          </button>
          {message && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{message}</p>}
        </div>
      )}
    </div>
  )
}
