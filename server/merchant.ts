/**
 * Merchant (shop owner) handlers. The router only calls these for wallets on the
 * server-side owner allowlist; each handler also re-checks it, so a missing route
 * guard can never expose them.
 */
import { formatIst } from '../src/shared/schedule.js'
import { unitsToUsdc } from '../src/shared/types.js'
import { notify } from './bookings.js'
import type { Deps } from './deps.js'
import { bookingDto } from './dto.js'
import { HttpError, json, readJson, readOptionalJson } from './http.js'

const HASH_RE = /^0x[0-9a-fA-F]{64}$/

export function requireOwner(wallet: string | null, deps: Deps): string {
  if (!wallet || !deps.config.owners.includes(wallet)) throw new HttpError(403, 'Only the shop owner can do this.')
  return wallet
}

/** GET /api/merchant/bookings: every paid or in-flight booking, newest first. */
export async function listAll(wallet: string | null, deps: Deps): Promise<Response> {
  requireOwner(wallet, deps)
  const rows = await deps.sql`
    select b.*, (extract(epoch from p.photo_updated_at) * 1000)::bigint as photo_version
    from bookings b left join customer_profiles p on p.wallet = b.customer_wallet
    where not (b.booking_status = 'cancelled' and b.payment_status = 'pending')
      and not (b.booking_status = 'awaiting_payment' and b.payment_status = 'pending' and b.submitted_tx_hash is null)
    order by b.slot_start desc limit 300`
  return json({ bookings: rows.map(bookingDto), merchantWallet: deps.config.merchantWallet })
}

type Action = 'confirm' | 'decline' | 'cancel' | 'complete'

/** POST /api/merchant/bookings/:id/(confirm|decline|cancel|complete) */
export async function decide(req: Request, id: string, action: Action, wallet: string | null, deps: Deps): Promise<Response> {
  const owner = requireOwner(wallet, deps)
  const { sql } = deps
  const body = await readOptionalJson(req)
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : null

  // Each action is one conditional UPDATE: it only applies from the right status, so two
  // clicks (or two devices) can never apply conflicting decisions.
  let rows
  if (action === 'confirm') {
    rows = await sql`
      update bookings set booking_status = 'confirmed', decided_at = now(), decided_by = ${owner}, decision_note = ${note}, updated_at = now()
      where id = ${id} and booking_status = 'awaiting_confirmation' and payment_status = 'paid' returning *`
  } else if (action === 'decline') {
    rows = await sql`
      update bookings set booking_status = 'declined', payment_status = 'refund_pending', decided_at = now(), decided_by = ${owner},
        decision_note = ${note}, updated_at = now()
      where id = ${id} and booking_status = 'awaiting_confirmation' and payment_status = 'paid' returning *`
  } else if (action === 'cancel') {
    rows = await sql`
      update bookings set booking_status = 'cancelled', payment_status = 'refund_pending', decided_at = now(), decided_by = ${owner},
        decision_note = ${note}, cancel_reason = 'cancelled by the shop', updated_at = now()
      where id = ${id} and booking_status in ('awaiting_confirmation', 'confirmed') and payment_status = 'paid' returning *`
  } else {
    rows = await sql`
      update bookings set booking_status = 'completed', decided_at = coalesce(decided_at, now()), updated_at = now()
      where id = ${id} and booking_status = 'confirmed' and slot_start <= now() returning *`
  }
  if (rows.length === 0) {
    const cur = await sql`select booking_status, payment_status from bookings where id = ${id}`
    if (cur.length === 0) throw new HttpError(404, 'Booking not found.')
    throw new HttpError(409, `Cannot ${action} a booking that is ${String(cur[0].booking_status).replace(/_/g, ' ')} (payment ${String(cur[0].payment_status).replace(/_/g, ' ')}).`)
  }

  const b = rows[0]
  const when = formatIst(b.slot_start as string)
  const messages: Record<Action, string | null> = {
    confirm: `Your appointment on ${when} is confirmed by the shop.`,
    decline: `The shop could not take your appointment on ${when}. Your refund is pending.`,
    cancel: `The shop cancelled your appointment on ${when}. Your refund is pending.`,
    complete: null,
  }
  const text = messages[action]
  if (text) await notify(sql, b.customer_wallet as string, id, action === 'confirm' ? 'confirmed' : action === 'decline' ? 'declined' : 'cancelled', text)
  return json({ booking: bookingDto(b) })
}

/**
 * POST /api/merchant/bookings/:id/refund {txHash}
 * The money moves in the shop's own wallet (the contract cannot reverse payments). This
 * records a refund only after the server has read the transaction on Arc Testnet and seen
 * a USDC Transfer of the exact paid amount to the customer's verified payer wallet.
 */
export async function recordRefund(req: Request, id: string, wallet: string | null, deps: Deps): Promise<Response> {
  const owner = requireOwner(wallet, deps)
  const { sql, chain, config } = deps
  const body = await readJson(req)
  const hashRaw = typeof body.txHash === 'string' ? body.txHash : ''
  if (!HASH_RE.test(hashRaw)) throw new HttpError(400, 'Enter the full refund transaction hash (0x and 64 characters).')
  const hash = hashRaw.toLowerCase()

  const found = await sql`select * from bookings where id = ${id}`
  const b = found[0]
  if (!b) throw new HttpError(404, 'Booking not found.')
  if (b.payment_status === 'refunded') throw new HttpError(409, 'This booking is already refunded.')
  if (b.payment_status !== 'refund_pending' || !b.payer_wallet || !b.paid_units) {
    throw new HttpError(409, 'A refund can only be recorded for a paid booking that was declined or cancelled.')
  }
  if (hash === b.payment_tx_hash) throw new HttpError(400, 'That is the customer payment, not a refund.')
  const used = await sql`select 1 from bookings where (refund_tx_hash = ${hash} or payment_tx_hash = ${hash}) and id <> ${id}`
  if (used.length) throw new HttpError(409, 'This transaction is already recorded on another booking.')

  const shopWallets = [...new Set([config.merchantWallet, ...config.owners])]
  const check = await chain.verifyTransfer({
    hash,
    fromAnyOf: shopWallets,
    to: b.payer_wallet as string,
    units: BigInt(b.paid_units as string),
    txFromAnyOf: shopWallets,
  })
  if (check.status === 'pending') {
    return json({ verification: 'pending', message: 'That transaction is not on Arc Testnet yet. Wait a moment and try again.' }, 202)
  }
  if (check.status === 'invalid') throw new HttpError(422, check.reason)
  if (b.payment_block && check.blockNumber < BigInt(b.payment_block as string)) {
    throw new HttpError(422, 'That transaction is older than the customer payment.')
  }

  const rows = await sql`
    update bookings set payment_status = 'refunded', refund_tx_hash = ${hash}, refund_units = ${b.paid_units as string},
      refund_to = ${b.payer_wallet as string}, refunded_at = ${check.blockTime}, refund_block = ${check.blockNumber.toString()},
      refund_processed_by = ${owner}, refund_recorded_at = now(), updated_at = now()
    where id = ${id} and payment_status = 'refund_pending' returning *`
  if (rows.length === 0) throw new HttpError(409, 'This booking changed while checking. Reload and try again.')
  await notify(sql, b.customer_wallet as string, id, 'refunded', `Your refund of ${unitsToUsdc(BigInt(b.paid_units as string))} USDC was sent and verified on Arc Testnet.`)
  return json({ booking: bookingDto(rows[0]), verification: 'verified' })
}
