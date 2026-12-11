import { grainOver, makeStoneSprite, roughFill, type Pt } from './paint'
import { arc, clamp, offscreen, rand, type Point, type Scene } from './scene'

type Ctx = CanvasRenderingContext2D
type Star = { x: number; y: number; r: number; base: number; sp: number; ph: number }
type Glint = { d: number; u: number; len: number; ph: number; sp: number }
type Wave = { x: number; y: number; len: number; sp: number; a: number }
type Ripple = { x: number; y: number; r: number; max: number; speed: number; alpha: number; delay: number; width: number }
type Drop = { x: number; y: number; vx: number; vy: number; floor: number; size: number }
type Column = { x: number; y: number; t: number; size: number }
type Meteor = { x: number; y: number; vx: number; vy: number; life: number }
type Stone = {
  from: Point
  to: Point
  t: number
  rot: number
  sprite: { canvas: HTMLCanvasElement; R: number }
  done: () => void
}

const FLY_TIME = 0.9
const STONE_COLORS = [
  ['#b9ab9c', 'rgba(120,100,85,0.45)', 'rgba(250,240,225,0.6)', '#7d6c5d'],
  ['#b5b5c2', 'rgba(90,90,115,0.45)', 'rgba(245,245,255,0.6)', '#6f6f82'],
  ['#cbbfae', 'rgba(140,120,95,0.45)', 'rgba(255,248,235,0.6)', '#8c7b67'],
] as const
const CRATERS = [
  [-0.35, -0.3, 0.16],
  [0.2, -0.4, 0.1],
  [0.35, 0.05, 0.14],
  [-0.1, 0.1, 0.1],
  [-0.4, 0.3, 0.09],
  [0.1, 0.45, 0.12],
  [0.5, -0.15, 0.07],
]

