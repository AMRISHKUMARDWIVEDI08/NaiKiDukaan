/**
 * Server-side JPEG sanitiser. The website already re-encodes photos in the browser, but
 * the server never trusts that: it accepts only a real JPEG, rewrites it keeping just the
 * segments needed to display the picture, and drops everything else (EXIF, GPS, camera
 * and software tags, comments, thumbnails, and any bytes hidden after the image).
 */
export class ImageError extends Error {}

export interface CleanJpeg {
  bytes: Uint8Array
  width: number
  height: number
}

const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf])
// quantisation tables, Huffman tables, restart interval, and the scan itself
const KEEP = new Set([0xdb, 0xc4, 0xdd, 0xda])

export function sanitizeJpeg(input: Uint8Array, maxSide = 512): CleanJpeg {
  const n = input.length
  if (n < 4 || input[0] !== 0xff || input[1] !== 0xd8) throw new ImageError('The photo must be a JPEG image.')
  const out: number[] = [0xff, 0xd8]
  let width = 0
  let height = 0
  let sawScan = false
  let i = 2
  let ended = false

  while (i < n && !ended) {
    if (input[i] !== 0xff) throw new ImageError('The photo file is damaged.')
    while (input[i] === 0xff) i++
    const marker = input[i++]
    if (marker === 0xd9) {
      ended = true
      break
    }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || i + 2 > n) throw new ImageError('The photo file is damaged.')
    const len = (input[i] << 8) | input[i + 1]
    const end = i + len
    if (len < 2 || end > n) throw new ImageError('The photo file is damaged.')
    if (SOF.has(marker)) {
      if (len < 8) throw new ImageError('The photo file is damaged.')
      height = (input[i + 3] << 8) | input[i + 4]
      width = (input[i + 5] << 8) | input[i + 6]
    }
    if (SOF.has(marker) || KEEP.has(marker)) {
      out.push(0xff, marker)
      for (let k = i; k < end; k++) out.push(input[k])
    }
    i = end
    if (marker === 0xda) {
      sawScan = true
      // entropy-coded data runs until the next real marker (a 0xFF that is not stuffing or a restart)
      while (i < n && !(input[i] === 0xff && input[i + 1] !== 0x00 && !(input[i + 1] >= 0xd0 && input[i + 1] <= 0xd7))) {
        out.push(input[i++])
      }
    }
  }

  if (!ended || !sawScan || width === 0 || height === 0) throw new ImageError('The photo file is not a complete JPEG.')
  if (width > maxSide || height > maxSide) throw new ImageError(`The photo is too large. Use at most ${maxSide} x ${maxSide} pixels.`)
  out.push(0xff, 0xd9)
  return { bytes: Uint8Array.from(out), width, height }
}
