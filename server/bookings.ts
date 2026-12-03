/** Customer-facing booking handlers. Every query is scoped to the signed-in wallet. */
import { randomBytes } from 'node:crypto'
import { parseUnits } from 'viem'
import { USDC_SERVICES } from '../src/data/services.js'
import {
  SCHEDULE,
  addIstDays,
  formatIst,
  isBookableSlot,
  isIstDate,
  istToInstant,
  istToday,
  slotTimes,
} from '../src/shared/schedule.js'
import type { SlotDto } from '../src/shared/types.js'
import type { Deps, Sql } from './deps.js'
import { bookingDto, notificationDto } from './dto.js'
import { HttpError, json, readJson, readOptionalJson } from './http.js'

const HASH_RE = /^0x[0-9a-fA-F]{64}$/
const MAX_OPEN_HOLDS = 3
const USDC_DECIMALS = 6

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === '23505'
const bookingId = () => `BK-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`

export async function notify(sql: Sql, wallet: string, bookingIdValue: string, kind: string, message: string) {
  await sql`insert into notifications (wallet, booking_id, kind, message) values (${wallet}, ${bookingIdValue}, ${kind}, ${message})`
}

/** Free up unpaid holds whose time ran out, so the slot becomes available again. */
export async function expireHolds(sql: Sql) {
  await sql`
    update bookings set booking_status = 'cancelled', cancel_reason = 'payment hold expired', updated_at = now()
    where booking_status = 'awaiting_payment' and hold_expires_at < now()`
}

/** GET /api/slots?date=YYYY-MM-DD -> only the slots that are actually free. */
export async function listSlots(url: URL, deps: Deps): Promise<Response> {
  const date = url.searchParams.get('date') ?? ''
  if (!isIstDate(date)) throw new HttpError(400, 'date must be YYYY-MM-DD (India time)')
  const now = deps.now()
  const today = istToday(now)
  if (date < today || date > addIstDays(today, SCHEDULE.maxDaysAhead)) {
    return json({ date, timezone: 'Asia/Kolkata', slots: [] })
  }
  await expireHolds(deps.sql)
  const from = istToInstant(date, '00:00')
  const to = new Date(from.getTime() + 24 * 3_600_000)
  const taken = await deps.sql`
    select slot_start from bookings
    where slot_start >= ${from} and slot_start < ${to} and booking_status in ('awaiting_payment', 'awaiting_confirmation', 'confirmed', 'completed')`
  const takenSet = new Set(taken.map(r => new Date(r.slot_start as string).getTime()))
  const slots: SlotDto[] = []
  for (const time of slotTimes()) {
    const at = istToInstant(date, time)
    if (isBookableSlot(at, now) && !takenSet.has(at.getTime())) slots.push({ start: at.toISOString(), time })
  }
  return json({ date, timezone: 'Asia/Kolkata', slots })
}

interface ParsedItem {
  serviceId: string
  name: string
  qty: number
  unitUnits: bigint
}

function parseItems(raw: unknown): ParsedItem[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 10) throw new HttpError(400, 'Choose between 1 and 10 services.')
  const seen = new Set<string>()
  return raw.map(r => {
    const o = r as { serviceId?: unknown; qty?: unknown }
    const svc = USDC_SERVICES.find(s => s.id === o.serviceId)
    const qty = Number(o.qty)
    if (!svc || seen.has(svc.id)) throw new HttpError(400, 'Unknown or repeated service.')
    if (!Number.isInteger(qty) || qty < 1 || qty > 5) throw new HttpError(400, 'Quantity must be 1 to 5.')
    seen.add(svc.id)
    // the price always comes from the server-side catalogue, never from the browser
    return { serviceId: svc.id, name: svc.name, qty, unitUnits: parseUnits(svc.price, USDC_DECIMALS) }
  })
}

