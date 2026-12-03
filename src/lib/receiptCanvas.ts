/**
 * receiptCanvas.ts: draws the NaiKiDukaan receipt itself onto a canvas (not a
 * screenshot of the page). The same canvas feeds the JPEG file and the PDF.
 * Layout is measured first so the receipt is exactly as tall as its content.
 */
import { formatAppointment, formatPaidAt, type ReceiptData } from '@/lib/receipt'

const W = 900          // logical width in px
const SCALE = 2        // render at 2x for sharp text on phones
const M = 56           // side margin
const CW = W - M * 2   // content width

const SANS = '"DM Sans","Segoe UI",Roboto,"Noto Sans","Noto Sans Devanagari",Arial,sans-serif'
const SERIF = 'Georgia,"Times New Roman",serif'
const MONO = '"JetBrains Mono",Menlo,Consolas,"Courier New",monospace'

const C = {
  bg: '#FBF5E6',
  band: '#0B2A20',
  gold: '#E6C168',
  goldDark: '#B8862B',
  ink: '#16221C',
  muted: '#6B6A5C',
  line: '#E2D7B8',
  green: '#1F7A4D',
  greenBg: '#E3F4EA',
  amberBg: '#FFF3D6',
  amber: '#8A5A00',
  link: '#1B5FA8',
}

export interface LinkRect {
  /** logical px, origin top-left */
  x: number
  y: number
  w: number
  h: number
  url: string
}

export interface RenderedReceipt {
  canvas: HTMLCanvasElement
  /** canvas px per logical px */
  scale: number
  links: LinkRect[]
}

/** Break text at any character so long hashes and URLs fit the width. */
function wrapChars(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const ch of text) {
    if (cur && ctx.measureText(cur + ch).width > maxW) {
      out.push(cur)
      cur = ch
    } else {
      cur += ch
    }
  }
  if (cur) out.push(cur)
  return out
}

