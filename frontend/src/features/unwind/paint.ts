// Hand-drawn look shared by the Unwind scenes: colored-pencil grain, wobbly edges,
// and soft watercolor sprites.
import { rand } from './scene'

export type Pt = [number, number]
type Ctx = CanvasRenderingContext2D

/** Deterministic noise in [-1, 1]. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

function canvas2d(width: number, height = width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, ctx: canvas.getContext('2d')! }
}

// A tile of short strokes in two directions; erasing pigment with it leaves paper-tooth streaks.
function makeGrain(rgb: string, density: number, size = 320) {
  const { canvas, ctx } = canvas2d(size)
  ctx.lineCap = 'round'
  const n = Math.round(((size * size) / 14) * density)
  for (let i = 0; i < n; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const len = rand(1, 4.5)
    const a = (i % 3 === 0 ? 0.7 : -1.0) + rand(-0.6, 0.6)
    const dx = Math.cos(a) * len
    const dy = Math.sin(a) * len
    ctx.strokeStyle = `rgba(${rgb},${rand(0.1, 0.6).toFixed(2)})`
    ctx.lineWidth = rand(0.5, 1.2)
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox < -10 || x + ox > size + 10 || y + oy < -10 || y + oy > size + 10) continue
        ctx.beginPath()
        ctx.moveTo(x + ox, y + oy)
        ctx.lineTo(x + ox + dx, y + oy + dy)
        ctx.stroke()
      }
    }
  }
  return canvas
}

let grainTiles: { grain: HTMLCanvasElement; sheen: HTMLCanvasElement } | null = null
function tiles() {
  grainTiles ??= { grain: makeGrain('0,0,0', 1), sheen: makeGrain('255,255,255', 0.6) }
  return grainTiles
}

/**
 * Roughen what is already drawn on `ctx` with pencil grain.
 * `rect` is in CSS pixels; `off` shifts the pattern (change it to make the texture "boil").
 */
export function grainOver(ctx: Ctx, dpr: number, strength: number, sheen: number, off = 0, rect?: [number, number, number, number]) {
  const { grain, sheen: sheenTile } = tiles()
  const [rx, ry, rw, rh] = rect ? rect.map((v) => v * dpr) : [0, 0, ctx.canvas.width, ctx.canvas.height]
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  const p = ctx.createPattern(grain, 'repeat')!
  p.setTransform(new DOMMatrix([dpr, 0, 0, dpr, off, off * 0.6]))
  ctx.globalCompositeOperation = 'destination-out'
  ctx.globalAlpha = strength
  ctx.fillStyle = p
  ctx.fillRect(rx, ry, rw, rh)
  if (sheen > 0) {
    const q = ctx.createPattern(sheenTile, 'repeat')!
    q.setTransform(new DOMMatrix([dpr, 0, 0, dpr, -off * 0.7, off]))
    ctx.globalCompositeOperation = 'source-atop'
    ctx.globalAlpha = sheen
    ctx.fillStyle = q
    ctx.fillRect(rx, ry, rw, rh)
  }
  ctx.restore()
}

/** Fill a polygon with slightly wobbly, hand-drawn edges. */
export function roughFill(ctx: Ctx, pts: Pt[], amp: number, seed: number, fill: string | CanvasGradient) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => {
    const jx = x + hash(i * 7.13 + seed) * amp
    const jy = y + hash(i * 3.71 + seed * 1.3) * amp
    if (i) ctx.lineTo(jx, jy)
    else ctx.moveTo(jx, jy)
  })
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

export function rectPts(x: number, y: number, w: number, h: number, n = 4): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i < n; i++) pts.push([x + (w * i) / n, y])
  for (let i = 0; i < n; i++) pts.push([x + w, y + (h * i) / n])
  for (let i = 0; i < n; i++) pts.push([x + w - (w * i) / n, y + h])
  for (let i = 0; i < n; i++) pts.push([x, y + h - (h * i) / n])
  return pts
}

// ---------- watercolor ----------

/** Soft wash fill plus a darker pooled edge. */
export function washLayer(ctx: Ctx, path: () => void, fill: string, rim: string, rimWidth: number) {
  ctx.save()
  ctx.filter = 'blur(0.9px)'
  ctx.globalAlpha = 0.88
  ctx.fillStyle = fill
  path()
  ctx.fill()
  ctx.filter = 'blur(0.7px)'
  ctx.globalAlpha = 0.5
  ctx.strokeStyle = rim
  ctx.lineWidth = rimWidth
  ctx.lineJoin = 'round'
  path()
  ctx.stroke()
  ctx.restore()
}

