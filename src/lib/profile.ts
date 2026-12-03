/**
 * Customer profile (display name and optional photo), stored on the server and linked to
 * the signed-in wallet, so it shows on every device. The name and photo are provided by
 * the customer; they are not identity-verified.
 */
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export interface ProfileDto {
  displayName: string | null
  hasPhoto: boolean
  photoVersion: number | null
}

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_PHOTO_INPUT_BYTES = 8 * 1024 * 1024
const PHOTO_SIDE = 256
const MAX_PHOTO_OUTPUT_BYTES = 140 * 1024

export const photoSrc = (version: number | null) => `/api/profile/photo?v=${version ?? 0}`
export const customerPhotoSrc = (wallet: string, version: number | null) => `/api/merchant/customers/${wallet}/photo?v=${version ?? 0}`

export function useProfile(enabled: boolean) {
  return useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await api<{ profile: ProfileDto }>('/api/profile')).profile,
    enabled,
    staleTime: 60_000,
  })
}

/** Up to two initials; works for any script. */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const first = Array.from(words[0])[0] ?? ''
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : ''
  return (first + last).toUpperCase()
}

export class PhotoError extends Error {}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      // imageOrientation applies the camera's rotation before the metadata is thrown away
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch {
      // fall back to an <img> element below
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => undefined }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Check the chosen file, crop it to a centred square, shrink it to 256 x 256 and
 * re-encode it as a JPEG. Re-drawing on a canvas drops all metadata (EXIF, GPS, camera).
 * The server cleans the file again before saving.
 */
export async function processPhoto(file: File): Promise<Blob> {
  if (!PHOTO_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_INPUT_BYTES) throw new PhotoError('badImage')
  let img
  try {
    img = await decode(file)
  } catch {
    throw new PhotoError('badImage')
  }
  try {
    const side = Math.min(img.width, img.height)
    if (side < 1) throw new PhotoError('badImage')
    const canvas = document.createElement('canvas')
    canvas.width = PHOTO_SIDE
    canvas.height = PHOTO_SIDE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new PhotoError('badImage')
    ctx.fillStyle = '#0B2A20' // behind transparent PNG / WebP areas
    ctx.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img.source, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE)
    for (const quality of [0.86, 0.72, 0.58, 0.45]) {
      const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', quality))
      if (blob && blob.size <= MAX_PHOTO_OUTPUT_BYTES) return blob
    }
    throw new PhotoError('badImage')
  } finally {
    img.close()
  }
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the photo.'))
    reader.onload = () => {
      const r = reader.result
      resolve(typeof r === 'string' ? (r.split(',')[1] ?? '') : '')
    }
    reader.readAsDataURL(blob)
  })
}

/** photo: a processed Blob to set it, null to remove it, undefined to keep it. */
export async function saveProfile(input: { displayName: string; photo?: Blob | null }): Promise<ProfileDto> {
  const body: Record<string, unknown> = { displayName: input.displayName }
  if (input.photo === null) body.photo = null
  else if (input.photo) body.photo = await toBase64(input.photo)
  return (await api<{ profile: ProfileDto }>('/api/profile', { method: 'PUT', body })).profile
}
