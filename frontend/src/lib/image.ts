/** Reads an image file, fixes orientation, scales it down and returns a JPEG data URL. */
export async function compressImage(file: File, maxSide = 1280, quality = 0.82): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Faqat rasm fayllarini yuklash mumkin')
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    bmp = await createImageBitmap(file)
  }
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, w, h)
  let out = c.toDataURL('image/jpeg', quality)
  if (out.length > 700_000) out = c.toDataURL('image/jpeg', 0.7)
  return out
}
