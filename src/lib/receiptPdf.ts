/**
 * receiptPdf.ts: wraps the rendered receipt JPEG in a one-page PDF (no library).
 * The page is exactly the receipt, and the Arc Explorer link is a real clickable
 * link annotation placed over the printed URL.
 */
import type { LinkRect } from '@/lib/receiptCanvas'

const PAGE_WIDTH_PT = 450 // about A5 width; height follows the receipt

const enc = new TextEncoder()
const num = (n: number) => (Math.round(n * 100) / 100).toString()

/** Escape a string for a PDF literal string (ASCII URL expected). */
const pdfString = (s: string) => s.replace(/[\\()]/g, m => `\\${m}`).replace(/[^\x20-\x7e]/g, '')

export function buildReceiptPdf(opts: {
  jpeg: Uint8Array
  /** JPEG size in px */
  widthPx: number
  heightPx: number
  /** px per logical unit that LinkRect uses */
  scale: number
  links: LinkRect[]
  title: string
}): Blob {
  const { jpeg, widthPx, heightPx, scale, links, title } = opts
  const pageW = PAGE_WIDTH_PT
  const pageH = (pageW * heightPx) / widthPx
  const ptPerPx = pageW / widthPx

  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let size = 0
  const push = (b: Uint8Array) => {
    chunks.push(b)
    size += b.length
  }
  const text = (s: string) => push(enc.encode(s))
  const beginObj = (n: number) => {
    offsets[n] = size
    text(`${n} 0 obj\n`)
  }

  text('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')

  // Object numbers: 1 catalog, 2 pages, 3 page, 4 image, 5 contents, 6 info, 7+ link annotations
  beginObj(1)
  text('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  beginObj(2)
  text('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')

  const annotRefs = links.map((_, i) => `${7 + i} 0 R`).join(' ')
  beginObj(3)
  text(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(pageW)} ${num(pageH)}] ` +
      `/Resources << /XObject << /Im0 4 0 R >> /ProcSet [/PDF /ImageC] >> /Contents 5 0 R` +
      (links.length ? ` /Annots [${annotRefs}]` : '') +
      ' >>\nendobj\n',
  )

  beginObj(4)
  text(
    `<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  )
  push(jpeg)
  text('\nendstream\nendobj\n')

  const content = `q ${num(pageW)} 0 0 ${num(pageH)} 0 0 cm /Im0 Do Q`
  beginObj(5)
  text(`<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`)

  beginObj(6)
  text(`<< /Title (${pdfString(title)}) /Producer (NaiKiDukaan) >>\nendobj\n`)

  links.forEach((l, i) => {
    const x1 = l.x * scale * ptPerPx
    const x2 = (l.x + l.w) * scale * ptPerPx
    const yTop = pageH - l.y * scale * ptPerPx
    const yBottom = pageH - (l.y + l.h) * scale * ptPerPx
    beginObj(7 + i)
    text(
      `<< /Type /Annot /Subtype /Link /Rect [${num(x1)} ${num(yBottom)} ${num(x2)} ${num(yTop)}] ` +
        `/Border [0 0 0] /A << /S /URI /URI (${pdfString(l.url)}) >> >>\nendobj\n`,
    )
  })

  const count = 7 + links.length
  const xrefAt = size
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`
  for (let n = 1; n < count; n++) xref += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`
  text(xref)
  text(`trailer\n<< /Size ${count} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`)

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}