/** Break text at spaces; falls back to characters for a single very long word. */
function wrapWords(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []
  let cur = ''
  for (const word of text.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word
    if (ctx.measureText(next).width <= maxW) {
      cur = next
    } else {
      if (cur) lines.push(cur)
      if (ctx.measureText(word).width > maxW) {
        const parts = wrapChars(ctx, word, maxW)
        cur = parts.pop() ?? ''
        lines.push(...parts)
      } else {
        cur = word
      }
    }
  }
  if (cur) lines.push(cur)
  return lines
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function monogram(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const k = s / 40
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.beginPath()
  ctx.moveTo(20, 2)
  ctx.lineTo(36, 11)
  ctx.lineTo(36, 29)
  ctx.lineTo(20, 38)
  ctx.lineTo(4, 29)
  ctx.lineTo(4, 11)
  ctx.closePath()
  ctx.fillStyle = '#12503B'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.strokeStyle = C.gold
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(13.5, 28)
  ctx.lineTo(13.5, 12)
  ctx.lineTo(26.5, 28)
  ctx.lineTo(26.5, 12)
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.strokeStyle = C.gold
  ctx.stroke()
  ctx.restore()
}

function paint(ctx: CanvasRenderingContext2D, r: ReceiptData, draw: boolean, links: LinkRect[]): number {
  let y = 0
  const text = (
    s: string, x: number, baseline: number, font: string, color: string,
    align: CanvasTextAlign = 'left',
  ) => {
    ctx.font = font
    if (!draw) return
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(s, x, baseline)
  }
  const rule = (yy: number) => {
    if (!draw) return
    ctx.fillStyle = C.line
    ctx.fillRect(M, yy, CW, 2)
  }

  // Header band
  if (draw) {
    const g = ctx.createLinearGradient(0, 0, W, 0)
    g.addColorStop(0, '#0B2A20')
    g.addColorStop(1, '#16563F')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, 176)
    ctx.fillStyle = C.gold
    ctx.fillRect(0, 176, W, 5)
    monogram(ctx, M, 46, 84)
  }
  text('NaiKiDukaan', M + 108, 92, `700 46px ${SERIF}`, C.gold)
  text('PAYMENT RECEIPT', M + 110, 128, `600 19px ${SANS}`, '#F3E9C6')
  y = 181 + 44

  // Verified pill
  ctx.font = `700 22px ${SANS}`
  const pillText = 'PAYMENT VERIFIED'
  const pillW = ctx.measureText(pillText).width + 92
  if (draw) {
    roundRect(ctx, M, y, pillW, 52, 26)
    ctx.fillStyle = C.greenBg
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = C.green
    ctx.stroke()
    // check mark
    ctx.beginPath()
    ctx.moveTo(M + 22, y + 27)
    ctx.lineTo(M + 31, y + 36)
    ctx.lineTo(M + 46, y + 17)
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = C.green
    ctx.stroke()
  }
  text(pillText, M + 64, y + 34, `700 22px ${SANS}`, C.green)
  y += 52 + 30
  ctx.font = `400 19px ${SANS}`
  for (const l of wrapWords(ctx, 'Transaction receipt and USDC Transfer log were both verified on Arc Testnet.', CW)) {
    text(l, M, y, `400 19px ${SANS}`, C.muted)
    y += 27
  }

  // Amount
  y += 30
  text('AMOUNT PAID', M, y, `600 18px ${SANS}`, C.muted)
  y += 64
  text(`${r.totalUsdc} USDC`, M, y, `700 64px ${SERIF}`, '#0E3B2B')
  y += 38
  rule(y)
  y += 20

  const label = (s: string) => {
    y += 32
    text(s.toUpperCase(), M, y, `600 16px ${SANS}`, C.muted)
    y += 8
  }
  const value = (s: string, font = `500 25px ${SANS}`, color = C.ink, lh = 34) => {
    ctx.font = font
    for (const l of wrapWords(ctx, s, CW)) {
      y += lh
      text(l, M, y, font, color)
    }
    y += 6
  }

  label('Booking reference')
  value(r.reference, `700 26px ${MONO}`)
  label('Billed to')
  value(r.customerName, `700 34px ${SANS}`, C.ink, 44)

  label('Booked services')
  ctx.font = `500 24px ${SANS}`
  for (const it of r.items) {
    const price = `${it.lineUsdc} USDC`
    ctx.font = `600 24px ${SANS}`
    const priceW = ctx.measureText(price).width
    ctx.font = `500 24px ${SANS}`
    const lines = wrapWords(ctx, `${it.name} × ${it.qty}`, CW - priceW - 24)
    lines.forEach((l, i) => {
      y += 34
      text(l, M, y, `500 24px ${SANS}`, C.ink)
      if (i === 0) text(price, M + CW, y, `600 24px ${SANS}`, C.ink, 'right')
    })
  }
  y += 16
  if (draw) {
    ctx.fillStyle = C.line
    ctx.fillRect(M, y, CW, 2)
  }
  y += 36
  text('Total', M, y, `700 25px ${SANS}`, C.ink)
  text(`${r.totalUsdc} USDC`, M + CW, y, `700 25px ${SANS}`, '#0E3B2B', 'right')
  y += 14

  label('Appointment date and time')
  value(formatAppointment(r.appointmentDate, r.appointmentTime))
  label('Payment date and time (India time)')
  value(formatPaidAt(r.paidAtIso))
  label('Network')
  value('Arc Testnet (chain ID 5042002)')
  label('Payment status')
  value('Payment verified', `700 25px ${SANS}`, C.green)
  label('Paid from (payer wallet)')
  ctx.font = `500 20px ${MONO}`
  for (const l of wrapChars(ctx, r.payerWallet, CW)) {
    y += 29
    text(l, M, y, `500 20px ${MONO}`, C.ink)
  }
  y += 6
  label('Transaction hash')
  ctx.font = `500 20px ${MONO}`
  for (const l of wrapChars(ctx, r.txHash, CW)) {
    y += 29
    text(l, M, y, `500 20px ${MONO}`, C.ink)
  }
  y += 6
  label('Arc Explorer link')
  ctx.font = `500 20px ${MONO}`
  for (const l of wrapChars(ctx, r.explorerUrl, CW)) {
    y += 29
    text(l, M, y, `500 20px ${MONO}`, C.link)
    const w = ctx.measureText(l).width
    if (draw) {
      ctx.fillStyle = C.link
      ctx.fillRect(M, y + 4, w, 2)
    }
    links.push({ x: M, y: y - 22, w, h: 32, url: r.explorerUrl })
  }
  y += 14
  rule(y)
  y += 28

  // Appointment status: kept separate from payment verification and taken from the real booking status
  const statusTitle =
    r.bookingStatus === 'confirmed'
      ? 'Appointment: confirmed by the shop'
      : r.bookingStatus === 'completed'
        ? 'Appointment: completed'
        : 'Appointment: awaiting shop confirmation'
  const statusNote =
    r.bookingStatus === 'awaiting_confirmation'
      ? 'This receipt proves payment only. Your appointment is not confirmed until the shop confirms it.'
      : 'Payment was verified separately. The shop has confirmed this appointment.'
  const confirmed = r.bookingStatus !== 'awaiting_confirmation'
  const boxPad = 22
  ctx.font = `400 20px ${SANS}`
  const note = wrapWords(ctx, statusNote, CW - boxPad * 2)
  const boxH = boxPad + 26 + 10 + note.length * 28 + boxPad - 6
  if (draw) {
    roundRect(ctx, M, y, CW, boxH, 16)
    ctx.fillStyle = confirmed ? C.greenBg : C.amberBg
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = confirmed ? C.green : '#E8C766'
    ctx.stroke()
  }
  let by = y + boxPad + 20
  text(statusTitle, M + boxPad, by, `700 21px ${SANS}`, confirmed ? C.green : C.amber)
  by += 10
  for (const l of note) {
    by += 28
    text(l, M + boxPad, by, `400 20px ${SANS}`, C.ink)
  }
  y += boxH + 34

  ctx.font = `400 17px ${SANS}`
  for (const l of wrapWords(ctx, 'This is a payment receipt, not a tax invoice. Testnet payment: test USDC has no real value. Keep it for your records.', CW)) {
    y += 24
    text(l, M, y, `400 17px ${SANS}`, C.muted)
  }
  y += 14
  text('NaiKiDukaan · naikidukaan.vercel.app', M, y + 18, `600 17px ${SANS}`, C.goldDark)
  y += 18 + 36

  return y
}

/** Render the receipt. Resolves once fonts are ready so the text uses the site fonts. */
export async function renderReceipt(r: ReceiptData): Promise<RenderedReceipt> {
  try {
    await Promise.all([
      document.fonts.load(`500 24px "DM Sans"`),
      document.fonts.load(`700 24px "DM Sans"`),
      document.fonts.load(`500 20px "JetBrains Mono"`),
    ])
  } catch {
    // fall back to system fonts
  }

  const probe = document.createElement('canvas').getContext('2d')
  if (!probe) throw new Error('Canvas is not supported in this browser.')
  const height = Math.ceil(paint(probe, r, false, []))

  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not supported in this browser.')
  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, height)
  const links: LinkRect[] = []
  paint(ctx, r, true, links)
  return { canvas, scale: SCALE, links }
}

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not create the JPEG image.'))), 'image/jpeg', quality)
  })
}
