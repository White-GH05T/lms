const LONGEST_SIDE = 1400
const TARGET_BYTES = 250_000

/** Shrinks a photo for slow connections. Redrawing it also removes hidden details such as the location. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  let best: Blob | null = null
  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    best = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
    if (best && best.size <= TARGET_BYTES) break
  }
  if (!best) throw new Error('Could not read the photo')
  return best
}