/** POST /api/bookings: hold a slot for this wallet. Payment comes next. */
export async function createBooking(req: Request, wallet: string, deps: Deps): Promise<Response> {
  const { sql } = deps
  const body = await readJson(req)
  const name = typeof body.customerName === 'string' ? body.customerName.trim() : ''
  if (name.length < 2 || name.length > 60) throw new HttpError(400, 'Enter your name (2 to 60 characters).')
  const items = parseItems(body.items)
  const slot = new Date(typeof body.slotStart === 'string' ? body.slotStart : '')
  if (!isBookableSlot(slot, deps.now())) throw new HttpError(400, 'That time is not a bookable slot.')

  const total = items.reduce((sum, i) => sum + i.unitUnits * BigInt(i.qty), 0n)
  const holdUntil = new Date(deps.now().getTime() + SCHEDULE.holdMinutes * 60_000)
  const id = bookingId()
  const itemsJson = items.map(i => ({ serviceId: i.serviceId, name: i.name, qty: i.qty, unitUnits: i.unitUnits.toString() }))

  try {
    const row = await sql.begin(async tx => {
      await expireHolds(tx as unknown as Sql)
      const open = await tx`
        select count(*)::int as n from bookings
        where customer_wallet = ${wallet} and booking_status = 'awaiting_payment' and payment_status = 'pending'`
      if (open[0].n >= MAX_OPEN_HOLDS) throw new HttpError(429, 'You already hold several unpaid slots. Pay or cancel one first.')
      // The unique index on live slots makes this insert fail if anyone else got there first.
      const rows = await tx`
        insert into bookings (id, customer_wallet, customer_name, items, total_units, slot_start, hold_expires_at)
        values (${id}, ${wallet}, ${name}, ${tx.json(itemsJson)}, ${total.toString()}, ${slot}, ${holdUntil})
        returning *`
      return rows[0]
    })
    return json({ booking: bookingDto(row), payTo: deps.config.merchantWallet, holdMinutes: SCHEDULE.holdMinutes }, 201)
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'Sorry, that slot was just taken. Please pick another time.')
    throw e
  }
}

/** GET /api/bookings: only this wallet's bookings. */
export async function listMine(wallet: string, deps: Deps): Promise<Response> {
  await expireHolds(deps.sql)
  const rows = await deps.sql`select * from bookings where customer_wallet = ${wallet} order by created_at desc limit 100`
  return json({ bookings: rows.map(bookingDto) })
}

/** POST /api/bookings/:id/cancel: release an unpaid hold. */
export async function cancelHold(id: string, wallet: string, deps: Deps): Promise<Response> {
  const rows = await deps.sql`
    update bookings set booking_status = 'cancelled', cancel_reason = 'cancelled by customer before payment', updated_at = now()
    where id = ${id} and customer_wallet = ${wallet} and booking_status = 'awaiting_payment'
      and payment_status in ('pending', 'failed')
    returning *`
  if (rows.length === 0) {
    const exists = await deps.sql`select 1 from bookings where id = ${id} and customer_wallet = ${wallet}`
    if (exists.length === 0) throw new HttpError(404, 'Booking not found.')
    throw new HttpError(409, 'This booking can no longer be cancelled here.')
  }
  return json({ booking: bookingDto(rows[0]) })
}