/** Blurry pigment blooms painted only on top of what is already there. */
export function blooms(ctx: Ctx, size: number, list: [number, number, number, string][]) {
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.filter = `blur(${Math.max(2, size * 0.05)}px)`
  for (const [x, y, r, color] of list) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** Closed smooth curve through `pts` (unit coordinates scaled by sx, sy). */
export function smoothPath(ctx: Ctx, pts: Pt[], sx: number, sy = sx) {
  const n = pts.length
  const P = (i: number) => pts[i % n]
  ctx.beginPath()
  ctx.moveTo(((P(0)[0] + P(1)[0]) / 2) * sx, ((P(0)[1] + P(1)[1]) / 2) * sy)
  for (let i = 1; i <= n; i++) {
    ctx.quadraticCurveTo(P(i)[0] * sx, P(i)[1] * sy, ((P(i)[0] + P(i + 1)[0]) / 2) * sx, ((P(i)[1] + P(i + 1)[1]) / 2) * sy)
  }
  ctx.closePath()
}

/** Folded paper note (쪽지) painted in watercolor; `S` is its size in px. */
export function makeNoteSprite(S: number) {
  const size = Math.ceil(S * 1.3)
  const { canvas, ctx } = canvas2d(size)
  ctx.translate(size / 2, size / 2)
  const P = (x: number, y: number): Pt => [(x - 0.5) * S, (y - 0.5) * S]
  const poly = (pts: Pt[]) => () => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => {
      const [px, py] = P(x, y)
      if (i) ctx.lineTo(px, py)
      else ctx.moveTo(px, py)
    })
    ctx.closePath()
  }
  const rim = '#d2bd62'
  const rw = S * 0.035
  washLayer(ctx, poly([[0.04, 0.39], [0.28, 0.38], [0.28, 0.74], [0.05, 0.75]]), '#f3e9a0', rim, rw)
  washLayer(ctx, poly([[0.95, 0.35], [0.62, 0.69], [0.62, 0.35]]), '#f6eeac', rim, rw)
  washLayer(ctx, poly([[0.28, 0.36], [0.62, 0.35], [0.63, 0.95], [0.3, 0.95]]), '#faf3bc', rim, rw)
  washLayer(ctx, poly([[0.28, 0.36], [0.6, 0.03], [0.95, 0.35]]), '#fbf6c4', rim, rw)
  ctx.save()
  ctx.filter = 'blur(0.6px)'
  ctx.globalAlpha = 0.45
  ctx.strokeStyle = rim
  ctx.lineWidth = rw * 0.8
  const a = P(0.6, 0.03)
  const b = P(0.61, 0.36)
  ctx.beginPath()
  ctx.moveTo(a[0], a[1])
  ctx.lineTo(b[0], b[1])
  ctx.stroke()
  ctx.restore()
  blooms(
    ctx,
    S,
    Array.from({ length: 7 }, () => [
      rand(-0.45, 0.45) * S,
      rand(-0.45, 0.45) * S,
      rand(0.08, 0.18) * S,
      Math.random() < 0.5 ? 'rgba(225,195,100,0.22)' : 'rgba(255,255,235,0.35)',
    ]),
  )
  grainOver(ctx, 1, 0.15, 0, 5)
  return canvas
}

export function blobPts(n: number, rough: number): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    const r = rand(1 - rough, 1)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
}

/** Small round watercolor drop (ash, embers). */
export function makeBlobSprite(fill: string, rim: string, size = 40) {
  const d = Math.ceil(size * 1.4)
  const { canvas, ctx } = canvas2d(d)
  ctx.translate(d / 2, d / 2)
  const pts = blobPts(7, 0.35)
  const r = size / 2
  washLayer(ctx, () => smoothPath(ctx, pts, r), fill, rim, size * 0.07)
  blooms(ctx, size, [[rand(-0.3, 0.3) * r, rand(-0.3, 0.3) * r, r * 0.45, 'rgba(255,255,255,0.18)']])
  return canvas
}

/** Watercolor pebble; returns the sprite and the radius it was painted at. */
export function makeStoneSprite(shape: Pt[], colors: readonly [string, string, string, string]) {
  const R = 40
  const d = Math.ceil(R * 2.8)
  const { canvas, ctx } = canvas2d(d)
  ctx.translate(d / 2, d / 2)
  const [base, shade, light, rim] = colors
  washLayer(ctx, () => smoothPath(ctx, shape, R), base, rim, R * 0.09)
  blooms(ctx, R * 2, [
    [R * 0.15, R * 0.5, R * 0.75, shade],
    [-R * 0.35, -R * 0.3, R * 0.38, light],
    [rand(-0.3, 0.3) * R, rand(-0.2, 0.3) * R, R * 0.3, 'rgba(255,255,255,0.15)'],
  ])
  grainOver(ctx, 1, 0.15, 0, 9)
  return { canvas, R }
}
