/* oxlint-disable */
/**
 * Integration test for the booking API against a LOCAL Postgres (refuses to run on any
 * other host, because it empties the booking tables). The chain is replaced by a test
 * double that applies the same sender / recipient / amount comparison the real one does,
 * so no real payment or refund is ever made. Wallets are throw-away keys made in memory.
 * Run: bun run test:api
 */
import assert from 'node:assert/strict'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { verifyMessage } from 'viem'
import { createApp } from '../server/app.js'
import type { ChainPort, TransferCheck, TransferQuery } from '../server/chain.js'
import { loadConfig } from '../server/config.js'
import { createSql, type Deps } from '../server/deps.js'
import { addIstDays, istToday, istToInstant } from '../src/shared/schedule.js'
import { buildSignInMessage } from '../src/shared/siwe.js'

const dbUrl = process.env.DATABASE_URL ?? ''
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(dbUrl)) {
  console.error('Refusing to run: DATABASE_URL must point at a local database for this test.')
  process.exit(1)
}

const ORIGIN = 'https://shop.example'
const merchant = privateKeyToAccount(generatePrivateKey())
const alice = privateKeyToAccount(generatePrivateKey())
const bob = privateKeyToAccount(generatePrivateKey())
const stranger = privateKeyToAccount(generatePrivateKey())

// Fake Arc Testnet: tx hash -> what that transaction really transferred.
interface FakeTx { from: string; to: string; units: bigint; txFrom: string; block: bigint; reverted?: boolean }
const chainTxs = new Map<string, FakeTx>()
const fakeChain: ChainPort = {
  async verifyTransfer(q: TransferQuery): Promise<TransferCheck> {
    const tx = chainTxs.get(q.hash)
    if (!tx) return { status: 'pending' }
    if (tx.reverted) return { status: 'invalid', reason: 'The transaction failed on Arc Testnet.' }
    if (!q.fromAnyOf.includes(tx.from) || tx.to !== q.to || tx.units !== q.units) {
      return { status: 'invalid', reason: 'No matching USDC Transfer (right token, sender, recipient and exact amount) in this transaction.' }
    }
    if (q.txFromAnyOf && !q.txFromAnyOf.includes(tx.txFrom)) return { status: 'invalid', reason: 'The transaction was not sent from the shop wallet.' }
    return { status: 'ok', from: tx.from, blockNumber: tx.block, blockTime: new Date(), txFrom: tx.txFrom }
  },
  verifySignature: ({ address, message, signature }) =>
    verifyMessage({ address: address as `0x${string}`, message, signature: signature as `0x${string}` }),
}

const config = loadConfig({
  DATABASE_URL: dbUrl,
  SESSION_SECRET: 'test-secret-test-secret-test-secret',
  MERCHANT_WALLET_ADDRESS: merchant.address,
  // made-up values for the test only; the stand-in mailer below never contacts any provider
  FEEDBACK_TO_EMAIL: 'admin@feedback-test.invalid',
  FEEDBACK_FROM_EMAIL: 'NaiKiDukaan <reports@feedback-test.invalid>',
  RESEND_API_KEY: 'test-key-not-real',
})
// Stand-in mailer: records what would be emailed; can be told to fail.
const mailbox: { to: string; from: string; subject: string; text: string; replyTo?: string }[] = []
let mailFails = false
const fakeMailer = {
  async send(m: (typeof mailbox)[number]) {
    if (mailFails) {
      return {
        ok: false as const,
        reason: 'rejected' as const,
        status: 403,
        providerError: 'You can only send testing emails to your own email address (owner@example.test). To send emails to other recipients, please verify a domain at resend.com/domains.',
      }
    }
    mailbox.push(m)
    return { ok: true as const, id: 'test' }
  },
}
const sql = createSql(dbUrl)
const deps: Deps = { sql, chain: fakeChain, mailer: fakeMailer, config, now: () => new Date() }
const app = createApp(deps)

await sql`truncate notifications, bookings, auth_nonces, feedback_attempts, feedback_reports cascade`

