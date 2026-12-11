export type UnwindMode = 'fire' | 'lake'

export type Point = { x: number; y: number }

/** A full-screen animated background drawn on a 2D canvas (CSS pixel units). */
export interface Scene {
  resize(width: number, height: number, dpr: number): void
  frame(ctx: CanvasRenderingContext2D, time: number, dt: number): void
  /** Animate a note/stone from `from` into the scene; resolves when it is gone. */
  toss(from: Point): Promise<void>
}

export const rand = (min = 0, max = 1) => min + Math.random() * (max - min)

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function offscreen(width: number, height: number, dpr: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * dpr))
  canvas.height = Math.max(1, Math.round(height * dpr))
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)
  return { canvas, ctx }
}

/** Point on a hop from a to b, lifted by `lift` at the top of the arc. */
export function arc(a: Point, b: Point, lift: number, p: number): Point {
  return {
    x: a.x + (b.x - a.x) * p,
    y: a.y + (b.y - a.y) * p - lift * 4 * p * (1 - p),
  }
}
