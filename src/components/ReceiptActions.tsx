/**
 * ReceiptActions: "Download PDF" and "Save as JPEG" for a VERIFIED payment.
 * Renders nothing unless it is given receipt data, and receipt data only exists
 * for verified payments (see lib/receipt.ts). The files are drawn from the
 * receipt data itself, not from a screenshot of the page.
 */
import { useState } from 'react'
import { toast } from 'sonner'
import { FileDown, Image as ImageIcon, Loader2 } from 'lucide-react'
import { receiptFileName, saveBlob, type ReceiptData } from '@/lib/receipt'
import { canvasToJpeg, renderReceipt } from '@/lib/receiptCanvas'
import { buildReceiptPdf } from '@/lib/receiptPdf'

type Kind = 'pdf' | 'jpg'

export function ReceiptActions({ receipt }: { receipt: ReceiptData | null }) {
  const [busy, setBusy] = useState<Kind | null>(null)
  if (!receipt) return null

  const run = async (kind: Kind) => {
    if (busy) return
    setBusy(kind)
    try {
      const { canvas, scale, links } = await renderReceipt(receipt)
      const jpeg = await canvasToJpeg(canvas)
      if (kind === 'jpg') {
        saveBlob(jpeg, receiptFileName(receipt, 'jpg'))
        toast.success('Receipt image saved')
      } else {
        const pdf = buildReceiptPdf({
          jpeg: new Uint8Array(await jpeg.arrayBuffer()),
          widthPx: canvas.width,
          heightPx: canvas.height,
          scale,
          links,
          title: `NaiKiDukaan receipt ${receipt.reference}`,
        })
        saveBlob(pdf, receiptFileName(receipt, 'pdf'))
        toast.success('Receipt PDF saved')
      }
    } catch (e) {
      toast.error((e as { message?: string })?.message ?? 'Could not create the receipt. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const btn = 'flex flex-1 items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-bold disabled:opacity-60'
  const style = {
    minHeight: '48px',
    background: 'var(--surface)',
    border: '1px solid var(--border-strong)',
    boxShadow: 'var(--shadow-raised)',
    color: 'var(--ink)',
  } as const

  return (
    <div className="flex gap-2 pt-1" role="group" aria-label="Download receipt">
      <button type="button" onClick={() => void run('pdf')} disabled={busy !== null} className={btn} style={style}>
        {busy === 'pdf' ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
        Download PDF
      </button>
      <button type="button" onClick={() => void run('jpg')} disabled={busy !== null} className={btn} style={style}>
        {busy === 'jpg' ? <Loader2 className="size-4 animate-spin" /> : <ImageIcon className="size-4" />}
        Save as JPEG
      </button>
    </div>
  )
}