export function createLakeScene(): Scene {
  let w = 0
  let h = 0
  let dpr = 1
  let horizon = 0
  let depth = 0
  let bg: HTMLCanvasElement | null = null
  const moon = { x: 0, y: 0, r: 0 }
  let stars: Star[] = []
  let waves: Wave[] = []
  let glints: Glint[] = []
  const ripples: Ripple[] = []
  const drops: Drop[] = []
  const columns: Column[] = []
  let meteor: Meteor | null = null
  let nextMeteor = rand(2, 5)
  let stone: Stone | null = null

  const persp = (y: number) => 0.3 + 0.7 * clamp((y - horizon) / depth, 0, 1)

  function ridge(base: number, amp: number, step: number, seed: number): Pt[] {
    const pts: Pt[] = []
    for (let x = -step; x <= w + step; x += step) {
      const n = Math.sin(x * 0.006 + seed) * 0.55 + Math.sin(x * 0.015 + seed * 2) * 0.3 + Math.sin(x * 0.04 + seed * 3) * 0.15
      pts.push([x, base - amp * (0.5 + 0.5 * n)])
    }
    return pts
  }

  function paint() {
    const b = offscreen(w, h, dpr)
    b.ctx.fillStyle = '#120f30'
    b.ctx.fillRect(0, 0, w, h)

    // everything painted on one pigment layer, then roughened with pencil grain
    const pg = offscreen(w, h, dpr)
    const p = pg.ctx
    const sky = p.createLinearGradient(0, 0, 0, horizon)
    sky.addColorStop(0, '#1d1a4c')
    sky.addColorStop(0.5, '#332e74')
    sky.addColorStop(1, '#5e4fa0')
    p.fillStyle = sky
    p.fillRect(0, 0, w, horizon)
    const glow = p.createRadialGradient(w * 0.6, horizon, 0, w * 0.6, horizon, w * 0.7)
    glow.addColorStop(0, 'rgba(200,125,220,0.45)')
    glow.addColorStop(1, 'rgba(200,125,220,0)')
    p.fillStyle = glow
    p.fillRect(0, 0, w, horizon)

    p.fillStyle = '#f5f3fb'
    p.beginPath()
    p.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2)
    p.fill()
    p.fillStyle = '#d2cfe6'
    for (const [dx, dy, rr] of CRATERS) {
      p.beginPath()
      p.arc(moon.x + dx * moon.r, moon.y + dy * moon.r, rr * moon.r, 0, Math.PI * 2)
      p.fill()
    }

    // layered mountains and a short treeline, mirrored into the lake
    const land = offscreen(w, h, dpr)
    const l = land.ctx
    const layer = (pts: Pt[], color: string, seed: number) =>
      roughFill(l, [[-10, horizon], ...pts, [w + 10, horizon]], 1.5, seed, color)
    const s = rand(0, 20)
    layer(ridge(horizon - h * 0.11, h * 0.12, 28, s + 3), '#6a62b2', 1)
    layer(ridge(horizon - h * 0.06, h * 0.1, 24, s + 7), '#514a9a', 2)
    layer(ridge(horizon - h * 0.015, h * 0.05, 20, s + 11), '#38327e', 3)
    l.fillStyle = '#221d58'
    l.fillRect(0, horizon - 4, w, 4)
    const unit = clamp(h / 700, 0.7, 1.4)
    let ts = 100
    const tree = (x: number, ht: number) =>
      roughFill(
        l,
        [
          [x - ht * 0.22, horizon],
          [x - ht * 0.1, horizon - ht * 0.5],
          [x, horizon - ht],
          [x + ht * 0.1, horizon - ht * 0.5],
          [x + ht * 0.22, horizon],
        ],
        0.8,
        ts++,
        '#221d58',
      )
    for (let x = w * 0.5; x < w + 10; x += rand(6, 11) * unit) tree(x, rand(14, 30) * unit * (0.6 + 0.4 * (x / w)))
    for (let x = -5; x < w * 0.14; x += rand(6, 11) * unit) tree(x, rand(12, 24) * unit)
    p.drawImage(land.canvas, 0, 0, w, h)

    const water = p.createLinearGradient(0, horizon, 0, h)
    water.addColorStop(0, '#6b5fb0')
    water.addColorStop(1, '#2a2468')
    p.fillStyle = water
    p.fillRect(0, horizon, w, depth)
    p.save()
    p.beginPath()
    p.rect(0, horizon, w, depth)
    p.clip()
    p.globalAlpha = 0.6
    p.translate(0, horizon * 2)
    p.scale(1, -1)
    p.drawImage(land.canvas, 0, 0, w, h)
    p.restore()
    const tint = p.createLinearGradient(0, horizon, 0, h)
    tint.addColorStop(0, 'rgba(160,150,230,0.25)')
    tint.addColorStop(1, 'rgba(25,20,70,0.55)')
    p.fillStyle = tint
    p.fillRect(0, horizon, w, depth)
    p.fillStyle = 'rgba(220,210,255,0.35)'
    p.fillRect(0, horizon, w, 1.5)
    grainOver(p, dpr, 0.38, 0.12, 0)
    b.ctx.drawImage(pg.canvas, 0, 0, w, h)

    const halo = b.ctx.createRadialGradient(moon.x, moon.y, moon.r, moon.x, moon.y, moon.r * 4)
    halo.addColorStop(0, 'rgba(230,225,255,0.22)')
    halo.addColorStop(1, 'rgba(230,225,255,0)')
    b.ctx.fillStyle = halo
    b.ctx.fillRect(0, 0, w, horizon)
    bg = b.canvas

    stars = Array.from({ length: Math.round((w * horizon) / 3500) }, () => ({
      x: rand(0, w),
      y: rand(0, horizon * 0.7),
      r: rand(0.5, 1.4),
      base: rand(0.4, 1),
      sp: rand(0.5, 2),
      ph: rand(0, Math.PI * 2),
    }))
    waves = Array.from({ length: 10 }, () => ({
      x: rand(0, w),
      y: horizon + Math.pow(Math.random(), 0.8) * depth,
      len: rand(40, 200),
      sp: rand(4, 12),
      a: rand(0.08, 0.18),
    }))
    glints = Array.from({ length: 120 }, () => ({
      d: Math.pow(Math.random(), 1.3),
      u: Math.random() + Math.random() - 1,
      len: rand(0.5, 1),
      ph: rand(0, Math.PI * 2),
      sp: rand(0.6, 1.6),
    }))
  }

  function ripple(x: number, y: number, max: number, alpha: number, delay = 0, width = 1.6) {
    ripples.push({ x, y, r: 2, max, speed: max * 0.55, alpha, delay, width })
  }

  function splash(at: Point) {
    const s = persp(at.y)
    for (let i = 0; i < 16; i++) {
      const a = rand(0.3, Math.PI - 0.3)
      const sp = rand(170, 290) * s
      drops.push({ x: at.x, y: at.y, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp, floor: at.y + rand(-2, 4) * s, size: rand(3, 5) * s })
    }
    columns.push({ x: at.x, y: at.y, t: 0, size: s })
    ripple(at.x, at.y, 150 * s, 0.85, 0, 2.4)
    ripple(at.x, at.y, 110 * s, 0.7, 0.18, 2)
    ripple(at.x, at.y, 75 * s, 0.6, 0.36, 1.6)
  }

  function drawSky(ctx: Ctx, t: number, dt: number) {
    ctx.fillStyle = '#ffffff'
    for (const s of stars) {
      ctx.globalAlpha = s.base * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph))
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
      ctx.fill()
    }

    nextMeteor -= dt
    if (!meteor && nextMeteor <= 0) {
      const a = rand(0.25, 0.45)
      const sp = rand(450, 650)
      meteor = { x: rand(w * 0.3, w * 0.9), y: rand(h * 0.05, horizon * 0.35), vx: -Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0 }
      nextMeteor = rand(6, 12)
    }
    if (meteor) {
      const m = meteor
      m.life += dt
      m.x += m.vx * dt
      m.y += m.vy * dt
      const k = m.life / 0.9
      const tail = 0.25
      const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * tail, m.y - m.vy * tail)
      g.addColorStop(0, `rgba(255,255,255,${0.95 * Math.max(0, 1 - k)})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.globalAlpha = 1
      ctx.strokeStyle = g
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(m.x, m.y)
      ctx.lineTo(m.x - m.vx * tail, m.y - m.vy * tail)
      ctx.stroke()
      if (k >= 1) meteor = null
    }
  }

  function drawWater(ctx: Ctx, t: number, dt: number) {
    ctx.fillStyle = '#efeaff'
    for (const g of glints) {
      const a = Math.sin(t * g.sp + g.ph)
      if (a <= 0.1) continue
      const y = horizon + 4 + g.d * (depth - 4)
      const half = moon.r * (0.5 + 1.6 * g.d)
      const len = g.len * (8 + g.d * 30)
      ctx.globalAlpha = (a - 0.1) * (0.7 - g.d * 0.4)
      ctx.beginPath()
      ctx.roundRect(moon.x + g.u * half - len / 2, y, len, 1.5 + g.d * 1.5, 2)
      ctx.fill()
    }
    ctx.strokeStyle = '#d9d2ff'
    ctx.lineWidth = 1.2
    for (const wv of waves) {
      wv.x += wv.sp * dt
      if (wv.x - wv.len > w) wv.x = -wv.len
      ctx.globalAlpha = wv.a
      ctx.beginPath()
      ctx.moveTo(wv.x, wv.y)
      ctx.lineTo(wv.x + wv.len, wv.y)
      ctx.stroke()
    }
  }

  // watercolor splash: translucent washes with a brighter pooled rim
  function drawSplash(ctx: Ctx, dt: number) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]
      if (r.delay > 0) {
        r.delay -= dt
        continue
      }
      r.r += r.speed * dt
      if (r.r >= r.max) {
        ripples.splice(i, 1)
        continue
      }
      const fade = r.alpha * (1 - r.r / r.max)
      const ry = r.r * (0.2 + 0.16 * ((r.y - horizon) / depth))
      ctx.strokeStyle = '#e6e0ff'
      ctx.globalAlpha = fade * 0.22
      ctx.lineWidth = r.width * 4
      ctx.beginPath()
      ctx.ellipse(r.x, r.y, r.r, ry, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = fade * 0.7
      ctx.lineWidth = r.width * 0.8
      ctx.beginPath()
      ctx.ellipse(r.x + r.width * 0.5, r.y, r.r * 0.985, ry * 0.97, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    for (let i = columns.length - 1; i >= 0; i--) {
      const c = columns[i]
      c.t += dt / 0.55
      if (c.t >= 1) {
        columns.splice(i, 1)
        continue
      }
      const rise = Math.sin(c.t * Math.PI)
      const ch = 78 * c.size * rise
      const cw = 13 * c.size * (1 - c.t * 0.4)
      const col = () => {
        ctx.beginPath()
        ctx.moveTo(c.x - cw, c.y)
        ctx.quadraticCurveTo(c.x - cw * 0.6, c.y - ch * 0.6, c.x, c.y - ch)
        ctx.quadraticCurveTo(c.x + cw * 0.6, c.y - ch * 0.6, c.x + cw, c.y)
        ctx.closePath()
      }
      ctx.globalAlpha = 0.45
      ctx.fillStyle = '#ece8ff'
      col()
      ctx.fill()
      ctx.globalAlpha = 0.6
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.6 * c.size + 0.6
      col()
      ctx.stroke()
      ctx.globalAlpha = 0.5
      ctx.beginPath()
      ctx.arc(c.x, c.y - ch - 8 * c.size, 5 * c.size * rise, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    ctx.fillStyle = '#f1eeff'
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i]
      p.vy += 620 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.vy > 0 && p.y >= p.floor) {
        drops.splice(i, 1)
        ripple(p.x, p.floor, rand(4, 8), 0.4)
        continue
      }
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.globalAlpha = 0.45
      ctx.fill()
      ctx.globalAlpha = 0.75
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = Math.max(0.8, p.size * 0.35)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  return {
    resize(width, height, ratio) {
      w = width
      h = height
      dpr = ratio
      horizon = h * 0.6
      depth = h - horizon
      moon.x = w * 0.22
      moon.y = h * 0.18
      moon.r = clamp(Math.min(w, h) * 0.07, 24, 64)
      paint()
    },

    frame(ctx, t, dt) {
      if (!bg) return
      ctx.drawImage(bg, 0, 0, w, h)
      drawSky(ctx, t, dt)
      drawWater(ctx, t, dt)
      drawSplash(ctx, dt)

      if (stone) {
        const st = stone
        st.t += dt / FLY_TIME
        st.rot += dt * 5
        const p = Math.min(1, st.t)
        const e = 1 - Math.pow(1 - p, 1.5)
        const pos = arc(st.from, st.to, Math.min(h * 0.32, 280), e)
        const size = 26 * persp(pos.y) * (1.3 - 0.3 * e)
        const { canvas, R } = st.sprite
        const k = size / R
        ctx.save()
        ctx.translate(pos.x, pos.y)
        ctx.rotate(st.rot)
        ctx.drawImage(canvas, (-canvas.width * k) / 2, (-canvas.height * k) / 2, canvas.width * k, canvas.height * k)
        ctx.restore()
        if (p >= 1) {
          splash(st.to)
          stone = null
          window.setTimeout(st.done, 600)
        }
      }
    },

    toss(from) {
      return new Promise<void>((resolve) => {
        stone?.done()
        const shape: Pt[] = Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          const r = rand(0.86, 1.08)
          return [Math.cos(a) * r, Math.sin(a) * r * 0.72]
        })
        stone = {
          from,
          to: { x: w * 0.55 + rand(-0.05, 0.05) * w, y: horizon + depth * rand(0.3, 0.4) },
          t: 0,
          rot: rand(0, Math.PI * 2),
          sprite: makeStoneSprite(shape, STONE_COLORS[Math.floor(Math.random() * STONE_COLORS.length)]),
          done: resolve,
        }
      })
    },
  }
}
