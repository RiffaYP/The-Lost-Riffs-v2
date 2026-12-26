import * as THREE from 'three'

// ---------------------------------------------------------------------------
// Procedural Canvas textures for The Basement underground club
// Warm, gritty, tactile — zero neon/cyberpunk palettes.
// ---------------------------------------------------------------------------

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  return { canvas, ctx }
}

function makeSeededRandom(seed = 1337) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0xffffffff
  }
}

function toTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Dark weathered red-brown brick + matching bump map. */
export function createBrickTexture(repeatX = 4, repeatY = 2) {
  const W = 512
  const H = 512
  const { canvas: cCol, ctx } = makeCanvas(W, H)
  const { canvas: cBump, ctx: bCtx } = makeCanvas(W, H)
  const rand = makeSeededRandom(42)

  // Mortar base
  ctx.fillStyle = '#1f1814'
  ctx.fillRect(0, 0, W, H)
  bCtx.fillStyle = '#383838'
  bCtx.fillRect(0, 0, W, H)

  const rows = 12
  const cols = 6
  const brickH = H / rows
  const brickW = W / cols
  const pad = 4

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : brickW * 0.5
    for (let c = -1; c <= cols; c++) {
      const x = c * brickW + offset + pad * 0.5
      const y = r * brickH + pad * 0.5
      const w = brickW - pad
      const h = brickH - pad

      const shade = rand()
      const red = Math.round(78 + shade * 42)
      const green = Math.round(38 + shade * 20)
      const blue = Math.round(30 + shade * 16)
      ctx.fillStyle = `rgb(${red},${green},${blue})`
      ctx.fillRect(x, y, w, h)

      // Subtle brick pitting & soot
      for (let k = 0; k < 14; k++) {
        const px = x + rand() * w
        const py = y + rand() * h
        const pw = 2 + rand() * 8
        const ph = 1 + rand() * 4
        ctx.fillStyle = rand() > 0.45 ? 'rgba(20,12,9,0.28)' : 'rgba(145,86,62,0.16)'
        ctx.fillRect(px, py, pw, ph)
      }

      const bVal = Math.round(165 + rand() * 55)
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`
      bCtx.fillRect(x, y, w, h)
    }
  }

  // Bottom grime band for grounded look
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, 'rgba(10,7,5,0.26)')
  grad.addColorStop(0.5, 'rgba(10,7,5,0.02)')
  grad.addColorStop(1, 'rgba(10,7,5,0.34)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  return {
    map: toTexture(cCol, { repeatX, repeatY, srgb: true }),
    bumpMap: toTexture(cBump, { repeatX, repeatY, srgb: false }),
  }
}

/** Scuffed dark timber plank floor + matching bump map. */
export function createFloorWoodTexture(repeatX = 6, repeatY = 6) {
  const W = 512
  const H = 512
  const { canvas: cCol, ctx } = makeCanvas(W, H)
  const { canvas: cBump, ctx: bCtx } = makeCanvas(W, H)
  const rand = makeSeededRandom(99)

  ctx.fillStyle = '#18110c'
  ctx.fillRect(0, 0, W, H)
  bCtx.fillStyle = '#303030'
  bCtx.fillRect(0, 0, W, H)

  const planks = 8
  const ph = H / planks

  for (let i = 0; i < planks; i++) {
    const y = i * ph
    const v = rand()
    const r = Math.round(52 + v * 28)
    const g = Math.round(35 + v * 19)
    const b = Math.round(24 + v * 13)
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(0, y + 1.5, W, ph - 3)

    const bv = Math.round(150 + v * 50)
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`
    bCtx.fillRect(0, y + 2, W, ph - 4)

    // Wood grain streaks
    for (let s = 0; s < 26; s++) {
      const sy = y + 3 + rand() * (ph - 6)
      ctx.fillStyle = rand() > 0.5 ? 'rgba(24,15,10,0.22)' : 'rgba(110,76,48,0.14)'
      ctx.fillRect(0, sy, W, 1 + rand() * 2)
    }

    // Cross-plank seam
    const seamX = Math.round((0.15 + rand() * 0.7) * W)
    ctx.fillStyle = 'rgba(12,8,5,0.8)'
    ctx.fillRect(seamX, y, 2, ph)
    bCtx.fillStyle = '#1a1a1a'
    bCtx.fillRect(seamX, y, 2, ph)

    // Boot scuffs
    for (let sc = 0; sc < 5; sc++) {
      ctx.strokeStyle = 'rgba(18,13,10,0.25)'
      ctx.lineWidth = 2 + rand() * 3
      ctx.beginPath()
      const sx = rand() * W
      const sy = y + 6 + rand() * (ph - 12)
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + 18 + rand() * 35, sy + (rand() - 0.5) * 14)
      ctx.stroke()
    }
  }

  return {
    map: toTexture(cCol, { repeatX, repeatY, srgb: true }),
    bumpMap: toTexture(cBump, { repeatX, repeatY, srgb: false }),
  }
}