/** POST /api/bookings/:id/verify-payment: the server checks the chain itself. */
export async function verifyPayment(req: Request, id: string, wallet: string, deps: Deps): Promise<Response> {
  const { sql, chain, config } = deps
  const body = await readOptionalJson(req)
  const found = await sql`select * from bookings where id = ${id} and customer_wallet = ${wallet}`
  const booking = found[0]
  if (!booking) throw new HttpError(404, 'Booking not found.')
  if (booking.payment_status === 'paid' || booking.payment_status === 'refund_pending' || booking.payment_status === 'refunded') {
    return json({ booking: bookingDto(booking), verification: 'already_verified' })
  }

  const given = typeof body.txHash === 'string' ? body.txHash : null
  const hashRaw = given ?? (booking.submitted_tx_hash as string | null)
  if (!hashRaw || !HASH_RE.test(hashRaw)) throw new HttpError(400, 'Send the payment transaction hash.')
  const hash = hashRaw.toLowerCase()

  const reused = await sql`select 1 from bookings where payment_tx_hash = ${hash} and id <> ${id}`
  if (reused.length) throw new HttpError(409, 'This transaction is already linked to another booking.')
  await sql`update bookings set submitted_tx_hash = ${hash}, updated_at = now() where id = ${id}`

  const check = await chain.verifyTransfer({
    hash,
    fromAnyOf: [wallet],
    to: config.merchantWallet,
    units: BigInt(booking.total_units as string),
  })
  if (check.status === 'pending') {
    const fresh = await sql`select * from bookings where id = ${id}`
    return json({ booking: bookingDto(fresh[0]), verification: 'pending' }, 202)
  }
  if (check.status === 'invalid') {
    const rows = await sql`
      update bookings set payment_status = 'failed', updated_at = now()
      where id = ${id} and payment_status = 'pending' returning *`
    throw new HttpError(422, check.reason, { booking: bookingDto(rows[0] ?? booking) })
  }

  try {
    const row = await sql.begin(async tx => {
      const locked = (await tx`select * from bookings where id = ${id} for update`)[0]
      if (locked.payment_status === 'paid' || locked.payment_status === 'refund_pending' || locked.payment_status === 'refunded') return locked
      const paid = {
        payment_tx_hash: hash,
        payer_wallet: check.from,
        paid_units: locked.total_units,
        paid_at: check.blockTime,
        payment_block: check.blockNumber.toString(),
      }
      // Normal case: the slot is still held by this booking.
      // A hold that timed out is reactivated only if nobody else took the slot.
      const reactivatable =
        locked.booking_status === 'awaiting_payment' ||
        (locked.booking_status === 'cancelled' && locked.cancel_reason === 'payment hold expired')
      if (reactivatable) {
        try {
          // a savepoint keeps the outer transaction usable if the slot was taken meanwhile
          return await tx.savepoint(async sp => {
            const r = await sp`
              update bookings set booking_status = 'awaiting_confirmation', payment_status = 'paid', hold_expires_at = null,
                cancel_reason = null, payment_tx_hash = ${paid.payment_tx_hash}, payer_wallet = ${paid.payer_wallet},
                paid_units = ${paid.paid_units}, paid_at = ${paid.paid_at}, payment_block = ${paid.payment_block}, updated_at = now()
              where id = ${id} returning *`
            return r[0]
          })
        } catch (e) {
          if (!isUniqueViolation(e)) throw e
          if ((e as { constraint_name?: string }).constraint_name === 'bookings_payment_tx_hash_key') throw e
        }
      }
      // The money arrived but the slot is gone: keep the proof, release the booking, refund is owed.
      return (await tx`
        update bookings set booking_status = 'cancelled', payment_status = 'refund_pending', hold_expires_at = null,
          cancel_reason = 'slot was no longer available when payment was verified',
          payment_tx_hash = ${paid.payment_tx_hash}, payer_wallet = ${paid.payer_wallet}, paid_units = ${paid.paid_units},
          paid_at = ${paid.paid_at}, payment_block = ${paid.payment_block}, updated_at = now()
        where id = ${id} returning *`)[0]
    })
    const outcome = row.payment_status === 'paid' ? 'verified' : 'slot_lost'
    await notify(
      sql,
      wallet,
      id,
      outcome === 'verified' ? 'payment_verified' : 'slot_lost',
      outcome === 'verified'
        ? `Payment verified for ${formatIst(row.slot_start as string)}. Waiting for the shop to confirm your appointment.`
        : `Your payment was verified but the ${formatIst(row.slot_start as string)} slot was no longer free. A refund is pending.`,
    )
    return json({ booking: bookingDto(row), verification: outcome })
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'This transaction is already linked to another booking.')
    throw e
  }
}

/** GET /api/notifications and POST /api/notifications/read */
export async function listNotifications(wallet: string, deps: Deps): Promise<Response> {
  const rows = await deps.sql`select * from notifications where wallet = ${wallet} order by created_at desc limit 30`
  return json({ notifications: rows.map(notificationDto) })
}

export async function markNotificationsRead(wallet: string, deps: Deps): Promise<Response> {
  await deps.sql`update notifications set read_at = now() where wallet = ${wallet} and read_at is null`
  return json({ ok: true })
}
