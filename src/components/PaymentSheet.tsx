/**
 * PaymentSheet: USDC payment flow. The SERVER is the source of truth.
 *
 * 1. The booking (and its held slot) already exists on the server; the amount and the
 *    recipient (payTo) come from it, not from this page.
 * 2. The customer sends a direct ERC-20 transfer() of USDC on Arc Testnet.
 * 3. Once the wallet reports a mined receipt, the server is asked to verify the
 *    transaction and its USDC Transfer event itself.
 * 4. "Payment verified" and the receipt downloads appear only when the server says Paid.
 *    A verified payment does NOT mean the appointment is confirmed: the shop confirms
 *    it separately and My Bookings shows that status.
 * No approve()/transferFrom(), no transaction on page load, 90 s receipt timeout.
 */

import { verifyPayment, type BookingDto } from '@/lib/bookings'
import { useLang } from '@/lib/langContext'
import { useCallback, useState, useEffect, useRef } from 'react'
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useSwitchChain, useConfig } from 'wagmi'
import { erc20Abi, parseUnits } from 'viem'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Loader2, CheckCircle2, AlertCircle, ExternalLink, Clock, ShieldCheck } from 'lucide-react'
import { TokenUSDC } from '@web3icons/react'
// Arc Testnet constants — inline to avoid missing @/onchain-facts module
// USDC ERC-20 precompile on Arc: 0x3600...0000, 6 decimals
// Explorer: https://explorer.testnet.arc.io
import type { CartItem, BookingFormData } from '@/types'
import { ReceiptActions } from './ReceiptActions'
import { receiptFromBooking } from '@/lib/receipt'

const ARC_TESTNET_CHAIN_ID = 5042002
const USDC_ADDRESS = '0x3600000000000000000000000000000000000000' as const
const USDC_DECIMALS = 6
const ARC_EXPLORER = 'https://explorer.testnet.arc.io'

const POLL_INTERVAL_MS  = 1_000
const POLL_RETRY_COUNT  = 90

const springs = { sheet: { type: 'spring' as const, stiffness: 400, damping: 36 } }

interface Props {
  items: CartItem[]
  totalUsdc: string          // pre-computed string e.g. "45.00"
  bookingId?: string
  /** wallet the server accepts payment to (comes with the held booking) */
  payTo?: string
  bookingForm?: BookingFormData
  /** paymentSubmitted: a payment transaction was sent, so the held booking must stay */
  onClose: (paymentSubmitted: boolean) => void
  onPaymentSuccess?: (booking: BookingDto) => void
}

function parseOnchainError(error: unknown): string {
  const msg  = (error as { message?: string })?.message?.toLowerCase() ?? ''
  const code = (error as { code?: number })?.code
  if (msg.includes('user rejected') || msg.includes('denied') || code === 4001) return 'Transaction cancelled by wallet.'
  if (msg.includes('insufficient') || msg.includes('exceeds balance'))           return 'Insufficient USDC balance.'
  if (msg.includes('unrecognized chain') || msg.includes('chain id'))            return 'Arc Testnet not in wallet. Tap Switch and approve Add Network.'
  if (msg.includes('reverted')) {
    const m = msg.match(/reason="([^"]+)"/)
    return m ? `Transaction failed: ${m[1]}` : 'Transaction failed on-chain.'
  }
  if (msg.includes('network') || msg.includes('timeout') || msg.includes('fetch')) return 'Network error. Check connection and retry.'
  return 'Something went wrong. Please try again.'
}

type VerifyState = 'idle' | 'verifying' | 'verified' | 'failed'