/** Stained underground concrete floor tiles. */
export function createConcreteTexture(repeatX = 5, repeatY = 5) {
  const W = 512
  const H = 512
  const { canvas, ctx } = makeCanvas(W, H)
  const rand = makeSeededRandom(202)

  ctx.fillStyle = '#33302c'
  ctx.fillRect(0, 0, W, H)

  // Mottled concrete blotches
  for (let i = 0; i < 240; i++) {
    const x = rand() * W
    const y = rand() * H
    const rad = 10 + rand() * 48
    const dark = rand() > 0.5
    const grd = ctx.createRadialGradient(x, y, 0, x, y, rad)
    grd.addColorStop(0, dark ? 'rgba(20,18,15,0.2)' : 'rgba(92,86,78,0.14)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grd
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }

  // Expansion joints
  ctx.strokeStyle = 'rgba(16,14,12,0.58)'
  ctx.lineWidth = 3
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3)
  ctx.beginPath()
  ctx.moveTo(W / 2, 0)
  ctx.lineTo(W / 2, H)
  ctx.moveTo(0, H / 2)
  ctx.lineTo(W, H / 2)
  ctx.stroke()

  // Subtle fine grit
  for (let i = 0; i < 1200; i++) {
    const x = rand() * W
    const y = rand() * H
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,225,0.06)' : 'rgba(10,8,6,0.12)'
    ctx.fillRect(x, y, 2, 2)
  }

  return toTexture(canvas, { repeatX, repeatY, srgb: true })
}