// ---- tiny client -------------------------------------------------------------
class Client {
  cookie = ''
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await app(
      new Request(`${ORIGIN}${path}`, {
        method,
        headers: { origin: ORIGIN, 'content-type': 'application/json', ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    const set = res.headers.getSetCookie()[0]
    if (set) this.cookie = set.split(';')[0]
    const text = await res.text()
    return { status: res.status, body: (text ? JSON.parse(text) : {}) as Record<string, any> }
  }
  async raw(method: string, path: string) {
    return app(new Request(`${ORIGIN}${path}`, { method, headers: { origin: ORIGIN, ...(this.cookie ? { cookie: this.cookie } : {}) } }))
  }
  async signIn(account: typeof alice, overrides: { domain?: string; message?: (m: string) => string } = {}) {
    const { body } = await this.call('GET', '/api/auth/nonce')
    let message = buildSignInMessage({ address: account.address, domain: overrides.domain ?? 'shop.example', uri: ORIGIN, nonce: body.nonce })
    if (overrides.message) message = overrides.message(message)
    const signature = await account.signMessage({ message })
    return { res: await this.call('POST', '/api/auth/verify', { message, signature }), message, signature }
  }
}

let passed = 0
const ok = (name: string) => { passed++; console.log(`ok  ${name}`) }

const day = addIstDays(istToday(), 2)
const slot = (t: string) => istToInstant(day, t).toISOString()
const items = [{ serviceId: 'baal-katna', qty: 1 }, { serviceId: 'daadhi-setting', qty: 2 }] // 0.50 + 2 x 0.30
const TOTAL_UNITS = 1_100_000n
let hashCounter = 0
const newHash = () => `0x${(++hashCounter).toString(16).padStart(64, '0')}`

// ---- 1. sign-in ----------------------------------------------------------------
const a = new Client(), b = new Client(), m = new Client(), anon = new Client()
assert.equal((await anon.call('GET', '/api/bookings')).status, 401); ok('bookings require sign-in')
assert.equal((await anon.call('GET', '/api/merchant/bookings')).status, 403); ok('merchant list refuses anonymous')
const signed = await a.signIn(alice)
assert.equal(signed.res.status, 200); assert.equal(signed.res.body.address, alice.address.toLowerCase()); assert.equal(signed.res.body.isMerchant, false)
ok('wallet signature sign-in works')
const replay = await new Client().call('POST', '/api/auth/verify', { message: signed.message, signature: signed.signature })
assert.equal(replay.status, 401); ok('a used sign-in message cannot be replayed')
assert.equal((await new Client().signIn(alice, { domain: 'evil.example' })).res.status, 401); ok('message for another website is rejected')
const forged = await new Client().signIn(alice, { message: msg => msg.replace(alice.address, bob.address) })
assert.equal(forged.res.status, 401); ok('signature from a different wallet is rejected')
assert.equal((await b.signIn(bob)).res.status, 200)
const msign = await m.signIn(merchant)
assert.equal(msign.res.body.isMerchant, true); ok('owner allowlist recognises the shop wallet')
const stranger_ = new Client(); await stranger_.signIn(stranger)
assert.equal((await stranger_.call('GET', '/api/merchant/bookings')).status, 403); ok('a signed-in non-owner cannot use the dashboard')
const tampered = new Client(); tampered.cookie = `${a.cookie.slice(0, -3)}abc`
assert.equal((await tampered.call('GET', '/api/bookings')).status, 401); ok('tampered session cookie is rejected')

// ---- 2. slots (India time) -----------------------------------------------------
const slots = await anon.call('GET', `/api/slots?date=${day}`)
assert.equal(slots.status, 200); assert.equal(slots.body.timezone, 'Asia/Kolkata')
assert.equal(slots.body.slots.length, 20); assert.equal(slots.body.slots[0].time, '10:00'); assert.equal(slots.body.slots[0].start, slot('10:00'))
assert.ok(slot('10:00').endsWith('T04:30:00.000Z')); ok('slots are 10:00-20:00 IST (10:00 IST = 04:30 UTC)')
assert.equal((await anon.call('GET', `/api/slots?date=${istToday()}`)).body.slots.every((s: { start: string }) => new Date(s.start).getTime() > Date.now()), true); ok('past slots are not offered')

// ---- 3. create booking, server prices it, privacy --------------------------------
const bad = await a.call('POST', '/api/bookings', { customerName: 'Alice', items, slotStart: istToInstant(day, '10:15').toISOString() })
assert.equal(bad.status, 400); ok('off-grid time rejected')
const created = await a.call('POST', '/api/bookings', { customerName: 'Alice', items, slotStart: slot('10:00'), totalUsdc: '0.01' })
assert.equal(created.status, 201); assert.equal(created.body.booking.totalUsdc, '1.10'); assert.equal(created.body.payTo, merchant.address.toLowerCase())
assert.equal(created.body.booking.bookingStatus, 'awaiting_payment'); assert.equal(created.body.booking.paymentStatus, 'pending')
ok('booking priced by the server (client total ignored)')
const A1 = created.body.booking.id as string
assert.equal((await anon.call('GET', `/api/slots?date=${day}`)).body.slots.some((s: { time: string }) => s.time === '10:00'), false); ok('held slot disappears from availability')
assert.equal((await a.call('GET', '/api/bookings')).body.bookings.length, 1)
assert.equal((await b.call('GET', '/api/bookings')).body.bookings.length, 0); ok('another customer sees none of Alice\'s bookings')
assert.equal((await b.call('POST', `/api/bookings/${A1}/verify-payment`, { txHash: newHash() })).status, 404); ok('another customer cannot act on Alice\'s booking')
assert.equal((await b.call('POST', `/api/bookings/${A1}/cancel`)).status, 404)

// ---- 4. simultaneous attempts ---------------------------------------------------------
const race = await Promise.all([
  a.call('POST', '/api/bookings', { customerName: 'Alice', items, slotStart: slot('11:00') }),
  b.call('POST', '/api/bookings', { customerName: 'Bob', items, slotStart: slot('11:00') }),
  stranger_.call('POST', '/api/bookings', { customerName: 'Stranger', items, slotStart: slot('11:00') }),
])
assert.deepEqual(race.map(r => r.status).sort(), [201, 409, 409]); ok('3 simultaneous requests for one slot: exactly one wins')
const raceWinner = race.find(r => r.status === 201)!.body.booking.id as string
const winnerClient = race[0].status === 201 ? a : race[1].status === 201 ? b : stranger_
assert.ok((await winnerClient.call('POST', `/api/bookings/${raceWinner}/cancel`)).status === 200)
assert.equal((await b.call('POST', '/api/bookings', { customerName: 'Bob', items, slotStart: slot('11:00') })).status, 201); ok('cancelling an unpaid hold frees the slot')

// ---- 5. payment verification (server-side) ------------------------------------------
const pay = async (c: Client, id: string, hash: string) => c.call('POST', `/api/bookings/${id}/verify-payment`, { txHash: hash })
assert.equal((await pay(a, A1, newHash())).status, 202); ok('unknown / not-yet-mined transaction stays pending')
const wrongAmount = newHash(); chainTxs.set(wrongAmount, { from: alice.address.toLowerCase(), to: merchant.address.toLowerCase(), units: TOTAL_UNITS - 1n, txFrom: alice.address.toLowerCase(), block: 10n })
const r1 = await pay(a, A1, wrongAmount)
assert.equal(r1.status, 422); assert.equal(r1.body.booking.paymentStatus, 'failed'); ok('wrong amount is not accepted as paid')
const wrongTo = newHash(); chainTxs.set(wrongTo, { from: alice.address.toLowerCase(), to: stranger.address.toLowerCase(), units: TOTAL_UNITS, txFrom: alice.address.toLowerCase(), block: 11n })
assert.equal((await pay(a, A1, wrongTo)).status, 422); ok('payment to another wallet is not accepted')
const bobsTx = newHash(); chainTxs.set(bobsTx, { from: bob.address.toLowerCase(), to: merchant.address.toLowerCase(), units: TOTAL_UNITS, txFrom: bob.address.toLowerCase(), block: 12n })
assert.equal((await pay(a, A1, bobsTx)).status, 422); ok('someone else\'s payment cannot be claimed')
const reverted = newHash(); chainTxs.set(reverted, { from: alice.address.toLowerCase(), to: merchant.address.toLowerCase(), units: TOTAL_UNITS, txFrom: alice.address.toLowerCase(), block: 13n, reverted: true })
assert.equal((await pay(a, A1, reverted)).status, 422)
const good = newHash(); chainTxs.set(good, { from: alice.address.toLowerCase(), to: merchant.address.toLowerCase(), units: TOTAL_UNITS, txFrom: alice.address.toLowerCase(), block: 20n })
const paid = await pay(a, A1, good)
assert.equal(paid.status, 200); assert.equal(paid.body.booking.paymentStatus, 'paid'); assert.equal(paid.body.booking.bookingStatus, 'awaiting_confirmation')
assert.equal(paid.body.booking.paymentTxHash, good); assert.equal(paid.body.booking.payerWallet, alice.address.toLowerCase()); ok('verified payment -> Paid + Awaiting shop confirmation')
const second = await a.call('POST', '/api/bookings', { customerName: 'Alice', items, slotStart: slot('12:00') })
assert.equal((await pay(a, second.body.booking.id, good)).status, 409); ok('a payment transaction cannot be reused on a second booking')
assert.equal((await pay(a, A1, good)).body.verification, 'already_verified'); ok('re-verifying is idempotent')
assert.equal((await a.call('POST', `/api/bookings/${A1}/cancel`)).status, 409); ok('a paid booking cannot be cancelled by the customer')
assert.equal((await a.call('POST', `/api/merchant/bookings/${A1}/confirm`)).status, 403); ok('a customer cannot confirm their own booking')

// ---- 6. merchant confirm ---------------------------------------------------------------
const pending = (await m.call('GET', '/api/merchant/bookings')).body.bookings.filter((x: { bookingStatus: string }) => x.bookingStatus === 'awaiting_confirmation')
assert.equal(pending.length, 1); assert.equal(pending[0].customerName, 'Alice'); assert.equal(pending[0].paymentTxHash, good); assert.equal(pending[0].payerWallet, alice.address.toLowerCase())
ok('pending confirmations list shows customer, wallet and verified tx hash')
const conf = await m.call('POST', `/api/merchant/bookings/${A1}/confirm`, { note: 'See you' })
assert.equal(conf.status, 200); assert.equal(conf.body.booking.bookingStatus, 'confirmed'); assert.equal(conf.body.booking.paymentStatus, 'paid')
assert.equal((await a.call('GET', '/api/bookings')).body.bookings.find((x: { id: string }) => x.id === A1).bookingStatus, 'confirmed'); ok('confirm -> customer sees Confirmed on another request/device')
assert.equal((await m.call('POST', `/api/merchant/bookings/${A1}/decline`)).status, 409); ok('a confirmed booking cannot also be declined')
const notes = (await a.call('GET', '/api/notifications')).body.notifications
assert.ok(notes.some((n: { kind: string }) => n.kind === 'confirmed') && notes.some((n: { kind: string }) => n.kind === 'payment_verified')); ok('customer is notified of payment and confirmation')
assert.equal((await b.call('GET', '/api/notifications')).body.notifications.length, 0)

// ---- 7. decline -> slot released, refund pending -> refund recorded ---------------------
const slot2 = slot('14:00')
const B1 = (await b.call('POST', '/api/bookings', { customerName: 'Bob', items, slotStart: slot2 })).body.booking.id as string
const bobPay = newHash(); chainTxs.set(bobPay, { from: bob.address.toLowerCase(), to: merchant.address.toLowerCase(), units: TOTAL_UNITS, txFrom: bob.address.toLowerCase(), block: 30n })
assert.equal((await pay(b, B1, bobPay)).body.booking.paymentStatus, 'paid')
const dec = await m.call('POST', `/api/merchant/bookings/${B1}/decline`, { note: 'Closed that day' })
assert.equal(dec.body.booking.bookingStatus, 'declined'); assert.equal(dec.body.booking.paymentStatus, 'refund_pending'); ok('decline -> Declined + Refund pending')
assert.equal((await anon.call('GET', `/api/slots?date=${day}`)).body.slots.some((s: { start: string }) => s.start === slot2), true); ok('declining releases the slot')
assert.equal((await a.call('POST', '/api/bookings', { customerName: 'Alice', items, slotStart: slot2 })).status, 201)

const refund = (id: string, hash: string, client = m) => client.call('POST', `/api/merchant/bookings/${id}/refund`, { txHash: hash })
assert.equal((await refund(B1, newHash())).status, 202); ok('refund not yet on chain stays Refund pending')
const wrongRefundAmt = newHash(); chainTxs.set(wrongRefundAmt, { from: merchant.address.toLowerCase(), to: bob.address.toLowerCase(), units: TOTAL_UNITS - 5n, txFrom: merchant.address.toLowerCase(), block: 40n })
assert.equal((await refund(B1, wrongRefundAmt)).status, 422); ok('refund with the wrong amount is rejected')
const wrongRefundTo = newHash(); chainTxs.set(wrongRefundTo, { from: merchant.address.toLowerCase(), to: alice.address.toLowerCase(), units: TOTAL_UNITS, txFrom: merchant.address.toLowerCase(), block: 41n })
assert.equal((await refund(B1, wrongRefundTo)).status, 422); ok('refund to the wrong wallet is rejected')
const notShop = newHash(); chainTxs.set(notShop, { from: stranger.address.toLowerCase(), to: bob.address.toLowerCase(), units: TOTAL_UNITS, txFrom: stranger.address.toLowerCase(), block: 42n })
assert.equal((await refund(B1, notShop)).status, 422); ok('refund not sent from the shop wallet is rejected')
assert.equal((await refund(B1, bobPay)).status, 400); ok('the customer payment itself is not a refund')
assert.equal((await b.call('POST', `/api/merchant/bookings/${B1}/refund`, { txHash: newHash() })).status, 403); ok('only the owner can record a refund')
assert.equal((await refund(A1, newHash())).status, 409); ok('a confirmed (not declined) booking is not refundable')
const goodRefund = newHash(); chainTxs.set(goodRefund, { from: merchant.address.toLowerCase(), to: bob.address.toLowerCase(), units: TOTAL_UNITS, txFrom: merchant.address.toLowerCase(), block: 43n })
const refunded = await refund(B1, goodRefund)
assert.equal(refunded.status, 200); const rb = refunded.body.booking
assert.equal(rb.paymentStatus, 'refunded'); assert.equal(rb.bookingStatus, 'declined'); assert.equal(rb.refund.txHash, goodRefund)
assert.equal(rb.refund.amountUsdc, '1.10'); assert.equal(rb.refund.to, bob.address.toLowerCase()); assert.equal(rb.refund.processedBy, merchant.address.toLowerCase()); assert.ok(rb.refund.recordedAt)
ok('verified refund -> Refunded, with who / when / amount / tx hash recorded')
assert.equal((await b.call('GET', '/api/bookings')).body.bookings.find((x: { id: string }) => x.id === B1).paymentStatus, 'refunded')
assert.equal((await refund(B1, goodRefund)).status, 409); ok('refund cannot be recorded twice')

// ---- 8. hold expiry and late payment -------------------------------------------------------
const slot3 = slot('15:00')
const H1 = (await a.call('POST', '/api/bookings', { customerName: 'Alice', items, slotStart: slot3 })).body.booking.id as string
await sql`update bookings set hold_expires_at = now() - interval '1 minute' where id = ${H1}`
assert.equal((await anon.call('GET', `/api/slots?date=${day}`)).body.slots.some((s: { start: string }) => s.start === slot3), true); ok('an expired unpaid hold frees the slot')
const lateOk = newHash(); chainTxs.set(lateOk, { from: alice.address.toLowerCase(), to: merchant.address.toLowerCase(), units: TOTAL_UNITS, txFrom: alice.address.toLowerCase(), block: 50n })
assert.equal((await pay(a, H1, lateOk)).body.booking.bookingStatus, 'awaiting_confirmation'); ok('late payment re-takes the slot if it is still free')
const slot4 = slot('15:30')
const H2 = (await a.call('POST', '/api/bookings', { customerName: 'Alice', items, slotStart: slot4 })).body.booking.id as string
await sql`update bookings set hold_expires_at = now() - interval '1 minute' where id = ${H2}`
assert.equal((await b.call('POST', '/api/bookings', { customerName: 'Bob', items, slotStart: slot4 })).status, 201)
const lateLost = newHash(); chainTxs.set(lateLost, { from: alice.address.toLowerCase(), to: merchant.address.toLowerCase(), units: TOTAL_UNITS, txFrom: alice.address.toLowerCase(), block: 51n })
const lost = await pay(a, H2, lateLost)
assert.equal(lost.body.verification, 'slot_lost'); assert.equal(lost.body.booking.bookingStatus, 'cancelled'); assert.equal(lost.body.booking.paymentStatus, 'refund_pending')
ok('late payment after the slot was taken -> Cancelled + Refund pending (money is not lost)')

// ---- 9. completion --------------------------------------------------------------------------
assert.equal((await m.call('POST', `/api/merchant/bookings/${A1}/complete`)).status, 409); ok('a future appointment cannot be marked completed')
await sql`update bookings set slot_start = now() - interval '1 hour' where id = ${A1}`
assert.equal((await m.call('POST', `/api/merchant/bookings/${A1}/complete`)).body.booking.bookingStatus, 'completed'); ok('past confirmed appointment can be completed')


// ---- 10. customer profiles and photos ---------------------------------------------------------
// A real 16x16 baseline JPEG (made once, embedded so the test needs no image library).
const BASE_JPEG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAQABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAgEAABAgUFAAAAAAAAAAAAAAASBhQAARETFiQyQ2Kh/8QAFAEBAAAAAAAAAAAAAAAAAAAABf/EABsRAAAHAQAAAAAAAAAAAAAAAAAUJDFRY4GR/9oADAMBAAIRAxEAPwCXQqRyp9rmjYOK4RF2lTb7BdJHFWOuduT4rYiPadd3kEKrsVfaF25DltiJdZ13eQXSuypjoWjY+W4RD1lTb7BykzXkdcFJCluzxh//2Q==', 'base64')
/** The same picture with its header claiming a different size (the server checks the header). */
const makeJpeg = (side: number) => {
  const out = new Uint8Array(BASE_JPEG)
  for (let i = 2; i < out.length - 8; i++) {
    if (out[i] === 0xff && out[i + 1] === 0xc0) { out[i + 5] = side >> 8; out[i + 6] = side & 0xff; out[i + 7] = side >> 8; out[i + 8] = side & 0xff; break }
  }
  return out
}
const seg = (marker: number, payload: Uint8Array) => Uint8Array.from([0xff, marker, ((payload.length + 2) >> 8) & 0xff, (payload.length + 2) & 0xff, ...payload])
const text = (t: string) => new TextEncoder().encode(t)
/** Put an EXIF/GPS-looking APP1, a COM comment and trailing hidden bytes into a real JPEG. */
const dirty = (jpg: Uint8Array) => {
  const extra = [...seg(0xe1, text('Exif\0\0GPS-LAT-12.345 SECRET-CAMERA-SERIAL')), ...seg(0xfe, text('hidden comment SECRET-COMMENT'))]
  return Uint8Array.from([...jpg.slice(0, 2), ...extra, ...jpg.slice(2), ...text('TRAILING-SECRET-PAYLOAD')])
}
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64')
const put = (c: Client, body: unknown) => c.call('PUT', '/api/profile', body)
const lurker = privateKeyToAccount(generatePrivateKey()); const l = new Client(); await l.signIn(lurker)

assert.equal((await anon.call('GET', '/api/profile')).status, 401); assert.equal((await anon.raw('GET', '/api/profile/photo')).status, 401); ok('profile and photo need sign-in')
const p1 = await put(a, { displayName: '  Alice   Kumar ' })
assert.equal(p1.status, 200); assert.equal(p1.body.profile.displayName, 'Alice Kumar'); assert.equal(p1.body.profile.hasPhoto, false); ok('display name saved (trimmed, spaces collapsed)')
for (const bad of ['A', 'x'.repeat(61), 'Eve\u0007', '', 'rtl\u202etrick']) assert.equal((await put(a, { displayName: bad })).status, 400)
ok('invalid names rejected (too short/long, control and bidi characters)')
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
assert.equal((await put(a, { displayName: 'Alice', photo: b64(png) })).status, 400); ok('non-JPEG upload rejected')
assert.equal((await put(a, { displayName: 'Alice', photo: b64(text('not an image at all')) })).status, 400); ok('random bytes rejected')
assert.equal((await put(a, { displayName: 'Alice', photo: b64(makeJpeg(600)) })).status, 400); ok('oversized dimensions rejected')
assert.ok([400, 413].includes((await put(a, { displayName: 'Alice', photo: b64(new Uint8Array(400_000).fill(65)) })).status)); ok('oversized upload rejected')

const clean = makeJpeg(256); const withMeta = dirty(clean)
const up = await put(a, { displayName: 'Alice Kumar', photo: b64(withMeta) })
assert.equal(up.status, 200); assert.equal(up.body.profile.hasPhoto, true); assert.ok(typeof up.body.profile.photoVersion === 'number'); ok('valid photo saved')
const ownRes = await a.raw('GET', '/api/profile/photo'); const stored = new Uint8Array(await ownRes.arrayBuffer())
assert.equal(ownRes.status, 200); assert.equal(ownRes.headers.get('content-type'), 'image/jpeg'); assert.equal(ownRes.headers.get('x-content-type-options'), 'nosniff')
assert.equal(stored[0], 0xff); assert.equal(stored[1], 0xd8); assert.equal(stored[stored.length - 2], 0xff); assert.equal(stored[stored.length - 1], 0xd9)
const storedText = Buffer.from(stored).toString('latin1')
for (const needle of ['Exif', 'GPS-LAT', 'SECRET-CAMERA', 'SECRET-COMMENT', 'TRAILING-SECRET']) assert.equal(storedText.includes(needle), false, needle)
assert.ok(Buffer.from(withMeta).toString('latin1').includes('Exif')); ok('stored photo has EXIF, comments and hidden trailing bytes removed')

// privacy between customers
assert.equal((await b.call('GET', '/api/profile')).body.profile.displayName, null); assert.equal((await b.raw('GET', '/api/profile/photo')).status, 404); ok("another customer cannot read Alice's profile or photo")
assert.equal((await a.call('GET', `/api/merchant/customers/${bob.address}/photo`)).status, 403); ok('a customer cannot use the owner photo endpoint')
assert.equal((await anon.call('GET', `/api/merchant/customers/${alice.address}/photo`)).status, 403)
const ownerPhoto = await m.raw('GET', `/api/merchant/customers/${alice.address}/photo`)
assert.equal(ownerPhoto.status, 200); assert.equal(ownerPhoto.headers.get('content-type'), 'image/jpeg'); ok('the shop owner can see the photo of a customer who has a booking')
assert.equal((await put(l, { displayName: 'Lurker', photo: b64(makeJpeg(128)) })).status, 200)
assert.equal((await m.raw('GET', `/api/merchant/customers/${lurker.address}/photo`)).status, 404); ok('no photo access for a customer who has made no booking (no directory)')
assert.equal((await m.raw('GET', `/api/merchant/customers/${bob.address}/photo`)).status, 404); ok('no photo = 404, no error details leak')
const list = (await m.call('GET', '/api/merchant/bookings')).body.bookings
assert.equal(typeof list.find((x: { customerWallet: string }) => x.customerWallet === alice.address.toLowerCase()).customerPhotoVersion, 'number')
assert.equal(list.find((x: { customerWallet: string }) => x.customerWallet === bob.address.toLowerCase()).customerPhotoVersion, null)
assert.equal(list.some((x: { customerWallet: string }) => x.customerWallet === lurker.address.toLowerCase()), false); ok('dashboard lists only customers with bookings, with photo version')
assert.equal(JSON.stringify((await a.call('GET', '/api/bookings')).body).includes('customerPhotoVersion":1'), false)

// snapshot: renaming the profile does not rewrite old bookings
assert.equal((await put(a, { displayName: 'Alice Renamed' })).body.profile.displayName, 'Alice Renamed'); assert.equal((await a.call('GET', '/api/profile')).body.profile.hasPhoto, true)
const old = (await a.call('GET', '/api/bookings')).body.bookings.find((x: { id: string }) => x.id === A1)
assert.equal(old.customerName, 'Alice'); ok('booking keeps the name it was made with after the profile is edited (photo kept when omitted)')
assert.equal((await put(a, { displayName: 'Alice Renamed', photo: null })).body.profile.hasPhoto, false); assert.equal((await a.raw('GET', '/api/profile/photo')).status, 404); ok('photo can be removed')


// ---- 11. Help & Feedback ----------------------------------------------------------------------
const ip = (n: number) => ({ 'x-forwarded-for': `203.0.113.${n}` })
const fb = (c: Client, body: Record<string, unknown>, n = 1) => c.call('POST', '/api/feedback', body, ip(n))
const report = { category: 'bug', title: 'Slots do not load', description: 'The slot list stays empty on my phone.', tech: { page: 'cart', language: 'en', browser: 'Chrome 120', device: 'mobile', appVersion: 'abc1234' } }

for (const bad of [{ ...report, category: 'nope' }, { ...report, title: 'x' }, { ...report, description: 'short' }, { ...report, email: 'not an email' }, { ...report, bookingRef: 'hello' }, { ...report, email: 'a@b.c, evil@x.com' }]) {
  assert.equal((await fb(anon, bad)).status, 400)
}
assert.equal(mailbox.length, 0); assert.equal((await sql`select count(*)::int as n from feedback_reports`)[0].n, 0); ok('invalid reports are rejected by the server: nothing saved, nothing emailed')

const sent = await fb(anon, { ...report, email: 'user@example.com', bookingRef: 'bk-abc123-x1y2', steps: '1. Open cart', expected: 'Slots show', actual: 'Empty' })
assert.equal(sent.status, 200); assert.equal(sent.body.saved, true); assert.equal(sent.body.emailSent, true); assert.equal(sent.body.emailStatus, 'sent'); assert.match(sent.body.reportId, /^FB-[0-9A-F]{8}$/)
assert.equal(mailbox.length, 1); const mail = mailbox[0]
assert.equal(mail.to, 'admin@feedback-test.invalid'); assert.equal(mail.replyTo, 'user@example.com'); assert.match(mail.subject, /^\[NaiKiDukaan\] Bug report: Slots do not load$/)
for (const needle of ['Steps to reproduce', '1. Open cart', 'BK-ABC123-X1Y2', 'Page: cart', 'Browser: Chrome 120', 'Device: mobile', 'App version: abc1234']) assert.ok(mail.text.includes(needle), needle)
assert.ok(mail.text.includes('Wallet address: (not shared)')); ok('valid report is emailed to the configured admin address with only the chosen details')
assert.equal(JSON.stringify(sent.body).includes('feedback-test.invalid'), false); ok('the admin address is never sent back to the browser')

const walletIn = await fb(a, { ...report, includeWallet: true }, 2)
assert.equal(walletIn.status, 200); assert.ok(mailbox[1].text.includes(`Wallet address: ${alice.address.toLowerCase()}`)); ok('wallet is added only when ticked, from the server session')
await fb(a, { ...report }, 3); assert.ok(mailbox[2].text.includes('Wallet address: (not shared)')); ok('signed-in users are not tagged with a wallet unless they opt in')
await fb(anon, { ...report, includeWallet: true }, 4); assert.ok(mailbox[3].text.includes('(not shared)') && !mailbox[3].text.toLowerCase().includes('0x')); ok('a faked wallet opt-in without a session adds nothing')
const wallBody = await fb(a, { ...report, includeWallet: true, wallet: '0xdeadbeef', tx: '0xabc' }, 5)
assert.equal(wallBody.status, 200); assert.equal(mailbox[4].text.includes('deadbeef'), false); ok('extra fields such as a wallet or transaction in the request are ignored')

const sug = await fb(anon, { category: 'suggestion', title: 'Dark mode', description: 'Please add a lighter theme.', steps: 'ignored', expected: 'ignored', actual: 'ignored' }, 6)
assert.equal(sug.status, 200); assert.equal(mailbox[5].text.includes('Steps to reproduce'), false); ok('bug-only fields are dropped for other categories')
const inject = await fb(anon, { ...report, title: 'Hello\r\nBcc: attacker@evil.test' }, 7)
assert.equal(inject.status, 200); assert.equal(mailbox[6].subject.includes('\n'), false); assert.equal(mailbox[6].subject.includes('\r'), false); ok('line breaks in the title cannot inject email headers')

const before = mailbox.length
const trap = await fb(anon, { ...report, website: 'http://spam.example' }, 8)
const rowsBefore = (await sql`select count(*)::int as n from feedback_reports`)[0].n
assert.equal(trap.status, 200); assert.equal(mailbox.length, before); assert.equal(trap.body.emailSent, false); assert.equal((await sql`select count(*)::int as n from feedback_reports`)[0].n, rowsBefore); ok('honeypot: bots get a quiet success; nothing is saved or emailed')

mailFails = true
const down = await fb(anon, report, 9)
assert.equal(down.status, 200); assert.equal(down.body.saved, true); assert.equal(down.body.emailSent, false); assert.equal(down.body.emailStatus, 'failed')
const failedRow = (await sql`select email_status, emailed_at from feedback_reports where id = ${down.body.reportId}`)[0]
assert.equal(failedRow.email_status, 'failed'); assert.equal(failedRow.emailed_at, null); ok('email provider failure: report is still SAVED, and email is reported as NOT sent')
assert.equal(down.body.emailDomainRequired, true)
assert.ok(String(down.body.emailError).includes('verify a domain')); assert.ok(!String(down.body.emailError).includes('owner@example.test')); assert.ok(String(down.body.emailError).includes('[address hidden]'))
ok('Resend refusal: the public answer carries the provider wording, hides any address, and says a verified domain is required')
const exact = (await sql`select email_error from feedback_reports where id = ${down.body.reportId}`)[0].email_error as string
assert.ok(exact.includes('owner@example.test')); ok('the exact Resend error is stored for the owner')
mailFails = false

const noMailConfig = createApp({ ...deps, config: { ...config, resendApiKey: null, feedbackFrom: null } })
const mailCount = mailbox.length
const noCfg = await noMailConfig(new Request(`${ORIGIN}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, ...ip(10) }, body: JSON.stringify(report) }))
const noCfgBody = (await noCfg.json()) as { saved?: boolean; emailSent?: boolean; emailStatus?: string; reportId?: string }
assert.equal(noCfg.status, 200); assert.equal(noCfgBody.saved, true); assert.equal(noCfgBody.emailSent, false); assert.equal(noCfgBody.emailStatus, 'not_configured'); assert.equal(mailbox.length, mailCount)
assert.equal((await sql`select email_status from feedback_reports where id = ${noCfgBody.reportId ?? ""}`)[0].email_status, 'not_configured'); ok('email not set up (no verified sender): report saved, "email sent" is false, nothing contacted')

// no custom sender configured: the email goes out from Resend's own test sender, using the existing key only
const noSenderApp = createApp({ ...deps, config: { ...config, feedbackFrom: null } })
const noSender = await noSenderApp(new Request(`${ORIGIN}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, ...ip(11) }, body: JSON.stringify(report) }))
assert.equal(noSender.status, 200); assert.equal(mailbox[mailbox.length - 1].from, 'NaiKiDukaan <onboarding@resend.dev>'); ok('without FEEDBACK_FROM_EMAIL the existing Resend key sends from Resend\'s test sender (no new credentials)')

// private admin view
assert.equal((await anon.call('GET', '/api/merchant/feedback')).status, 403)
assert.equal((await a.call('GET', '/api/merchant/feedback')).status, 403); ok('feedback reports are hidden from anonymous visitors and customers')
const adminList = await m.call('GET', '/api/merchant/feedback')
assert.equal(adminList.status, 200); assert.ok(adminList.body.reports.length >= 8); assert.equal(adminList.body.newCount, adminList.body.reports.filter((r: { status: string }) => r.status === 'new').length)
const first = adminList.body.reports.find((r: { id: string }) => r.id === sent.body.reportId)
assert.equal(first.title, 'Slots do not load'); assert.equal(first.replyEmail, 'user@example.com'); assert.equal(first.bookingRef, 'BK-ABC123-X1Y2'); assert.equal(first.wallet, null); assert.equal(first.tech.browser, 'Chrome 120'); assert.equal(first.emailStatus, 'sent')
const walletReport = adminList.body.reports.find((r: { wallet: string | null }) => r.wallet)
assert.equal(walletReport.wallet, alice.address.toLowerCase()); ok('shop owner sees saved reports with details; wallet only where the sender opted in')
assert.equal(JSON.stringify(adminList.body).includes('203.0.113'), false); ok('no network address is stored or shown with reports')
assert.equal((await b.call('POST', `/api/merchant/feedback/${first.id}/status`, { status: 'read' })).status, 403)
assert.equal((await m.call('POST', `/api/merchant/feedback/${first.id}/status`, { status: 'bogus' })).status, 400)
assert.equal((await m.call('POST', `/api/merchant/feedback/FB-00000001/status`, { status: 'read' })).status, 404)
assert.equal((await m.call('POST', `/api/merchant/feedback/${first.id}/status`, { status: 'resolved' })).body.report.status, 'resolved'); ok('only the owner can change a report status (new / read / resolved)')

const results: number[] = []
for (let i = 0; i < 7; i++) results.push((await fb(anon, report, 50)).status)
assert.deepEqual(results, [200, 200, 200, 200, 200, 429, 429]); ok('rate limit: 5 reports per hour per sender, then 429')
assert.equal((await fb(anon, report, 51)).status, 200); ok('another sender is not affected')
const attempt = await sql`select * from feedback_attempts limit 1`
assert.deepEqual(Object.keys(attempt[0]).sort(), ['created_at', 'id', 'sender_hash']); assert.equal(String(attempt[0].sender_hash).includes('203'), false); ok('only a keyed hash and a timestamp are kept for rate limiting')


// ---- 12. diagnostics: health, missing settings, missing migrations, unreachable database ------
const health = await anon.call('GET', '/api/health')
assert.equal(health.status, 200); assert.equal(health.body.ok, true); assert.equal(health.body.migrationsApplied, true); assert.equal(health.body.feedbackEmail, true)
assert.deepEqual(Object.values(health.body.tables), [true, true, true, true, true, true]); ok('health reports database, all tables and email setup')
assert.equal(JSON.stringify(health.body).includes(dbUrl), false); assert.equal(JSON.stringify(health.body).includes('feedback-test.invalid'), false); ok('health never reveals secrets or addresses')

await sql.unsafe('drop database if exists nkd_empty_test'); await sql.unsafe('create database nkd_empty_test')
const emptyUrl = dbUrl.replace(/\/[^/]+$/, '/nkd_empty_test')
const emptySql = createSql(emptyUrl)
const emptyApp = createApp({ ...deps, sql: emptySql, config: { ...config, databaseUrl: emptyUrl } })
const call = (a: typeof app, path: string) => a(new Request(`${ORIGIN}${path}`, { headers: { origin: ORIGIN } }))
const noTables = await call(emptyApp, `/api/slots?date=${day}`)
const noTablesBody = (await noTables.json()) as { code?: string; error?: string }
assert.equal(noTables.status, 503); assert.equal(noTablesBody.code, 'migrations_missing'); assert.match(noTablesBody.error ?? '', /migrations/); ok('database without migrations -> 503 migrations_missing (not a vague 500/404)')
const emptyHealth = (await (await call(emptyApp, '/api/health')).json()) as { ok: boolean; migrationsApplied: boolean; database: boolean }
assert.equal(emptyHealth.ok, false); assert.equal(emptyHealth.database, true); assert.equal(emptyHealth.migrationsApplied, false); ok('health flags missing migrations')
await emptySql.end(); await sql.unsafe('drop database nkd_empty_test')

const deadUrl = 'postgres://postgres:wrong@127.0.0.1:59999/none'
const deadSql = createSql(deadUrl)
const deadApp = createApp({ ...deps, sql: deadSql, config: { ...config, databaseUrl: deadUrl } })
const dead = await call(deadApp, `/api/slots?date=${day}`)
const deadBody = (await dead.json()) as { code?: string }
assert.equal(dead.status, 503); assert.equal(deadBody.code, 'database_unreachable'); ok('unreachable database -> 503 database_unreachable')
const deadHealth = (await (await call(deadApp, '/api/health')).json()) as { database: boolean; ok: boolean }
assert.equal(deadHealth.database, false); assert.equal(deadHealth.ok, false)
await deadSql.end({ timeout: 1 })

// The serverless entry point with NO settings at all (what a fresh Vercel project looks like)
const { default: handler, resolveApiUrl } = await import('../server/node.js')
assert.equal(resolveApiUrl('/api/auth/nonce'), '/api/auth/nonce')
assert.equal(resolveApiUrl('/api/index?route=auth/nonce'), '/api/auth/nonce')
assert.equal(resolveApiUrl('/api/index?route=bookings%2FBK-1%2Fverify-payment'), '/api/bookings/BK-1/verify-payment')
assert.equal(resolveApiUrl('/api/index?route=slots&date=2026-12-06'), '/api/slots?date=2026-12-06')
assert.equal(resolveApiUrl('/api/index?route=merchant/customers/0xabc/photo&v=3'), '/api/merchant/customers/0xabc/photo?v=3')
assert.equal(resolveApiUrl('/api/slots?route=x'), '/api/slots?route=x'); ok('Vercel rewrite: /api/index?route=<path> maps back to the original nested API path')
const saved = { d: process.env.DATABASE_URL, s: process.env.SESSION_SECRET }
delete process.env.DATABASE_URL; delete process.env.SESSION_SECRET
const run = async (url: string) => {
  const out: { status: number; body: string } = { status: 0, body: '' }
  const res = { statusCode: 0, setHeader() {}, end(b?: string) { out.status = this.statusCode; out.body = b ?? '' } }
  await handler({ url, method: 'GET', headers: { host: 'x.test' } } as never, res as never)
  return { status: out.status, body: JSON.parse(out.body) as Record<string, unknown> }
}
const unconf = await run('/api/me')
assert.equal(unconf.status, 503); assert.equal(unconf.body.code, 'not_configured'); assert.deepEqual(unconf.body.missing, ['DATABASE_URL', 'SESSION_SECRET'])
assert.match(String(unconf.body.error), /not set up/); ok('no settings -> 503 not_configured naming the missing variables (not a vague message)')
const unconfHealth = await run('/api/health')
assert.equal(unconfHealth.status, 200); assert.equal(unconfHealth.body.configured, false); assert.deepEqual(unconfHealth.body.missing, ['DATABASE_URL', 'SESSION_SECRET']); ok('health works even before any setting exists')
process.env.SESSION_SECRET = 'short'
assert.deepEqual((await run('/api/me')).body.missing, ['DATABASE_URL', 'SESSION_SECRET (must be at least 24 characters)']); ok('a too-short session secret is reported')
if (saved.d) process.env.DATABASE_URL = saved.d; if (saved.s) process.env.SESSION_SECRET = saved.s; else delete process.env.SESSION_SECRET

// ---------- 12. Bookings tab: owner sees everyone, customers see only themselves, views agree ----------
{
  const mine = (await m.call('GET', '/api/bookings')).body.bookings as { customerWallet: string }[]
  assert.ok(mine.every(x => x.customerWallet === merchant.address.toLowerCase())); ok('owner wallet using the customer endpoint sees only its own bookings')
  const everyone = (await m.call('GET', '/api/merchant/bookings')).body.bookings as { id: string; customerWallet: string; bookingStatus: string; paymentStatus: string; createdAt: string }[]
  assert.ok(new Set(everyone.map(x => x.customerWallet)).size >= 2); ok('owner dashboard lists bookings from several customers')
  assert.ok(everyone.every(x => x.createdAt)); ok('owner list carries timestamps')
  for (const [who, client] of [[alice.address, a], [bob.address, b]] as const) {
    const own = (await client.call('GET', '/api/bookings')).body.bookings as { id: string; customerWallet: string; bookingStatus: string; paymentStatus: string }[]
    assert.ok(own.every(x => x.customerWallet === who.toLowerCase())); ok('customer endpoint returns only that wallet')
    for (const x of own) {
      const o = everyone.find(e => e.id === x.id)
      if (o) assert.deepEqual([o.bookingStatus, o.paymentStatus], [x.bookingStatus, x.paymentStatus])
    }
    ok('merchant and customer views show identical statuses')
  }
  assert.equal((await a.call('GET', '/api/merchant/bookings')).status, 403); ok('customer cannot call the owner list')
}

// self-healing: the table was never created in production
{
  const { readFileSync } = await import('node:fs')
  const { FEEDBACK_REPORTS_SQL, resetEnsureForTests } = await import('../server/schema.js')
  assert.equal(FEEDBACK_REPORTS_SQL.trim(), readFileSync(new URL('../supabase/migrations/20261204100000_feedback_reports.sql', import.meta.url), 'utf8').trim()); ok('server self-heal script is identical to the Supabase migration')
  resetEnsureForTests()
  await sql`drop table feedback_reports`
  const hb = await (await app(new Request(`${ORIGIN}/api/health`))).json() as { ok: boolean; tables: Record<string, boolean>; feedbackEmailSetup: Record<string, unknown> }
  assert.equal(hb.tables.feedback_reports, true); assert.equal(hb.ok, true); ok('health creates the missing feedback table and then reports healthy')
  assert.deepEqual(hb.feedbackEmailSetup, { resendApiKey: true, recipient: true, sender: 'custom' }); ok('health reports which email pieces exist (yes/no only)')
  resetEnsureForTests()
  await sql`drop table feedback_reports`
  const healed = await fb(anon, report, 12)
  assert.equal(healed.status, 200); assert.equal(healed.body.saved, true)
  assert.equal((await sql`select count(*)::int as n from feedback_reports where id = ${healed.body.reportId}`)[0].n, 1); ok('submitting a report with the table missing creates it and SAVES the report')
}

console.log(`\n${passed} checks passed`)
await sql.end()
