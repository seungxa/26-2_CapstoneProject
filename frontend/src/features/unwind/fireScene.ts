import { grainOver, makeBlobSprite, makeNoteSprite, rectPts, roughFill, type Pt } from './paint'
import { arc, clamp, offscreen, rand, type Point, type Scene } from './scene'

type Ctx = CanvasRenderingContext2D
type Flake = {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  spin: number
  size: number
  life: number
  max: number
  sprite: HTMLCanvasElement
}
type Note = { from: Point; to: Point; t: number; burn: number; landed: boolean; done: () => void }

const FLY_TIME = 0.8
const BURN_TIME = 0.7
const NOTE_S = 110

// outer to inner flame colours
const FLAME_LAYERS = [
  { color: '#d9432b', sw: 1, sh: 1 },
  { color: '#f07f2e', sw: 0.84, sh: 0.86 },
  { color: '#f9b640', sw: 0.64, sh: 0.66 },
  { color: '#fde58a', sw: 0.42, sh: 0.42 },
]

/** One teardrop flame: rounded base, widest a little above it, wavy licking sides, swaying tip. */
function flamePoints(cx: number, base: number, W: number, H: number, t: number, seed: number, tilt = 0): Pt[] {
  const N = 40
  const right: Pt[] = []
  const left: Pt[] = []
  const lean = (y: number) => W * (0.14 * Math.sin(t * 1.6 + seed) + tilt) * y * y
  for (let i = 0; i <= N; i++) {
    const y = i / N
    const env = Math.pow(1 - y, 1.15) * (0.7 + 1.6 * y)
    for (const side of [1, -1]) {
      const lick = 1 + 0.2 * y * Math.sin(y * 10 - t * 5 + seed * 2 + (side > 0 ? 0 : 2.1))
      const x = cx + lean(y) + side * (W / 2) * env * lick
      ;(side > 0 ? right : left).push([x, base - y * H])
    }
  }
  const pts = [...right, ...left.reverse()]
  for (let i = 1; i < 16; i++) {
    const a = Math.PI + (Math.PI * i) / 16
    pts.push([cx + Math.cos(a) * W * 0.35, base - Math.sin(a) * W * 0.26])
  }
  return pts
}