export function PaymentSheet({ items, totalUsdc, bookingId, payTo, bookingForm, onClose, onPaymentSuccess }: Props) {
  const BARBER_ADDRESS: string | undefined = payTo
  const { svcName } = useLang()
  const { address, isConnected, chainId } = useAccount()
  const wagmiConfig = useConfig()
  const { switchChain, isPending: isSwitching, error: switchError, reset: resetSwitch } = useSwitchChain()
  const { writeContract, data: txHash, isPending, isError, error, reset } = useWriteContract()

  const {
    isLoading: isConfirming,
    isSuccess: receiptSuccess,
    fetchStatus: receiptFetchStatus,
  } = useWaitForTransactionReceipt({
    hash: txHash,
    config: wagmiConfig,
    pollingInterval: POLL_INTERVAL_MS,
    retryCount: POLL_RETRY_COUNT,
  })

  const [verifyState, setVerifyState] = useState<VerifyState>('idle')
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [verifiedBooking, setVerifiedBooking] = useState<BookingDto | null>(null)
  const verifyStartedFor = useRef<string | null>(null)

  // Server-side verification: run once per transaction, after the wallet reports it mined.
  useEffect(() => {
    if (!receiptSuccess || !txHash || !bookingId) return
    if (verifyStartedFor.current === txHash) return
    verifyStartedFor.current = txHash
    setVerifyState('verifying')
    setVerifyError(null)

    void (async () => {
      try {
        for (let attempt = 0; attempt < 20; attempt++) {
          const r = await verifyPayment(bookingId, txHash)
          if (r.verification === 'pending') {
            await new Promise(resolve => setTimeout(resolve, 2000))
            continue
          }
          setVerifiedBooking(r.booking)
          if (r.verification === 'slot_lost') {
            setVerifyState('failed')
            setVerifyError('Your payment was verified, but the slot was no longer free. A refund is pending: see My Bookings.')
          } else {
            setVerifyState('verified')
            onPaymentSuccess?.(r.booking)
          }
          return
        }
        setVerifyState('failed')
        setVerifyError('The server cannot see this transaction yet. Your booking is kept: open My Bookings and tap Check payment in a moment.')
      } catch (e) {
        setVerifyState('failed')
        setVerifyError((e as { message?: string })?.message ?? 'Verification failed.')
      }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receiptSuccess, txHash, bookingId])

  const timedOut = Boolean(txHash && !receiptSuccess && !isConfirming && receiptFetchStatus === 'idle')
  const isFullyConfirmed = receiptSuccess && verifyState === 'verified'
  // Downloadable receipt exists only after the server verified the payment (status Paid).
  const paidReceipt = isFullyConfirmed && verifiedBooking ? receiptFromBooking(verifiedBooking) : null

  const wrongChain      = isConnected && chainId !== ARC_TESTNET_CHAIN_ID
  const barberOk        = Boolean(BARBER_ADDRESS?.startsWith('0x') && BARBER_ADDRESS.length === 42)
  const isSelfPayment   = Boolean(address && BARBER_ADDRESS && address.toLowerCase() === BARBER_ADDRESS.toLowerCase())
  const amountIsValid   = Boolean(totalUsdc && parseFloat(totalUsdc) > 0)
  const hasItems        = items.length > 0

  const handleSwitchChain = useCallback(() => { resetSwitch(); switchChain({ chainId: ARC_TESTNET_CHAIN_ID }) }, [switchChain, resetSwitch])

  const handlePay = () => {
    if (!barberOk || !address || isSelfPayment || !amountIsValid || !hasItems) return
    if (wrongChain) { handleSwitchChain(); return }
    const parsedAmount = parseUnits(totalUsdc, USDC_DECIMALS)
    if (parsedAmount === 0n) return
    writeContract({
      address: USDC_ADDRESS,
      abi: erc20Abi,
      functionName: 'transfer',
      args: [BARBER_ADDRESS as `0x${string}`, parsedAmount],
      chainId: ARC_TESTNET_CHAIN_ID,
    })
  }

  const handleClose = () => { reset(); resetSwitch(); setVerifyState('idle'); setVerifyError(null); setVerifiedBooking(null); verifyStartedFor.current = null; onClose(Boolean(txHash)) }
  const txUrl = txHash ? `${ARC_EXPLORER}/tx/${txHash}` : null

  const ctaLabel = () => {
    if (!isConnected)      return 'Connect Wallet to Pay'
    if (isSwitching)       return 'Switching Network…'
    if (wrongChain)        return 'Switch to Arc Testnet'
    if (isPending)         return null
    if (isConfirming)      return null
    if (verifyState === 'verifying') return null
    if (isFullyConfirmed)  return 'Done'
    if (timedOut)          return 'Retry Payment'
    return `Pay $${totalUsdc} USDC`
  }

  const ctaDisabled = !isConnected || isPending || isConfirming || isFullyConfirmed ||
    !barberOk || isSwitching || isSelfPayment || !amountIsValid || !hasItems ||
    verifyState === 'verifying'
  const ctaActuallyDisabled = timedOut ? false : ctaDisabled

  return (
    <AnimatePresence>
      {hasItems && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <motion.section
            className="relative w-full max-w-md overflow-hidden rounded-t-3xl"
            style={{
              background: 'rgba(6,19,14,0.97)',
              backdropFilter: 'blur(40px) saturate(200%)',
              WebkitBackdropFilter: 'blur(40px) saturate(200%)',
              borderTop: '1px solid var(--border-strong)',
              maxHeight: '92dvh',
              overflowY: 'auto',
            }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={springs.sheet}
            onClick={e => e.stopPropagation()}
          >
            {/* Gold accent strip */}
            <div className="h-1 w-full" style={{ background: 'linear-gradient(90deg,#E6C168 0%,#FBF5E6 50%,#E6C168 100%)' }} />
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="h-1 w-10 rounded-full" style={{ background: 'var(--subtle)' }} />
            </div>

            <div className="px-5 pb-8 pt-2">
              {/* Header */}
              <div className="flex items-center justify-between mb-5">
                <p className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>Cart</p>
                <button onClick={handleClose}
                  className="flex size-8 items-center justify-center rounded-xl"
                  style={{ background: 'var(--surface-strong)' }} aria-label="Close">
                  <X className="size-4" style={{ color: 'var(--muted)' }} />
                </button>
              </div>

              {/* Cart items summary */}
              {items.map(item => (
                <div key={item.service.id}
                  className="rounded-2xl p-4 mb-3 flex items-center justify-between"
                  style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}>
                  <div>
                    <p className="font-semibold text-[15px]" style={{ color: 'var(--ink)' }}>{svcName(item.service)}</p>
                    {item.service.duration && <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>{item.service.duration}</p>}
                  </div>
                  <div className="text-right">
                    <p className="display font-bold text-base tabular-nums" style={{ color: 'var(--accent)' }}>
                      ${(parseFloat(item.service.price) * item.qty).toFixed(2)}
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      <TokenUSDC variant="branded" size={10} />
                      <span className="text-[13px]" style={{ color: 'var(--subtle)' }}>× {item.qty}</span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Total */}
              <div className="rounded-2xl px-4 py-3 mb-4 flex items-center justify-between"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-strong)' }}>
                <p className="font-bold text-[15px]" style={{ color: 'var(--ink)' }}>Total</p>
                <p className="display font-bold text-xl tabular-nums" style={{ color: 'var(--accent)' }}>
                  ${totalUsdc} USDC
                </p>
              </div>

              {/* Recipient row */}
              <div className="rounded-2xl px-4 py-3 mb-4 flex items-center justify-between"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}>
                <p className="text-[13px] font-medium" style={{ color: 'var(--muted)' }}>Paying to</p>
                {barberOk ? (
                  <p className="mono text-[13px] tabular-nums" style={{ color: 'var(--ink-2)' }}>
                    {BARBER_ADDRESS!.slice(0,6)}...{BARBER_ADDRESS!.slice(-4)}
                  </p>
                ) : (
                  <p className="text-[13px] font-semibold" style={{ color: 'var(--danger)' }}>Unavailable</p>
                )}
              </div>

              {/* Network row */}
              <div className="rounded-2xl px-4 py-3 mb-4 flex items-center justify-between"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}>
                <p className="text-[13px] font-medium" style={{ color: 'var(--muted)' }}>Network</p>
                <p className="text-[13px] font-semibold" style={{ color: 'var(--ink-2)' }}>Arc Testnet · Chain 5042002</p>
              </div>

              {/* Warnings */}
              {!barberOk && (
                <div className="rounded-2xl px-4 py-3 mb-4 flex items-start gap-2"
                  style={{ background:'rgba(224,107,107,0.08)', border:'1px solid rgba(224,107,107,0.3)' }}>
                  <AlertCircle className="size-4 shrink-0 mt-0.5" style={{ color:'var(--danger)' }} />
                  <p className="text-[13px]" style={{ color:'var(--danger)' }}>
                    The payment address is unavailable. Close this and book again.
                  </p>
                </div>
              )}

              {isSelfPayment && !isFullyConfirmed && (
                <div className="rounded-2xl px-4 py-3 mb-4 flex items-start gap-2"
                  style={{ background:'rgba(224,166,50,0.08)', border:'1px solid rgba(224,166,50,0.35)' }}>
                  <AlertCircle className="size-4 shrink-0 mt-0.5" style={{ color:'var(--accent)' }} />
                  <p className="text-[13px]" style={{ color:'var(--muted)' }}>
                    The shop wallet is the same as your wallet. Connect a different wallet to pay.
                  </p>
                </div>
              )}

              {switchError && !isSwitching && (
                <div className="rounded-2xl px-4 py-3 mb-4 flex items-start gap-2"
                  style={{ background:'rgba(224,107,107,0.08)', border:'1px solid rgba(224,107,107,0.3)' }}>
                  <AlertCircle className="size-4 shrink-0 mt-0.5" style={{ color:'var(--danger)' }} />
                  <p className="text-[13px]" style={{ color:'var(--danger)' }}>
                    {parseOnchainError(switchError)} If prompted to Add Network, tap Approve.
                  </p>
                </div>
              )}

              {timedOut && txHash && !isFullyConfirmed && (
                <div className="rounded-2xl px-4 py-3 mb-4 flex items-start gap-3"
                  style={{ background:'rgba(224,166,50,0.08)', border:'1px solid rgba(224,166,50,0.35)' }}>
                  <Clock className="size-4 shrink-0 mt-0.5" style={{ color:'var(--accent)' }} />
                  <div>
                    <p className="text-[13px] font-semibold mb-1" style={{ color:'var(--accent)' }}>Confirmation timed out</p>
                    <p className="text-[13px] mb-2" style={{ color:'var(--muted)' }}>
                      Transaction submitted but receipt not confirmed in 90 s. Check Arc Explorer before retrying.
                    </p>
                    {txUrl && (
                      <a href={txUrl} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[13px]" style={{ color:'var(--accent)' }}>
                        Check on Arc Explorer <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Transfer log verification in progress */}
              {verifyState === 'verifying' && (
                <div className="rounded-2xl px-4 py-3 mb-4 flex items-center gap-3"
                  style={{ background:'rgba(230,193,104,0.07)', border:'1px solid var(--border)' }}>
                  <Loader2 className="size-4 shrink-0 animate-spin" style={{ color:'var(--accent)' }} />
                  <p className="text-[13px]" style={{ color:'var(--muted)' }}>Verifying your payment on Arc Testnet…</p>
                </div>
              )}

              {/* Verification failed */}
              {verifyState === 'failed' && (
                <div className="rounded-2xl px-4 py-3 mb-4 flex items-start gap-2"
                  style={{ background:'rgba(224,107,107,0.08)', border:'1px solid rgba(224,107,107,0.3)' }}>
                  <AlertCircle className="size-4 shrink-0 mt-0.5" style={{ color:'var(--danger)' }} />
                  <div>
                    <p className="text-[13px] font-semibold mb-1" style={{ color:'var(--danger)' }}>Payment not verified</p>
                    <p className="text-[13px]" style={{ color:'var(--muted)' }}>{verifyError}</p>
                    {txUrl && (
                      <a href={txUrl} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[13px] mt-1" style={{ color:'var(--accent)' }}>
                        Inspect on Arc Explorer <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Success — receipt + Transfer log both verified */}
              {isFullyConfirmed && txUrl && (
                <motion.div
                  className="rounded-2xl px-4 py-4 mb-4"
                  style={{ background:'rgba(90,173,122,0.08)', border:'1px solid rgba(90,173,122,0.35)' }}
                  initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }}>
                  <div className="flex items-start gap-3 mb-3">
                    <ShieldCheck className="size-5 shrink-0 mt-0.5" style={{ color:'var(--success)' }} />
                    <div>
                      <p className="text-[15px] font-semibold mb-1" style={{ color:'var(--success)' }}>Payment verified</p>
                      <p className="text-[13px] mb-1" style={{ color:'var(--muted)' }}>
                        Transaction and USDC Transfer checked by the server · ${totalUsdc} USDC paid
                      </p>
                      <a href={txUrl} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[13px]" style={{ color:'var(--accent)' }}>
                        Verify on Arc Explorer <ExternalLink className="size-3" />
                      </a>
                    </div>
                  </div>
                  {/* Booking details */}
                  {bookingForm && (
                    <div className="rounded-xl px-3 py-3 mt-1 flex flex-col gap-1.5"
                      style={{ background:'rgba(14,42,32,0.5)', border:'1px solid var(--border)' }}>
                      <p className="text-[13px] font-bold uppercase tracking-widest mb-1" style={{ color:'var(--muted)' }}>Booking Details</p>
                      <div className="flex justify-between">
                        <span className="text-[13px]" style={{ color:'var(--muted)' }}>Name</span>
                        <span className="text-[13px] font-semibold" style={{ color:'var(--ink)' }}>{bookingForm.customerName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[13px]" style={{ color:'var(--muted)' }}>Date</span>
                        <span className="text-[13px] font-semibold" style={{ color:'var(--ink)' }}>{bookingForm.appointmentDate}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[13px]" style={{ color:'var(--muted)' }}>Time</span>
                        <span className="text-[13px] font-semibold" style={{ color:'var(--ink)' }}>{bookingForm.appointmentTime}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[13px]" style={{ color:'var(--muted)' }}>Appointment</span>
                        <span className="text-[13px] font-semibold" style={{ color:'var(--accent)' }}>Awaiting shop confirmation</span>
                      </div>
                      <p className="text-[13px] mt-1.5 leading-relaxed" style={{ color:'var(--subtle)' }}>
                        Payment verified does not mean confirmed. The shop will confirm or decline your appointment. Check My Bookings for the status.
                      </p>
                    </div>
                  )}
                  {paidReceipt && (
                    <div className="mt-3">
                      <p className="text-[13px] font-bold uppercase tracking-widest mb-2" style={{ color:'var(--muted)' }}>Payment receipt</p>
                      <ReceiptActions receipt={paidReceipt} />
                    </div>
                  )}
                </motion.div>
              )}

              {isError && error && (
                <div className="rounded-2xl px-4 py-3 mb-4 flex items-start gap-2"
                  style={{ background:'rgba(224,107,107,0.08)', border:'1px solid rgba(224,107,107,0.3)' }}>
                  <AlertCircle className="size-4 shrink-0 mt-0.5" style={{ color:'var(--danger)' }} />
                  <p className="text-[13px]" style={{ color:'var(--danger)' }}>{parseOnchainError(error)}</p>
                </div>
              )}

              {/* CTA */}
              <button
                onClick={isFullyConfirmed ? handleClose : (timedOut ? () => { reset(); setVerifyState('idle') } : handlePay)}
                disabled={isFullyConfirmed ? false : ctaActuallyDisabled}
                className="w-full rounded-2xl py-4 text-[15px] font-bold transition-all
                           active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40
                           flex items-center justify-center gap-2"
                style={{
                  background: isFullyConfirmed
                    ? 'rgba(90,173,122,0.15)'
                    : timedOut
                      ? 'rgba(224,166,50,0.15)'
                      : 'linear-gradient(135deg,#0E2A20 0%,#143A2D 100%)',
                  color: isFullyConfirmed ? 'var(--success)' : timedOut ? 'var(--accent)' : 'var(--ink)',
                  border: isFullyConfirmed
                    ? '1px solid rgba(90,173,122,0.4)'
                    : timedOut ? '1px solid rgba(224,166,50,0.4)'
                    : '1px solid var(--border-strong)',
                  minHeight: '52px',
                }}
              >
                {isPending || isConfirming || verifyState === 'verifying' ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {isPending ? 'Confirm in wallet…' : isConfirming ? 'Confirming on Arc…' : 'Verifying transfer…'}
                  </>
                ) : isFullyConfirmed ? (
                  <><CheckCircle2 className="size-4" />Done</>
                ) : (
                  ctaLabel()
                )}
              </button>

              <p className="mt-3 text-center text-[13px]" style={{ color: 'var(--subtle)' }}>
                Arc Testnet only · Chain ID 5042002 · USDC 0x3600…0000
              </p>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
