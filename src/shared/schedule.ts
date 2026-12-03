/**
 * schedule.ts: shop hours and Asia/Kolkata (IST) time helpers, shared by the
 * website and the booking server so both always agree on what a "slot" is.
 *
 * IST is a fixed UTC+05:30 offset (India has no daylight saving), so converting
 * between an IST wall-clock time and an absolute instant is exact.
 *
 * Shop hours are NOT in the original repository. These defaults are a starting
 * point for the owner to confirm: one booking per 30-minute slot, 10:00 to 20:00
 * IST, every day. Change them here and redeploy.
 */
export const SHOP_TZ = 'Asia/Kolkata'
const IST_OFFSET_MIN = 330

export const SCHEDULE = {
  /** first slot starts at this hour (IST, 24h) */
  openHour: 10,
  /** the last slot ends at this hour (IST, 24h) */
  closeHour: 20,
  slotMinutes: 30,
  /** a slot must start at least this many minutes from now */
  minLeadMinutes: 30,
  /** customers can book at most this many days ahead */
  maxDaysAhead: 30,
  /** how long an unpaid slot is held */
  holdMinutes: 15,
} as const

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/
const pad = (n: number) => String(n).padStart(2, '0')

export const isIstDate = (s: string) => DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))

/** IST wall-clock date and time -> absolute instant. */
export function istToInstant(date: string, time: string): Date {
  const [y, mo, d] = date.split('-').map(Number)
  const m = TIME_RE.exec(time)
  if (!isIstDate(date) || !m) throw new RangeError('Invalid IST date or time')
  return new Date(Date.UTC(y, mo - 1, d, Number(m[1]), Number(m[2])) - IST_OFFSET_MIN * 60_000)
}

/** Absolute instant -> IST wall-clock parts. */
export function instantToIst(at: Date): { date: string; time: string } {
  const t = new Date(at.getTime() + IST_OFFSET_MIN * 60_000)
  return {
    date: `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`,
    time: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`,
  }
}

/** Today's date in IST. */
export const istToday = (now = new Date()) => instantToIst(now).date

/** Add whole days to an IST date string. */
export function addIstDays(date: string, days: number): string {
  const t = new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000)
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

/** All "HH:mm" slot start times in a shop day. */
export function slotTimes(): string[] {
  const out: string[] = []
  for (let min = SCHEDULE.openHour * 60; min + SCHEDULE.slotMinutes <= SCHEDULE.closeHour * 60; min += SCHEDULE.slotMinutes) {
    out.push(`${pad(Math.floor(min / 60))}:${pad(min % 60)}`)
  }
  return out
}

/** True when the instant is one of the shop's bookable slot starts, in range. */
export function isBookableSlot(at: Date, now = new Date()): boolean {
  if (Number.isNaN(at.getTime())) return false
  const { date, time } = instantToIst(at)
  if (!slotTimes().includes(time)) return false
  if (at.getTime() < now.getTime() + SCHEDULE.minLeadMinutes * 60_000) return false
  return date <= addIstDays(istToday(now), SCHEDULE.maxDaysAhead)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "10 Dec 2026, 14:30 IST" */
export function formatIst(at: Date | string): string {
  const { date, time } = instantToIst(typeof at === 'string' ? new Date(at) : at)
  const [y, m, d] = date.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}, ${time} IST`
}