/** 4 vintage DIY underground rock gig posters. */
export function createPosterTexture(variant = 0) {
  const { canvas, ctx } = makeCanvas(320, 440)
  const rand = makeSeededRandom(500 + variant * 17)

  const palettes = [
    { bg: '#dfd2b8', ink: '#1d1612', accent: '#a83326', title: 'THE LOST RIFFS', sub: 'LIVE TONIGHT · 9PM', foot: 'THE BASEMENT · $5' },
    { bg: '#211c18', ink: '#f2e4c9', accent: '#d8933f', title: 'RAW SESSION', sub: 'DOORS 8PM · LOUD', foot: 'NO POSERS · ALL AGES' },
    { bg: '#a83c2c', ink: '#f7ebd4', accent: '#1e1612', title: 'BASEMENT FIRE', sub: 'GARAGE / PUNK / FUZZ', foot: 'SATURDAY NIGHT' },
    { bg: '#c9b897', ink: '#1e1915', accent: '#6d3124', title: 'STATIC YOUTH', sub: 'W/ THE LOST RIFFS', foot: 'DOWNSTAIRS STAGE' },
  ]
  const p = palettes[variant % palettes.length]

  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, 320, 440)

  // Distressed frame border
  ctx.strokeStyle = p.ink
  ctx.lineWidth = 8
  ctx.strokeRect(18, 18, 284, 404)
  ctx.strokeStyle = p.accent
  ctx.lineWidth = 3
  ctx.strokeRect(28, 28, 264, 384)

  // Halftone-ish diagonal stripe block
  ctx.fillStyle = p.accent
  ctx.fillRect(36, 130, 248, 118)
  ctx.fillStyle = p.ink
  for (let i = 0; i < 6; i++) {
    ctx.globalAlpha = 0.14
    ctx.beginPath()
    ctx.arc(60 + i * 42, 190 + (i % 2 ? -18 : 18), 28, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // Bolt / lightning motif
  ctx.fillStyle = p.bg
  ctx.beginPath()
  ctx.moveTo(165, 142)
  ctx.lineTo(132, 196)
  ctx.lineTo(156, 196)
  ctx.lineTo(148, 238)
  ctx.lineTo(188, 182)
  ctx.lineTo(162, 182)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = p.ink
  ctx.textAlign = 'center'
  ctx.font = 'bold 30px Georgia, serif'
  ctx.fillText(p.title, 160, 86)

  ctx.font = 'bold 18px monospace'
  ctx.fillText(p.sub, 160, 305)

  ctx.fillStyle = p.accent
  ctx.fillRect(54, 330, 212, 4)

  ctx.fillStyle = p.ink
  ctx.font = 'bold 16px sans-serif'
  ctx.fillText(p.foot, 160, 372)

  // Paper wear & creases
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,245,220,0.08)'
    ctx.fillRect(rand() * 320, rand() * 440, 4 + rand() * 14, 2)
  }

  // Masking tape corners
  ctx.fillStyle = 'rgba(232,216,174,0.78)'
  ctx.fillRect(10, 6, 48, 14)
  ctx.fillRect(262, 6, 48, 14)

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Marshall-style woven amp speaker grille with subtle gold piping. */
export function createAmpGrilleTexture() {
  const { canvas, ctx } = makeCanvas(256, 256)
  ctx.fillStyle = '#151311'
  ctx.fillRect(0, 0, 256, 256)

  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(65,58,48,0.45)' : 'rgba(35,30,26,0.45)'
    ctx.fillRect(0, y, 256, 2)
  }
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(80,70,58,0.32)' : 'rgba(25,22,18,0.32)'
    ctx.fillRect(x, 0, 2, 256)
  }

  // Gold border piping
  ctx.strokeStyle = '#b98f46'
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, 236, 236)

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Roadie flight-case textured black panel with aluminum edges and stencil. */
export function createFlightCaseTexture(label = 'AUDIO // FRAGILE') {
  const { canvas, ctx } = makeCanvas(256, 256)
  const rand = makeSeededRandom(311)

  ctx.fillStyle = '#1a1817'
  ctx.fillRect(0, 0, 256, 256)

  // Subtle pebble pattern
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(70,66,60,0.16)' : 'rgba(5,5,4,0.22)'
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3)
  }

  // Aluminum trim border
  ctx.strokeStyle = '#9aa0a6'
  ctx.lineWidth = 14
  ctx.strokeRect(7, 7, 242, 242)

  // Corner braces
  ctx.fillStyle = '#b9bec4'
  const c = 28
  ctx.fillRect(0, 0, c, c)
  ctx.fillRect(256 - c, 0, c, c)
  ctx.fillRect(0, 256 - c, c, c)
  ctx.fillRect(256 - c, 256 - c, c, c)

  // Spray-painted stencil
  ctx.fillStyle = 'rgba(232,175,92,0.82)'
  ctx.font = 'bold 20px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(label, 128, 134)

  // Duct tape patch
  ctx.fillStyle = 'rgba(130,126,118,0.65)'
  ctx.save()
  ctx.translate(128, 186)
  ctx.rotate(-0.08)
  ctx.fillRect(-52, -10, 104, 20)
  ctx.restore()

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Dive-bar handwritten chalkboard menu. */
export function createChalkboardTexture() {
  const { canvas, ctx } = makeCanvas(512, 280)
  ctx.fillStyle = '#181a18'
  ctx.fillRect(0, 0, 512, 280)

  // Chalk dust smear
  const grd = ctx.createRadialGradient(256, 140, 20, 256, 140, 280)
  grd.addColorStop(0, 'rgba(235,226,205,0.08)')
  grd.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 512, 280)

  ctx.strokeStyle = '#6c4b30'
  ctx.lineWidth = 14
  ctx.strokeRect(7, 7, 498, 266)

  ctx.fillStyle = '#eadec8'
  ctx.textAlign = 'center'
  ctx.font = 'bold 30px Georgia, serif'
  ctx.fillText('BASEMENT BAR', 256, 56)

  ctx.strokeStyle = '#c89a56'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(86, 70)
  ctx.lineTo(426, 70)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.font = '20px monospace'
  const lines = [
    ['HOUSE LAGER', '$5'],
    ['GINGER BEER (N/A)', '$4'],
    ['DARK ROAST COFFEE', '$3'],
    ['COLAS & SODA', '$3'],
    ['PRETZEL BOWL', '$4'],
  ]
  lines.forEach(([name, price], i) => {
    const y = 112 + i * 32
    ctx.fillStyle = '#efe4cf'
    ctx.fillText(name, 54, y)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#e8aa52'
    ctx.fillText(price, 458, y)
    ctx.textAlign = 'left'
  })

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Rough canvas stage backdrop banner: "THE BASEMENT". */
export function createStageBannerTexture() {
  const { canvas, ctx } = makeCanvas(1024, 384)
  ctx.fillStyle = '#14100d'
  ctx.fillRect(0, 0, 1024, 384)

  // Subtle fabric weave
  for (let y = 0; y < 384; y += 8) {
    ctx.fillStyle = 'rgba(255,220,175,0.025)'
    ctx.fillRect(0, y, 1024, 2)
  }

  // Painted grunge emblem border
  ctx.strokeStyle = '#c88d42'
  ctx.lineWidth = 10
  ctx.strokeRect(32, 32, 960, 320)

  ctx.strokeStyle = '#993226'
  ctx.lineWidth = 4
  ctx.strokeRect(48, 48, 928, 288)

  ctx.textAlign = 'center'
  ctx.fillStyle = '#f0dec0'
  ctx.font = 'bold 92px Georgia, serif'
  ctx.fillText('THE BASEMENT', 512, 206)

  ctx.fillStyle = '#e09a46'
  ctx.font = 'bold 28px monospace'
  ctx.fillText('LIVEHOUSE · EST. 2016 · LOUD MUSIC ONLY', 512, 272)

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Warm metal "BACKSTAGE" sign texture. */
export function createSignTexture(text = 'BACKSTAGE') {
  const { canvas, ctx } = makeCanvas(512, 128)
  ctx.fillStyle = '#1c1511'
  ctx.fillRect(0, 0, 512, 128)

  ctx.strokeStyle = '#c89248'
  ctx.lineWidth = 8
  ctx.strokeRect(8, 8, 496, 112)

  ctx.fillStyle = '#ffe0a8'
  ctx.font = 'bold 54px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 256, 66)

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Soft vertical gradient texture for dusty warm spotlight cones. */
export function createLightBeamTexture() {
  const { canvas, ctx } = makeCanvas(64, 256)
  const grd = ctx.createLinearGradient(0, 0, 0, 256)
  grd.addColorStop(0, 'rgba(255, 224, 178, 0.55)')
  grd.addColorStop(0.25, 'rgba(255, 210, 150, 0.22)')
  grd.addColorStop(0.8, 'rgba(255, 195, 125, 0.05)')
  grd.addColorStop(1, 'rgba(255, 195, 125, 0.0)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 64, 256)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

/** Warm lockscreen texture for the lost smartphone collectible. */
export function createPhoneScreenTexture() {
  const { canvas, ctx } = makeCanvas(256, 512)
  const grd = ctx.createLinearGradient(0, 0, 0, 512)
  grd.addColorStop(0, '#3a2216')
  grd.addColorStop(1, '#1a110c')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 256, 512)

  ctx.fillStyle = '#f6e6c8'
  ctx.textAlign = 'center'
  ctx.font = 'bold 62px sans-serif'
  ctx.fillText('20:45', 128, 118)

  ctx.fillStyle = '#e8a44a'
  ctx.font = 'bold 18px monospace'
  ctx.fillText('SETLIST TONIGHT', 128, 182)

  // Notification card
  ctx.fillStyle = 'rgba(244, 226, 196, 0.14)'
  ctx.fillRect(24, 220, 208, 180)
  ctx.strokeStyle = 'rgba(232, 169, 76, 0.5)'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 220, 208, 180)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffd080'
  ctx.font = 'bold 16px monospace'
  ctx.fillText('1. INTRO RIFF', 40, 266)
  ctx.fillText('2. BASEMENT FIRE', 40, 304)
  ctx.fillText('3. LOST RIFFS', 40, 342)
  ctx.fillStyle = '#e0cfb6'
  ctx.font = '14px sans-serif'
  ctx.fillText('Call Emma if lost!', 40, 382)

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Soft radial glowing circle sprite for bokeh dust motes & warm bulb halos. */
export function createDustSpriteTexture() {
  const { canvas, ctx } = makeCanvas(64, 64)
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 30)
  grd.addColorStop(0.0, 'rgba(255, 240, 210, 1.0)')
  grd.addColorStop(0.28, 'rgba(255, 212, 152, 0.65)')
  grd.addColorStop(0.65, 'rgba(255, 184, 108, 0.16)')
  grd.addColorStop(1.0, 'rgba(255, 168, 86, 0.0)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Worn vintage burgundy/ochre Persian-style rug for the Green Room. */
export function createVintageRugTexture() {
  const W = 512
  const H = 512
  const { canvas, ctx } = makeCanvas(W, H)
  const rand = makeSeededRandom(777)

  // Deep faded burgundy base
  ctx.fillStyle = '#4e1f18'
  ctx.fillRect(0, 0, W, H)

  // Outer borders
  ctx.strokeStyle = '#1d120e'
  ctx.lineWidth = 24
  ctx.strokeRect(12, 12, W - 24, H - 24)
  ctx.strokeStyle = '#b48348'
  ctx.lineWidth = 6
  ctx.strokeRect(32, 32, W - 64, H - 64)
  ctx.strokeStyle = '#7c3424'
  ctx.lineWidth = 18
  ctx.strokeRect(52, 52, W - 104, H - 104)
  ctx.strokeStyle = '#c89b5e'
  ctx.lineWidth = 3
  ctx.strokeRect(70, 70, W - 140, H - 140)

  // Geometric diamonds along inner frame border
  ctx.fillStyle = '#d4b27c'
  for (let i = 44; i <= W - 44; i += 32) {
    for (const [x, y] of [[i, 52], [i, H - 52], [52, i], [W - 52, i]]) {
      ctx.beginPath()
      ctx.moveTo(x, y - 6)
      ctx.lineTo(x + 6, y)
      ctx.lineTo(x, y + 6)
      ctx.lineTo(x - 6, y)
      ctx.closePath()
      ctx.fill()
    }
  }

  // Center medallion motif
  ctx.save()
  ctx.translate(W / 2, H / 2)
  ctx.fillStyle = '#281410'
  ctx.beginPath()
  ctx.moveTo(0, -118)
  ctx.lineTo(138, 0)
  ctx.lineTo(0, 118)
  ctx.lineTo(-138, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#c89652'
  ctx.lineWidth = 5
  ctx.stroke()

  ctx.fillStyle = '#7f2f22'
  ctx.beginPath()
  ctx.moveTo(0, -76)
  ctx.lineTo(90, 0)
  ctx.lineTo(0, 76)
  ctx.lineTo(-90, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#e0c28c'
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.fillStyle = '#b48348'
  ctx.beginPath()
  ctx.arc(0, 0, 20, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Corner floral triangles
  ctx.fillStyle = '#2b1612'
  const cSz = 88
  for (const [cx, cy, dx, dy] of [
    [76, 76, 1, 1],
    [W - 76, 76, -1, 1],
    [76, H - 76, 1, -1],
    [W - 76, H - 76, -1, -1],
  ]) {
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + dx * cSz, cy)
    ctx.lineTo(cx, cy + dy * cSz)
    ctx.closePath()
    ctx.fill()
  }

  // Subtle woven fiber grain & vintage scuffs
  for (let y = 0; y < H; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,228,192,0.03)'
    ctx.fillRect(0, y, W, 1)
  }
  for (let i = 0; i < 60; i++) {
    const x = rand() * W
    const y = rand() * H
    const rad = 10 + rand() * 34
    const grd = ctx.createRadialGradient(x, y, 0, x, y, rad)
    grd.addColorStop(0, rand() > 0.5 ? 'rgba(218,186,138,0.08)' : 'rgba(12,8,6,0.14)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grd
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}

/** Distressed directional venue stencil sign. */
export function createDirectionalSignTexture(text = '← BAR & MERCH') {
  const { canvas, ctx } = makeCanvas(512, 112)
  ctx.fillStyle = '#1b1410'
  ctx.fillRect(0, 0, 512, 112)
  ctx.strokeStyle = '#9e743f'
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 500, 100)

  ctx.fillStyle = '#efdcb8'
  ctx.font = 'bold 40px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 256, 58)
  return toTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true })
}
