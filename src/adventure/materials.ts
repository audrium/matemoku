import { CanvasTexture, Color, DataTexture, MeshToonMaterial, NearestFilter, RedFormat, SRGBColorSpace, type ColorRepresentation } from 'three'

/** Soft 4-step ramp: painterly cel shading rather than hard comic bands. */
export const toonRamp = (() => {
  const t = new DataTexture(new Uint8Array([110, 170, 220, 255]), 4, 1, RedFormat)
  t.minFilter = t.magFilter = NearestFilter
  t.needsUpdate = true
  return t
})()

export const toon = (color: ColorRepresentation, extra: Partial<ConstructorParameters<typeof MeshToonMaterial>[0]> = {}) =>
  new MeshToonMaterial({ color: new Color(color), gradientMap: toonRamp, ...extra })

/** Billboard text for answer stones and signs, drawn with the page font. */
export function labelTexture(text: string, opts: { color?: string; bg?: string; size?: number } = {}) {
  const size = opts.size ?? 96
  const font = `800 ${size}px "Baloo 2", system-ui, sans-serif`
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')!
  ctx.font = font
  const w = Math.ceil(ctx.measureText(text).width) + size * 0.9
  const h = Math.ceil(size * 1.45)
  c.width = w
  c.height = h
  ctx.font = font
  if (opts.bg) {
    ctx.fillStyle = opts.bg
    const r = h * 0.35
    ctx.beginPath()
    ctx.roundRect(4, 4, w - 8, h - 8, r)
    ctx.fill()
    ctx.lineWidth = 6
    ctx.strokeStyle = '#3a2216'
    ctx.stroke()
  }
  ctx.fillStyle = opts.color ?? '#3a2216'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, w / 2, h / 2 + size * 0.06)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return { tex, aspect: w / h }
}
