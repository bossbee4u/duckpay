const MAX_DIMENSION = 256
const MAX_BYTES = 100 * 1024

function dataUrlByteSize(dataUrl: string): number {
  const comma = dataUrl.indexOf(',')
  if (comma === -1) return 0
  const base64 = dataUrl.slice(comma + 1)
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.floor((base64.length * 3) / 4) - padding
}

/**
 * Resizes an uploaded logo image proportionally into a 256×256 box and
 * compresses it as WebP (or PNG fallback) under 100 KB so it can be saved
 * cleanly inside MongoDB without external object storage.
 */
export async function compressLogoFile(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image.')
  }

  const bitmapUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not read the selected image.'))
      el.src = bitmapUrl
    })

    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.width || 1, img.height || 1),
    )
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Image processing is not supported in this browser.')
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)

    const qualities = [0.85, 0.72, 0.6]
    for (const q of qualities) {
      const webp = canvas.toDataURL('image/webp', q)
      if (webp.startsWith('data:image/webp') && dataUrlByteSize(webp) <= MAX_BYTES) {
        return webp
      }
    }

    const jpeg = canvas.toDataURL('image/jpeg', 0.8)
    if (dataUrlByteSize(jpeg) <= MAX_BYTES) {
      return jpeg
    }

    const png = canvas.toDataURL('image/png')
    if (dataUrlByteSize(png) <= MAX_BYTES) {
      return png
    }

    throw new Error('Compressed logo is still larger than 100 KB. Please choose a simpler image.')
  } finally {
    URL.revokeObjectURL(bitmapUrl)
  }
}