/** Hand-drawn log pointing toward the viewer: foreshortened body, round cut face in front. */
function drawLogFacing(ctx: Ctx, bx: number, by: number, fx: number, fy: number, r: number, seed: number) {
  const dx = fx - bx
  const dy = fy - by
  const d = Math.hypot(dx, dy)
  const ux = dx / d
  const uy = dy / d
  const nx = -uy
  const ny = ux
  const rb = r * 0.82
  const body = () => {
    ctx.beginPath()
    ctx.moveTo(bx + nx * rb, by + ny * rb)
    ctx.lineTo(fx + nx * r, fy + ny * r)
    ctx.lineTo(fx - nx * r, fy - ny * r)
    ctx.lineTo(bx - nx * rb, by - ny * rb)
    ctx.arc(bx, by, rb, Math.atan2(-ny, -nx), Math.atan2(ny, nx), nx * -uy + ny * ux > 0)
    ctx.closePath()
  }
  body()
  ctx.fillStyle = '#8a4a26'
  ctx.fill()

  // pencil hatching along the grain
  ctx.save()
  body()
  ctx.clip()
  ctx.lineCap = 'round'
  const strokes = Math.round(d * 1.2 + 40)
  for (let k = 0; k < strokes; k++) {
    const s0 = rand(-0.1, 1)
    const off = rand(-1, 1)
    const l = rand(0.15, 0.4)
    const rr = rb + (r - rb) * s0
    const x = bx + dx * s0 + nx * off * rr
    const y = by + dy * s0 + ny * off * rr
    const lit = y < fy - r * 0.2 && off * nx < 0.3
    ctx.strokeStyle = lit
      ? `rgba(230,160,95,${rand(0.2, 0.5).toFixed(2)})`
      : `rgba(${Math.random() < 0.5 ? '50,18,6' : '130,64,30'},${rand(0.25, 0.55).toFixed(2)})`
    ctx.lineWidth = rand(0.06, 0.13) * r
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + dx * l, y + dy * l)
    ctx.stroke()
  }
  ctx.restore()
  body()
  ctx.strokeStyle = 'rgba(40,15,5,0.7)'
  ctx.lineWidth = Math.max(1.2, r * 0.07)
  ctx.lineJoin = 'round'
  ctx.stroke()

  // round cut face: bark ring, pale wood, growth rings, a little char
  const face = (rad: number, fill: string) => {
    const pts: Pt[] = []
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      pts.push([fx + Math.cos(a) * rad, fy + Math.sin(a) * rad * 0.94])
    }
    roughFill(ctx, pts, r * 0.03, seed + rad, fill)
  }
  face(r, '#4a1e0a')
  face(r * 0.84, '#dca66c')
  ctx.strokeStyle = 'rgba(150,84,40,0.65)'
  ctx.lineWidth = Math.max(1, r * 0.045)
  for (const k of [0.66, 0.46, 0.27]) {
    ctx.beginPath()
    ctx.ellipse(fx + r * 0.04, fy + r * 0.03, r * 0.84 * k, r * 0.79 * k, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(120,64,30,0.8)'
  ctx.beginPath()
  ctx.arc(fx + r * 0.04, fy + r * 0.03, r * 0.06, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(40,14,4,0.35)'
  ctx.beginPath()
  ctx.ellipse(fx - r * 0.35, fy - r * 0.4, r * 0.3, r * 0.18, -0.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(fx, fy, r, r * 0.94, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(40,15,5,0.7)'
  ctx.lineWidth = Math.max(1.2, r * 0.07)
  ctx.stroke()
}

export function createFireScene(): Scene {
  let w = 0
  let h = 0
  let dpr = 1
  let cx = 0
  let floorY = 0
  let baseY = 0
  let scale = 1
  let logR = 16
  let bg: HTMLCanvasElement | null = null
  let logs: HTMLCanvasElement | null = null
  let flameLayer: { canvas: HTMLCanvasElement; ctx: Ctx } | null = null
  const op = { x: 0, y: 0, w: 0, h: 0, arch: 0 }
  const flakes: Flake[] = []
  let flare = 0
  let note: Note | null = null

  const noteCanvas = document.createElement('canvas')
  const nctx = noteCanvas.getContext('2d')!
  const noteSprite = makeNoteSprite(NOTE_S)
  const ash = [
    makeBlobSprite('#8f8781', '#5e5752'),
    makeBlobSprite('#b2aaa3', '#7d756f'),
    makeBlobSprite('#d3ccc5', '#9c948d'),
    makeBlobSprite('#ffb25a', '#f07a2a'),
  ]

  const opening = (ctx: Ctx) => {
    ctx.beginPath()
    ctx.moveTo(op.x, floorY)
    ctx.lineTo(op.x, op.y + op.arch)
    ctx.ellipse(cx, op.y + op.arch, op.w / 2, op.arch, 0, Math.PI, Math.PI * 2)
    ctx.lineTo(op.x + op.w, floorY)
    ctx.closePath()
  }

  function paint() {
    // brick wall, fireplace opening and hearth on dark paper, roughened with pencil grain
    const b = offscreen(w, h, dpr)
    b.ctx.fillStyle = '#1c0e08'
    b.ctx.fillRect(0, 0, w, h)
    const pg = offscreen(w, h, dpr)
    const p = pg.ctx
    const bh = Math.max(18, h / 24)
    const bw = bh * 2.3
    const shades = ['#8a4430', '#93503a', '#7d3c28', '#9a5640']
    let seed = 1
    for (let row = 0, y = 0; y < floorY; row++, y += bh) {
      for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) {
        roughFill(p, rectPts(x + 2, y + 2, bw - 4, bh - 4, 3), 1.2, seed++, shades[Math.floor(Math.random() * shades.length)])
      }
    }
    p.fillStyle = '#170a05'
    opening(p)
    p.fill()
    p.strokeStyle = '#3e2014'
    p.lineWidth = Math.max(8, op.w * 0.03)
    p.stroke()
    const slab = p.createLinearGradient(0, floorY, 0, h)
    slab.addColorStop(0, '#6a4a3a')
    slab.addColorStop(0.2, '#3e2c22')
    slab.addColorStop(1, '#1a100a')
    p.fillStyle = slab
    p.fillRect(0, floorY, w, h - floorY)
    grainOver(p, dpr, 0.38, 0.1, 0)
    b.ctx.drawImage(pg.canvas, 0, 0, w, h)
    const v = b.ctx.createRadialGradient(cx, floorY * 0.62, Math.min(w, h) * 0.2, cx, floorY * 0.62, Math.max(w, h) * 0.8)
    v.addColorStop(0, 'rgba(0,0,0,0)')
    v.addColorStop(1, 'rgba(0,0,0,0.5)')
    b.ctx.fillStyle = v
    b.ctx.fillRect(0, 0, w, h)
    bg = b.canvas

    // three logs pointing toward the viewer; drawn under the flame
    const f = offscreen(w, h, dpr)
    const r = logR
    drawLogFacing(f.ctx, cx - op.w * 0.03, floorY - r * 2.9, cx - op.w * 0.19, floorY - r * 1.15, r * 0.92, 23)
    drawLogFacing(f.ctx, cx + op.w * 0.03, floorY - r * 2.9, cx + op.w * 0.2, floorY - r * 1.2, r * 0.9, 37)
    drawLogFacing(f.ctx, cx, floorY - r * 3.1, cx + op.w * 0.005, floorY - r * 1.02, r * 1.02, 51)
    grainOver(f.ctx, dpr, 0.42, 0.12, 40)
    logs = f.canvas

    flameLayer = offscreen(w, h, dpr)
  }

  function drawNote(ctx: Ctx, x: number, y: number, s: number, rot: number, burn: number, alpha: number) {
    const size = Math.ceil(s * 1.35)
    if (noteCanvas.width !== size) {
      noteCanvas.width = size
      noteCanvas.height = size
    } else nctx.clearRect(0, 0, size, size)
    const k = s / NOTE_S
    const sw = noteSprite.width * k
    nctx.drawImage(noteSprite, size / 2 - sw / 2, size / 2 - sw / 2, sw, sw)
    if (burn > 0) {
      // the char bleeds up like wet pigment: an orange band, then a grey-brown wash
      const edge = size * (1 - burn * 1.15)
      const gr = nctx.createLinearGradient(0, edge - size * 0.14, 0, edge + size * 0.2)
      gr.addColorStop(0, 'rgba(255,150,60,0)')
      gr.addColorStop(0.3, 'rgba(255,135,50,0.7)')
      gr.addColorStop(0.55, 'rgba(140,100,75,0.72)')
      gr.addColorStop(1, 'rgba(95,80,70,0.85)')
      nctx.globalCompositeOperation = 'source-atop'
      nctx.fillStyle = gr
      nctx.fillRect(0, edge - size * 0.14, size, size * 1.2)
      nctx.globalCompositeOperation = 'source-over'
    }
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.drawImage(noteCanvas, -size / 2, -size / 2)
    ctx.restore()
  }

  function crumble(at: Point) {
    const s = 50 * scale
    for (let i = 0; i < 22; i++) {
      const ember = i < 5
      flakes.push({
        x: at.x + rand(-0.4, 0.4) * s,
        y: at.y + rand(-0.4, 0.3) * s,
        vx: rand(-45, 45),
        vy: -rand(40, 95),
        rot: rand(0, Math.PI * 2),
        spin: rand(-2.5, 2.5),
        size: (ember ? rand(1.8, 3) : rand(4, 8)) * Math.max(0.8, scale),
        life: 0,
        max: ember ? rand(0.6, 1) : rand(1.1, 1.6),
        sprite: ember ? ash[3] : ash[i % 3],
      })
    }
  }

  return {
    resize(width, height, ratio) {
      w = width
      h = height
      dpr = ratio
      cx = w / 2
      floorY = h * 0.84
      op.h = floorY * 0.72
      op.w = Math.min(w * 0.78, op.h * 1.45)
      op.x = cx - op.w / 2
      op.y = floorY - op.h
      op.arch = op.h * 0.2
      scale = clamp(op.w / 460, 0.6, 2)
      logR = 29 * scale
      baseY = floorY - logR * 2.8
      paint()
    },

    frame(ctx, t, dt) {
      if (!bg || !logs || !flameLayer) return
      ctx.drawImage(bg, 0, 0, w, h)
      const FW = op.w * 0.36
      const FH = op.h * 0.7 * (1 + flare * 0.2)
      const gy = baseY - FH * 0.35

      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const halo = ctx.createRadialGradient(cx, gy, 0, cx, gy, op.w * 0.55)
      halo.addColorStop(0, `rgba(255,140,60,${0.22 + 0.05 * Math.sin(t * 3) + flare * 0.1})`)
      halo.addColorStop(1, 'rgba(255,100,30,0)')
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, w, h)
      ctx.restore()

      ctx.drawImage(logs, 0, 0, w, h)

      // flame: flat pigment layers roughened with pencil grain, redrawn ~8x/sec so it "boils" like hand animation
      const boil = Math.floor(t / 0.12)
      const L = flameLayer.ctx
      const box: [number, number, number, number] = [cx - FW * 0.9, baseY - FH * 1.15, FW * 1.8, FH * 1.15 + FW * 0.3]
      L.clearRect(box[0] - 2, box[1] - 2, box[2] + 4, box[3] + 4)
      const wobble = Math.max(1, FW * 0.008)
      FLAME_LAYERS.forEach((ly, i) => {
        const lift = i * FW * 0.015
        const fw = FW * ly.sw
        const fh = FH * ly.sh
        const tt = t * (1 + i * 0.1)
        if (i < 3) {
          // two shorter side flames leaning outward
          for (const side of [-1, 1]) {
            const sh = fh * (side < 0 ? 0.6 : 0.66) * (0.92 + 0.08 * Math.sin(t * 3 + side + i))
            const sp = flamePoints(cx + side * fw * 0.34, baseY - lift, fw * 0.62, sh, tt * 1.15, i * 1.7 + side * 3, side * 0.35)
            roughFill(L, sp, wobble, boil * 13 + i * 5 + side, ly.color)
          }
        }
        roughFill(L, flamePoints(cx, baseY - lift, fw, fh, tt, i * 1.7), wobble, boil * 13 + i * 5, ly.color)
      })
      grainOver(L, dpr, 0.32, 0.16, (boil % 5) * 61, box)
      ctx.drawImage(flameLayer.canvas, 0, 0, w, h)

      if (note) {
        const n = note
        const s = 54 * scale
        if (!n.landed) {
          n.t += dt / FLY_TIME
          const p = Math.min(1, n.t)
          const e = 1 - Math.pow(1 - p, 1.8)
          const pos = arc(n.from, n.to, Math.min(h * 0.3, 260), e)
          drawNote(ctx, pos.x, pos.y, s * (1.3 - 0.4 * e), e * Math.PI * 2, 0, 1)
          if (p >= 1) {
            n.landed = true
            flare = 1
          }
        } else {
          n.burn = Math.min(1, n.burn + dt / BURN_TIME)
          drawNote(ctx, n.to.x, n.to.y, s * 0.9 * (1 - n.burn * 0.25), Math.sin(t * 8) * 0.05, n.burn, 1 - n.burn * 0.45)
          if (n.burn >= 1) {
            crumble(n.to)
            note = null
            window.setTimeout(n.done, 300)
          }
        }
      }

      for (let i = flakes.length - 1; i >= 0; i--) {
        const a = flakes[i]
        a.life += dt
        if (a.life >= a.max) {
          flakes.splice(i, 1)
          continue
        }
        const k = a.life / a.max
        a.x += (a.vx + Math.sin(t * 2.5 + a.rot) * 18) * dt
        a.y += a.vy * dt
        a.rot += a.spin * dt
        const sz = a.size * 2.4 * (1 - k * 0.3)
        ctx.save()
        ctx.globalAlpha = 1 - k
        ctx.translate(a.x, a.y)
        ctx.rotate(a.rot)
        ctx.drawImage(a.sprite, -sz / 2, -sz / 2, sz, sz)
        ctx.restore()
      }

      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const room = ctx.createRadialGradient(cx, gy, 0, cx, gy, Math.max(w, h) * 0.7)
      room.addColorStop(0, `rgba(255,130,50,${0.08 + 0.03 * Math.sin(t * 4.3) + flare * 0.08})`)
      room.addColorStop(1, 'rgba(255,90,20,0)')
      ctx.fillStyle = room
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
      flare *= Math.exp(-dt * 2)
    },

    toss(from) {
      return new Promise<void>((resolve) => {
        note?.done()
        note = { from, to: { x: cx, y: baseY - op.h * 0.14 }, t: 0, burn: 0, landed: false, done: resolve }
      })
    },
  }
}
