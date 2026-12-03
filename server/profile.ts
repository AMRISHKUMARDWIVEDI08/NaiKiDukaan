/**
 * Customer profile: a display name and an optional photo, owned by the signed-in wallet.
 * The name and photo are provided by the customer and are NOT identity-verified. What is
 * verified is the wallet (by signature at sign-in, and as the payment sender on Arc Testnet).
 */
import { ImageError, sanitizeJpeg } from './jpeg.js'
import type { Deps } from './deps.js'
import { HttpError, json, readJson } from './http.js'

const MAX_PHOTO_BYTES = 150 * 1024
const MAX_BODY_BYTES = 300 * 1024

export interface ProfileDto {
  displayName: string | null
  hasPhoto: boolean
  /** changes whenever the photo changes; used to refresh cached images */
  photoVersion: number | null
}

const EMPTY: ProfileDto = { displayName: null, hasPhoto: false, photoVersion: null }

/** Plain text only: trims, collapses spaces, rejects control characters. */
export function cleanName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.normalize('NFC').replace(/\s+/g, ' ').trim() : ''
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(name)) throw new HttpError(400, 'The name contains characters that are not allowed.')
  if (Array.from(name).length < 2 || Array.from(name).length > 60) throw new HttpError(400, 'Enter a name of 2 to 60 characters.')
  return name
}

export async function getProfile(wallet: string, deps: Deps): Promise<Response> {
  const rows = await deps.sql`
    select display_name, photo is not null as has_photo, (extract(epoch from photo_updated_at) * 1000)::bigint as v
    from customer_profiles where wallet = ${wallet}`
  if (rows.length === 0) return json({ profile: EMPTY })
  const r = rows[0]
  const profile: ProfileDto = { displayName: String(r.display_name), hasPhoto: Boolean(r.has_photo), photoVersion: r.v === null ? null : Number(r.v) }
  return json({ profile })
}

/** PUT /api/profile {displayName, photo?: base64 JPEG | null}. photo omitted = keep, null = remove. */
export async function putProfile(req: Request, wallet: string, deps: Deps): Promise<Response> {
  const declared = Number(req.headers.get('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) throw new HttpError(413, 'That upload is too large.')
  const body = await readJson(req)
  const name = cleanName(body.displayName)

  let photo: Uint8Array | null | undefined
  if (body.photo === null) photo = null
  else if (body.photo !== undefined) {
    if (typeof body.photo !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.photo) || body.photo.length > MAX_BODY_BYTES) {
      throw new HttpError(400, 'The photo could not be read.')
    }
    const raw = Buffer.from(body.photo, 'base64')
    if (raw.length > MAX_PHOTO_BYTES) throw new HttpError(413, `The photo is too large. The limit is ${MAX_PHOTO_BYTES / 1024} KB after resizing.`)
    try {
      photo = sanitizeJpeg(raw).bytes
    } catch (e) {
      if (e instanceof ImageError) throw new HttpError(400, e.message)
      throw e
    }
  }

  const { sql } = deps
  if (photo === undefined) {
    await sql`
      insert into customer_profiles (wallet, display_name) values (${wallet}, ${name})
      on conflict (wallet) do update set display_name = excluded.display_name, updated_at = now()`
  } else if (photo === null) {
    await sql`
      insert into customer_profiles (wallet, display_name) values (${wallet}, ${name})
      on conflict (wallet) do update set display_name = excluded.display_name, photo = null, photo_updated_at = null, updated_at = now()`
  } else {
    const bytes = Buffer.from(photo)
    await sql`
      insert into customer_profiles (wallet, display_name, photo, photo_updated_at) values (${wallet}, ${name}, ${bytes}, now())
      on conflict (wallet) do update set display_name = excluded.display_name, photo = excluded.photo, photo_updated_at = now(), updated_at = now()`
  }
  return getProfile(wallet, deps)
}

function imageResponse(bytes: Uint8Array): Response {
  return new Response(Buffer.from(bytes), {
    headers: {
      'content-type': 'image/jpeg',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    },
  })
}

/** GET /api/profile/photo: the signed-in customer's own photo. */
export async function ownPhoto(wallet: string, deps: Deps): Promise<Response> {
  const rows = await deps.sql`select photo from customer_profiles where wallet = ${wallet} and photo is not null`
  if (rows.length === 0) throw new HttpError(404, 'No photo.')
  return imageResponse(rows[0].photo as Uint8Array)
}

/**
 * GET /api/merchant/customers/:wallet/photo: only for the shop owner, and only for a
 * customer who has actually made a booking (the same bookings the dashboard lists).
 */
export async function customerPhotoForOwner(target: string, deps: Deps): Promise<Response> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(target)) throw new HttpError(404, 'No photo.')
  const rows = await deps.sql`
    select p.photo from customer_profiles p
    where p.wallet = ${target.toLowerCase()} and p.photo is not null
      and exists (
        select 1 from bookings b
        where b.customer_wallet = p.wallet
          and not (b.booking_status = 'cancelled' and b.payment_status = 'pending')
          and not (b.booking_status = 'awaiting_payment' and b.payment_status = 'pending' and b.submitted_tx_hash is null))`
  if (rows.length === 0) throw new HttpError(404, 'No photo.')
  return imageResponse(rows[0].photo as Uint8Array)
}
