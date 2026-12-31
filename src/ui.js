import { CONFIG } from './config.js'
import { COLLECTIBLE_DEFS } from './collectibles.js'
import { formatTime } from './utils.js'

// ---------------------------------------------------------------------------
// Vintage underground club UI ("The Basement")
// Palette: warm charcoal, aged cream, burnt amber, deep crimson — zero neon.
// ---------------------------------------------------------------------------
const OVERLAY_BASE =
  'club-grain fixed inset-0 z-50 flex flex-col items-center overflow-y-auto py-6 bg-[#100b08]/84 backdrop-blur-sm text-center transition-opacity duration-200'

/** Top-left Zone badge + live objective line. */
export function createZoneHud() {
  const el = document.createElement('div')
  el.className = 'club-panel fixed top-3 left-3 z-20 rounded-lg px-2.5 sm:px-4 py-1.5 sm:py-2.5 text-left max-w-[144px] sm:max-w-[260px]'
  el.innerHTML = `
    <div data-zone class="text-[11px] font-bold tracking-[0.2em] text-[#e8a94c] uppercase">GREEN ROOM</div>
    <div data-objective class="mt-0.5 text-xs leading-snug text-[#efe4cf]">Find all 4 pieces of lost gear</div>
  `
  document.body.appendChild(el)

  const zoneEl = el.querySelector('[data-zone]')
  const objEl = el.querySelector('[data-objective]')
  let lastZone = ''
  let lastObj = ''

  return {
    setZone(label) {
      if (label === lastZone) return
      lastZone = label
      zoneEl.textContent = label
    },
    setObjective(text) {
      if (text === lastObj) return
      lastObj = text
      objEl.textContent = text
    },
    setVisible(v) {
      el.classList.toggle('hidden', !v)
    },
  }
}

/** Top-center countdown clock. */
export function createTimerUI() {
  const el = document.createElement('div')
  el.dataset.timer = ''
  el.className =
    'club-panel fixed top-3 left-1/2 z-20 -translate-x-1/2 rounded-lg px-3 sm:px-5 py-1.5 font-mono text-lg sm:text-2xl font-bold tabular-nums tracking-wider text-[#f4ead8]'
  document.body.appendChild(el)

  let lastSecs = -1
  return {
    el,
    render(remaining) {
      const secs = Math.max(0, Math.ceil(remaining))
      if (secs === lastSecs) return
      lastSecs = secs
      el.textContent = formatTime(secs)
      const low = secs <= 60
      el.classList.toggle('text-[#e05b4a]', low)
      el.classList.toggle('text-[#f4ead8]', !low)
      el.classList.toggle('pulse-low', secs <= 30 && secs > 0)
    },
    setVisible(v) {
      el.classList.toggle('hidden', !v)
    },
  }
}

/** Top-right controls reference (toggle with H) + Sound Mute (M) + Pause button. */
export function createControlsHint({ initialMuted = false } = {}) {
  const wrap = document.createElement('div')
  wrap.className = 'fixed top-3 right-3 z-20 flex flex-col items-end gap-2'

  const statusRow = document.createElement('div')
  statusRow.className = 'flex items-center gap-2'

  const muteBtn = document.createElement('button')
  muteBtn.className =
    'club-panel cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#e8d9c0] hover:border-[#e8a94c]'
  statusRow.appendChild(muteBtn)

  const toggleBtn = document.createElement('button')
  toggleBtn.className =
    'club-panel cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#e8a94c] hover:border-[#ffd080]'
  toggleBtn.textContent = 'KEYS (H)'
  statusRow.appendChild(toggleBtn)

  const pauseBtn = document.createElement('button')
  pauseBtn.className =
    'club-panel cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#f4ead8] hover:border-[#e8a94c]'
  pauseBtn.textContent = 'II'
  pauseBtn.title = 'Pause (Esc / P)'
  statusRow.appendChild(pauseBtn)
  wrap.appendChild(statusRow)

  const panel = document.createElement('div')
  panel.className = 'club-panel rounded-lg px-3.5 py-2.5 text-[12px] leading-relaxed text-[#dfd1ba] w-48'
  const kbd =
    'inline-block min-w-[1.5em] rounded border border-[#6e563b] bg-[#241b14] px-1.5 py-px text-center font-mono text-[10px] text-[#f6ead4]'
  panel.innerHTML = `
    <div class="flex justify-between"><span>Move</span><span><kbd class="${kbd}">W</kbd><kbd class="${kbd}">A</kbd><kbd class="${kbd}">S</kbd><kbd class="${kbd}">D</kbd></span></div>
    <div class="flex justify-between"><span>Sprint</span><kbd class="${kbd}">Shift</kbd></div>
    <div class="flex justify-between"><span>Jump</span><kbd class="${kbd}">Space</kbd></div>
    <div class="flex justify-between"><span>Talk</span><kbd class="${kbd}">E</kbd></div>
    <div class="flex justify-between"><span>Look</span><span><kbd class="${kbd}">Mouse</kbd> / <kbd class="${kbd}">&larr;&rarr;</kbd></span></div>
    <div class="flex justify-between"><span>Pause</span><kbd class="${kbd}">Esc</kbd></div>
  `
  wrap.appendChild(panel)
  document.body.appendChild(wrap)

  let visible = true
  let isTouchMode = false
  let isMuted = Boolean(initialMuted)

  function updateMuteButton() {
    muteBtn.textContent = isMuted
      ? (isTouchMode ? 'SOUND: OFF' : 'SOUND: OFF (M)')
      : (isTouchMode ? 'SOUND: ON' : 'SOUND: ON (M)')
    muteBtn.classList.toggle('text-[#c25444]', isMuted)
    muteBtn.classList.toggle('text-[#e8d9c0]', !isMuted)
  }
  updateMuteButton()

  function setVisible(v) {
    visible = v
    panel.classList.toggle('hidden', !visible)
  }

  return {
    onMuteClick(fn) {
      muteBtn.addEventListener('click', (e) => {
        muteBtn.blur()
        fn?.(e)
      })
    },
    onToggleClick(fn) {
      toggleBtn.addEventListener('click', (e) => {
        toggleBtn.blur()
        fn?.(e)
      })
    },
    onPauseClick(fn) {
      pauseBtn.addEventListener('click', (e) => {
        pauseBtn.blur()
        fn?.(e)
      })
    },
    toggle() {
      setVisible(!visible)
    },
    setVisible(v) {
      wrap.classList.toggle('hidden', !v)
    },
    setTouchLayout(isTouch) {
      isTouchMode = Boolean(isTouch)
      toggleBtn.classList.toggle('hidden', isTouchMode)
      if (isTouchMode) setVisible(false)
      updateMuteButton()
    },
    setMuted(m) {
      isMuted = Boolean(m)
      updateMuteButton()
    },
  }
}

/** Bottom-center 4-slot gear checklist + stacked pickup notifications. */
export function createInventoryUI() {
  const root = document.createElement('div')
  root.className = 'club-panel fixed bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-xl px-5 py-2.5'
  root.innerHTML = `
    <div class="flex items-center justify-between gap-4 mb-1.5">
      <span class="text-[10px] font-bold uppercase tracking-[0.22em] text-[#b8a790]">Stage Gear</span>
      <span data-count class="font-mono text-sm font-bold text-[#e8a94c] tabular-nums">0 / ${COLLECTIBLE_DEFS.length}</span>
    </div>
    <div class="flex items-center gap-2" data-slots></div>
  `
  document.body.appendChild(root)

  const countEl = root.querySelector('[data-count]')
  const slotsEl = root.querySelector('[data-slots]')
  const slots = new Map()

  for (const def of COLLECTIBLE_DEFS) {
    const slot = document.createElement('div')
    slot.className =
      'flex items-center gap-1.5 rounded-md border border-[#4a3a2a] bg-[#1a130e] px-2.5 py-1 text-[11px] font-semibold text-[#8c7b67] transition-all duration-300'
    slot.innerHTML = `<span class="h-2 w-2 rounded-full bg-[#4a3a2a]" data-dot></span><span>${def.shortLabel}</span>`
    slotsEl.appendChild(slot)
    slots.set(def.id, { slot, dot: slot.querySelector('[data-dot]') })
  }

  const notifyWrap = document.createElement('div')
  notifyWrap.className =
    'pointer-events-none fixed top-52 right-3 z-30 flex w-64 flex-col items-end gap-2'
  document.body.appendChild(notifyWrap)

  return {
    setCollected(items) {
      const count = items.filter((i) => i.collected).length
      countEl.textContent = `${count} / ${items.length}`
      for (const item of items) {
        const ref = slots.get(item.id)
        if (!ref) continue
        if (item.collected) {
          ref.slot.className =
            'flex items-center gap-1.5 rounded-md border border-[#e8a94c]/70 bg-[#3a2614] px-2.5 py-1 text-[11px] font-bold text-[#ffe0a8] transition-all duration-300'
          ref.dot.className = 'h-2 w-2 rounded-full bg-[#e8a94c]'
        }
      }
    },
    notify(message, durationMs = 2600) {
      const note = document.createElement('div')
      note.textContent = message
      note.className =
        'club-panel w-full rounded-lg border-[#e8a94c]/60 px-3.5 py-2 text-right text-xs font-semibold text-[#ffe0a8]'
      note.style.animation = `toast-in-out ${durationMs}ms ease-out forwards`
      notifyWrap.appendChild(note)
      note.addEventListener('animationend', () => note.remove(), { once: true })
    },
    setVisible(v) {
      root.classList.toggle('hidden', !v)
    },
  }
}

/** Bottom-left vintage 2D Canvas floorplan minimap of "The Basement". */
export function createMinimap() {
  const wrap = document.createElement('div')
  wrap.className = 'club-panel fixed bottom-4 left-3 z-20 rounded-lg p-2'
  wrap.innerHTML = `
    <div class="mb-1 flex items-center justify-between px-1">
      <span class="text-[9px] font-bold tracking-[0.2em] text-[#b8a790] uppercase">Floorplan</span>
      <span class="text-[9px] font-mono text-[#e8a94c]">N ↑</span>
    </div>
  `
  const W = 168
  const H = 152
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  canvas.className = 'rounded border border-[#3d2f22] bg-[#140f0b]'
  wrap.appendChild(canvas)
  document.body.appendChild(wrap)

  const ctx = canvas.getContext('2d')
  const worldMinX = CONFIG.world.minX
  const worldMaxX = CONFIG.world.maxX
  const worldMinZ = CONFIG.world.minZ
  const worldMaxZ = CONFIG.world.maxZ

  // Map +Z (Stage/North) toward TOP of minimap, +X toward RIGHT
  const toX = (x) => ((x - worldMinX) / (worldMaxX - worldMinX)) * W
  const toY = (z) => ((worldMaxZ - z) / (worldMaxZ - worldMinZ)) * H

  function drawRect(minX, minZ, maxX, maxZ, fill, stroke) {
    const x = toX(minX)
    const y = toY(maxZ)
    const rw = toX(maxX) - x
    const rh = toY(minZ) - y
    if (fill) {
      ctx.fillStyle = fill
      ctx.fillRect(x, y, rw, rh)
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = 1.5
      ctx.strokeRect(x, y, rw, rh)
    }
  }

  return {
    render(elapsed, playerPos, playerYaw, items, npcs) {
      ctx.clearRect(0, 0, W, H)

      // Room fills
      drawRect(-22, -20, 22, -8, '#1e1915', '#4c3a2b') // Storage Dock
      drawRect(-22, -8, -11, 20, '#221813', '#4c3a2b') // Merch & Bar
      drawRect(-11, -8, 11, 20, '#251a14', '#4c3a2b')  // Main Hall
      drawRect(11, -8, 22, 20, '#271a14', '#4c3a2b')   // Green Room
      drawRect(-8, 10, 8, 19, '#48241d', '#c88d42')    // Main Stage

      // Interior partition lines (leaving doorway gaps visible)
      ctx.strokeStyle = '#9c7d5a'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      // Green Room wall x = 11
      ctx.moveTo(toX(11), toY(-8)); ctx.lineTo(toX(11), toY(-4))
      ctx.moveTo(toX(11), toY(1));  ctx.lineTo(toX(11), toY(4))
      ctx.moveTo(toX(11), toY(9));  ctx.lineTo(toX(11), toY(20))
      // Storage Dock wall z = -8
      ctx.moveTo(toX(-22), toY(-8)); ctx.lineTo(toX(-16), toY(-8))
      ctx.moveTo(toX(-11), toY(-8)); ctx.lineTo(toX(-3), toY(-8))
      ctx.moveTo(toX(3), toY(-8));   ctx.lineTo(toX(22), toY(-8))
      ctx.stroke()

      // Gear dots (pulsing amber)
      const pulse = 0.65 + 0.35 * Math.sin(elapsed * 4.5)
      for (const item of items) {
        if (item.collected) continue
        const ix = toX(item.position.x)
        const iy = toY(item.position.z)
        ctx.fillStyle = `rgba(232, 169, 76, ${0.35 + pulse * 0.6})`
        ctx.beginPath()
        ctx.arc(ix, iy, 3.2 + pulse * 1.4, 0, Math.PI * 2)
        ctx.fill()
      }

      // NPC badges (E = Emma, J = Jason)
      ctx.font = 'bold 8px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const npc of npcs) {
        const nx = toX(npc.mesh.position.x)
        const ny = toY(npc.mesh.position.z)
        ctx.fillStyle = npc.id === 'emma' ? '#c9b38c' : '#c25242'
        ctx.beginPath()
        ctx.arc(nx, ny, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#120d0a'
        ctx.fillText(npc.id === 'emma' ? 'E' : 'J', nx, ny + 0.5)
      }

      // Player dot + facing wedge
      const px = toX(playerPos.x)
      const py = toY(playerPos.z)
      // World forward vector: (sin(yaw), cos(yaw)) -> canvas: (+dx, -dy)
      const dirX = Math.sin(playerYaw)
      const dirY = -Math.cos(playerYaw)
      ctx.fillStyle = 'rgba(255, 224, 168, 0.25)'
      ctx.beginPath()
      ctx.moveTo(px, py)
      const ang = Math.atan2(dirY, dirX)
      ctx.arc(px, py, 14, ang - 0.5, ang + 0.5)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#fff3dc'
      ctx.beginPath()
      ctx.arc(px, py, 3.5, 0, Math.PI * 2)
      ctx.fill()
    },
    setVisible(v) {
      wrap.classList.toggle('hidden', !v)
    },
    setTouchLayout(isTouch) {
      if (isTouch) {
        wrap.className = 'club-panel fixed top-20 left-3 z-20 rounded-lg p-1.5 scale-90 origin-top-left'
      } else {
        wrap.className = 'club-panel fixed bottom-4 left-3 z-20 rounded-lg p-2'
      }
    },
  }
}

/** Interaction prompt & dialogue card. */
export function createInteractionUI() {
  const prompt = document.createElement('div')
  prompt.className =
    'club-panel fixed left-1/2 z-30 hidden -translate-x-1/2 items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-[#f4ead8]'
  prompt.style.top = '56%'
  prompt.innerHTML = `<kbd class="rounded border border-[#8c6b42] bg-[#2a1d13] px-1.5 py-0.5 font-mono text-[11px] text-[#ffd080]">E</kbd><span data-prompt-text>Talk</span>`
  document.body.appendChild(prompt)
  const promptTextEl = prompt.querySelector('[data-prompt-text]')

  const dialogue = document.createElement('div')
  dialogue.className =
    'club-panel fixed bottom-24 left-1/2 z-30 hidden w-[min(680px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl px-5 py-4 text-left'
  dialogue.innerHTML = `
    <div class="mb-1.5 flex items-baseline gap-2.5">
      <span data-speaker class="club-display text-lg font-bold text-[#ffd080]"></span>
      <span data-role class="text-[10px] font-bold uppercase tracking-[0.2em] text-[#b8a790]"></span>
      <span class="ml-auto text-[10px] text-[#8c7b67] font-mono">E / Esc</span>
    </div>
    <p data-line class="text-sm leading-relaxed text-[#f4ead8]"></p>
  `
  document.body.appendChild(dialogue)

  const speakerEl = dialogue.querySelector('[data-speaker]')
  const roleEl = dialogue.querySelector('[data-role]')
  const lineEl = dialogue.querySelector('[data-line]')

  return {
    setPrompt(visible, label = 'Talk') {
      promptTextEl.textContent = label
      prompt.classList.toggle('hidden', !visible)
      prompt.classList.toggle('flex', visible)
    },
    showDialogue(speaker, role, line) {
      speakerEl.textContent = speaker
      roleEl.textContent = role
      lineEl.textContent = line
      dialogue.classList.remove('hidden')
      dialogue.classList.add('block', 'dialogue-enter')
    },
    hideDialogue() {
      dialogue.classList.add('hidden')
      dialogue.classList.remove('block', 'dialogue-enter')
    },
    isDialogueOpen: () => !dialogue.classList.contains('hidden'),
  }
}

/** Full-screen Start screen with character loader & graphics quality picker. */
export function createStartScreen({ initialQuality = 'high', records = null, onQualityChange, onStart }) {
  const el = document.createElement('div')
  el.className = OVERLAY_BASE
  const hasRecord = records && typeof records.bestElapsedSec === 'number'
  const recordLine = hasRecord
    ? `Personal Best · ${formatTime(records.bestElapsedSec)} · ${records.bestRating ?? 'CLEARED'}`
    : ''
  el.innerHTML = `
    <div class="relative z-10 my-auto flex flex-col items-center px-6">
      <p class="mb-2 font-mono text-[11px] font-bold uppercase tracking-[0.35em] text-[#e8a94c]">
        The Basement Livehouse · Doors Open
      </p>
      <h1 class="club-display mb-3 text-5xl font-black text-[#f6ead4] drop-shadow-[0_4px_24px_rgba(232,169,76,0.28)] sm:text-6xl">
        THE LOST RIFFS
      </h1>
      <p class="mb-5 max-w-md text-sm leading-relaxed text-[#cbbca6]">
        Your set starts in 15 minutes. Search the underground club, recover all 4 pieces of lost gear, and get past Jason onto the stage.
      </p>
      ${
        hasRecord
          ? `<div class="mb-4 rounded-full border border-[#6e563b] bg-[#1e1610]/90 px-4 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#ffd080]">${recordLine}</div>`
          : ''
      }

      <div class="mb-3 flex flex-wrap justify-center gap-2">
        <div class="flex items-center gap-1 rounded-full border border-[#59432d] bg-[#1a130e]/90 p-1">
          <button data-shuffle="false" class="cursor-pointer rounded-full bg-[#e8a94c] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#140e0a]">Classic Gear</button>
          <button data-shuffle="true" class="cursor-pointer rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#b8a790] hover:text-[#f4ead8]">Shuffle</button>
        </div>
        <div class="flex items-center gap-1 rounded-full border border-[#59432d] bg-[#1a130e]/90 p-1">
          <button data-diff="normal" class="cursor-pointer rounded-full bg-[#e8a94c] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#140e0a]">Normal Riff</button>
          <button data-diff="rockstar" class="cursor-pointer rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#b8a790] hover:text-[#f4ead8]">Rockstar</button>
        </div>
      </div>

      <div class="mb-5 flex items-center gap-2 rounded-full border border-[#59432d] bg-[#1a130e]/90 p-1">
        ${['low', 'medium', 'high']
          .map(
            (q) =>
              `<button data-quality="${q}" class="cursor-pointer rounded-full px-4 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
                q === initialQuality ? 'bg-[#e8a94c] text-[#140e0a]' : 'text-[#b8a790] hover:text-[#f4ead8]'
              }">${q}</button>`,
          )
          .join('')}
      </div>

      <button data-start
        class="cursor-pointer rounded-full bg-[#e8a94c] px-11 py-3.5 text-base font-black uppercase tracking-[0.18em] text-[#140e0a] shadow-[0_8px_28px_rgba(232,169,76,0.32)] transition hover:scale-105 hover:bg-[#ffd080]">
        Start Gig
      </button>

      <div class="mt-5 w-64">
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-[#2b2017]">
          <div data-bar class="h-full w-[5%] rounded-full bg-[#e8a94c] transition-all duration-200"></div>
        </div>
        <p data-status class="mt-1.5 font-mono text-[10px] tracking-wider text-[#b8a790]">Loading character…</p>
      </div>
    </div>
  `
  document.body.appendChild(el)

  const startBtn = el.querySelector('[data-start]')
  const barEl = el.querySelector('[data-bar]')
  const statusEl = el.querySelector('[data-status]')
  const qButtons = [...el.querySelectorAll('[data-quality]')]
  const shuffleBtns = [...el.querySelectorAll('[data-shuffle]')]
  const diffBtns = [...el.querySelectorAll('[data-diff]')]

  let shuffleGear = false
  let riffDifficulty = 'normal'

  function styleToggle(btns, activeVal, attr) {
    btns.forEach((b) => {
      const active = b.dataset[attr] === String(activeVal)
      b.className = `cursor-pointer rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
        active ? 'bg-[#e8a94c] text-[#140e0a]' : 'text-[#b8a790] hover:text-[#f4ead8]'
      }`
    })
  }
  shuffleBtns.forEach((b) => {
    b.addEventListener('click', () => {
      shuffleGear = b.dataset.shuffle === 'true'
      styleToggle(shuffleBtns, shuffleGear, 'shuffle')
    })
  })
  diffBtns.forEach((b) => {
    b.addEventListener('click', () => {
      riffDifficulty = b.dataset.diff
      styleToggle(diffBtns, riffDifficulty, 'diff')
    })
  })

  qButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.quality
      setQualityActive(q)
      onQualityChange?.(q)
    })
  })

  function setQualityActive(q) {
    qButtons.forEach((b) => {
      const active = b.dataset.quality === q
      b.className = `cursor-pointer rounded-full px-4 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
        active ? 'bg-[#e8a94c] text-[#140e0a]' : 'text-[#b8a790] hover:text-[#f4ead8]'
      }`
    })
  }

  startBtn.addEventListener('click', () => onStart?.({ shuffleGear, riffDifficulty }, statusEl))

  return {
    setProgress(frac, label) {
      barEl.style.width = `${Math.round(Math.max(0.05, Math.min(1, frac)) * 100)}%`
      statusEl.textContent = label
    },
    setQualityActive,
    hide() {
      startBtn.blur?.()
      el.classList.add('opacity-0', 'pointer-events-none')
      setTimeout(() => el.classList.add('hidden'), 220)
    },
  }
}

/** Pause menu with Resume, Quality selector, Audio Mixer, Touch toggle, Restart. */
export function createPauseMenu({
  initialQuality = 'high',
  initialTouch = false,
  initialAudio = { music: 0.55, ambience: 0.22, sfx: 0.55, muted: false },
  onResume,
  onRestart,
  onQualityChange,
  onTouchToggle,
  onVolumeChange,
  onMuteToggle,
  onCustomTrack,
}) {
  const el = document.createElement('div')
  el.className = `${OVERLAY_BASE} hidden`
  const pct = (v) => `${Math.round(v * 100)}%`
  el.innerHTML = `
    <div class="relative z-10 my-auto flex flex-col items-center px-4">
      <h2 class="club-display mb-5 text-4xl font-black text-[#f6ead4]">PAUSED</h2>
      <div class="mb-4 flex items-center gap-2 rounded-full border border-[#59432d] bg-[#1a130e] p-1">
        ${['low', 'medium', 'high']
          .map(
            (q) =>
              `<button data-quality="${q}" class="cursor-pointer rounded-full px-4 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
                q === initialQuality ? 'bg-[#e8a94c] text-[#140e0a]' : 'text-[#b8a790] hover:text-[#f4ead8]'
              }">${q}</button>`,
          )
          .join('')}
      </div>

      <!-- Audio Mixer -->
      <div class="club-panel mb-5 w-72 rounded-xl px-4 py-3 text-left">
        <div class="mb-2 flex items-center justify-between">
          <span class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e8a94c]">Audio Mixer</span>
          <button data-mute class="cursor-pointer rounded border border-[#6e563b] bg-[#241b14] px-2 py-0.5 font-mono text-[10px] font-bold text-[#f4ead8] hover:border-[#e8a94c]">${initialAudio.muted ? 'MUTED' : 'MUTE ALL'}</button>
        </div>
        ${[
          ['music', 'Music', initialAudio.music],
          ['ambience', 'Ambience', initialAudio.ambience],
          ['sfx', 'SFX', initialAudio.sfx],
        ]
          .map(
            ([key, label, val]) => `
          <label class="mb-1.5 flex items-center gap-2 text-[11px] text-[#dfd1ba] last:mb-0">
            <span class="w-16 font-mono text-[10px] uppercase tracking-wider text-[#b8a790]">${label}</span>
            <input data-vol="${key}" type="range" min="0" max="100" value="${Math.round(val * 100)}"
              class="h-1.5 flex-1 cursor-pointer accent-[#e8a94c]" />
            <span data-vol-lbl="${key}" class="w-8 text-right font-mono text-[10px] tabular-nums text-[#ffd080]">${pct(val)}</span>
          </label>`,
          )
          .join('')}
        <div class="mt-2.5 border-t border-[#3d2e20] pt-2">
          <input data-file type="file" accept="audio/*" class="hidden" />
          <button data-load-track class="w-full cursor-pointer rounded-md border border-[#6e563b] bg-[#1e1610] py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#e8d9c0] hover:border-[#e8a94c] hover:text-[#ffe0a8]">
            Load Custom Stage Song
          </button>
          <p data-track-name class="mt-1 truncate text-center font-mono text-[10px] text-[#b8a790]"></p>
        </div>
      </div>

      <div class="flex flex-col gap-2.5 w-60">
        <button data-resume class="cursor-pointer rounded-full bg-[#e8a94c] py-2.5 text-sm font-black uppercase tracking-widest text-[#140e0a] hover:bg-[#ffd080]">Resume</button>
        <button data-touch class="cursor-pointer rounded-full border border-[#6e563b] py-2.5 text-sm font-semibold text-[#efe4cf] hover:border-[#e8a94c]">Touch Controls: ${initialTouch ? 'ON' : 'OFF'}</button>
        <button data-restart class="cursor-pointer rounded-full border border-[#6e563b] py-2.5 text-sm font-semibold text-[#cbbca6] hover:border-[#c24234] hover:text-[#f4ead8]">Restart</button>
      </div>
    </div>
  `
  document.body.appendChild(el)

  const touchBtn = el.querySelector('[data-touch]')
  const muteBtn = el.querySelector('[data-mute]')
  const fileInput = el.querySelector('[data-file]')
  const loadBtn = el.querySelector('[data-load-track]')
  const trackNameEl = el.querySelector('[data-track-name]')
  const qButtons = [...el.querySelectorAll('[data-quality]')]

  function setQualityActive(q) {
    qButtons.forEach((b) => {
      const active = b.dataset.quality === q
      b.className = `cursor-pointer rounded-full px-4 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
        active ? 'bg-[#e8a94c] text-[#140e0a]' : 'text-[#b8a790] hover:text-[#f4ead8]'
      }`
    })
  }
  qButtons.forEach((b) =>
    b.addEventListener('click', () => {
      setQualityActive(b.dataset.quality)
      onQualityChange?.(b.dataset.quality)
    }),
  )
  el.querySelectorAll('[data-vol]').forEach((slider) => {
    slider.addEventListener('input', () => {
      const key = slider.dataset.vol
      const val = Number(slider.value) / 100
      const lbl = el.querySelector(`[data-vol-lbl="${key}"]`)
      if (lbl) lbl.textContent = pct(val)
      onVolumeChange?.({ [key]: val })
    })
  })
  muteBtn.addEventListener('click', () => onMuteToggle?.())
  loadBtn.addEventListener('click', () => fileInput.click())
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (!file) return
    trackNameEl.textContent = 'Loading…'
    const res = await onCustomTrack?.(file)
    trackNameEl.textContent = res?.ok ? `Playing: ${res.name}` : 'Unsupported audio file'
  })
  el.querySelector('[data-resume]').addEventListener('click', onResume)
  el.querySelector('[data-restart]').addEventListener('click', onRestart)
  touchBtn.addEventListener('click', () => onTouchToggle?.())

  function applyMutedStyle(m) {
    const muted = Boolean(m)
    muteBtn.textContent = muted ? 'UNMUTE' : 'MUTE ALL'
    muteBtn.classList.toggle('border-[#c24234]', muted)
    muteBtn.classList.toggle('text-[#e05b4a]', muted)
  }
  applyMutedStyle(initialAudio.muted)

  return {
    show: () => el.classList.remove('hidden'),
    hide: () => el.classList.add('hidden'),
    setQualityActive,
    setTouchEnabled(on) {
      touchBtn.textContent = on ? 'Touch Controls: ON' : 'Touch Controls: OFF'
    },
    setMuted: applyMutedStyle,
  }
}

/** Subtle analog warm-dark lens vignette overlay. */
export function createVignetteOverlay() {
  const el = document.createElement('div')
  el.className = 'club-vignette'
  document.body.appendChild(el)
  return el
}

/** Cinematic letterbox bars & caption overlay for the intro camera fly-through. */
export function createIntroOverlay({ onSkip }) {
  const el = document.createElement('div')
  el.className = 'fixed inset-0 z-40 hidden flex-col justify-between transition-opacity duration-300'
  el.innerHTML = `
    <div class="h-12 sm:h-16 w-full bg-[#0b0705] shadow-[0_8px_24px_rgba(0,0,0,0.65)]"></div>
    <div class="flex flex-col items-center justify-center gap-2.5 bg-[#0b0705] px-4 py-3 sm:py-4 shadow-[0_-8px_24px_rgba(0,0,0,0.65)]">
      <p class="club-display text-center text-xs sm:text-sm font-bold uppercase tracking-[0.22em] text-[#f0dec0]">
        15 Minutes to Showtime — Recover Your 4 Pieces of Gear
      </p>
      <button data-skip class="cursor-pointer rounded-full border border-[#6e563b] bg-[#1a130e] px-4 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#e8a94c] hover:border-[#ffd080] hover:text-[#ffe0a8]">
        Skip (Space / Click)
      </button>
    </div>
  `
  document.body.appendChild(el)

  const skipBtn = el.querySelector('[data-skip]')
  const triggerSkip = (e) => {
    e?.stopPropagation?.()
    onSkip?.()
  }
  el.addEventListener('click', triggerSkip)
  skipBtn.addEventListener('click', triggerSkip)

  return {
    show() {
      el.classList.remove('hidden', 'opacity-0', 'pointer-events-none')
      el.classList.add('flex')
    },
    hide() {
      el.classList.add('opacity-0', 'pointer-events-none')
      setTimeout(() => {
        el.classList.add('hidden')
        el.classList.remove('flex')
      }, 280)
    },
  }
}

/** Victory screen shown after the Stage Mini-Riff & cinematic stage orbit. */
export function createWinScreen({ onRestart, onCopyResult }) {
  const el = document.createElement('div')
  el.className = `${OVERLAY_BASE} hidden`
  el.innerHTML = `
    <div class="relative z-10 my-auto flex flex-col items-center px-6">
      <p class="mb-2 font-mono text-xs font-bold uppercase tracking-[0.3em] text-[#e8a94c]">The Basement Crowd Goes Wild</p>
      <h2 class="club-display mb-3 text-5xl font-black text-[#ffe0a8] sm:text-6xl">SHOWTIME!</h2>
      <div class="mb-4 flex flex-wrap items-center justify-center gap-2">
        <div data-rating class="rounded-full border border-[#e8a94c]/70 bg-[#3a2614]/90 px-5 py-1.5 font-mono text-sm font-black uppercase tracking-[0.2em] text-[#ffe0a8]">
          ENCORE READY!
        </div>
        <span data-mode class="hidden rounded-full border border-[#8c6b42] bg-[#1e1610] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#e8a94c]"></span>
        <span data-newbest class="hidden rounded-full border border-[#ffd080] bg-[#a85524] px-3 py-1 font-mono text-[10px] font-black uppercase tracking-widest text-[#fff3dc]">
          NEW BEST!
        </span>
      </div>
      <div class="mb-2 flex flex-wrap justify-center gap-4 font-mono text-xs text-[#cbbca6]">
        <span data-clear>Clear: --:--</span>
        <span>·</span>
        <span data-hits>Riff: 0 / 8</span>
        <span>·</span>
        <span data-combo>Max Combo: 0</span>
      </div>
      <p data-best class="mb-7 font-mono text-[11px] uppercase tracking-wider text-[#e8a94c]"></p>
      <div class="flex flex-wrap justify-center gap-3">
        <button data-copy class="cursor-pointer rounded-full border border-[#e8a94c]/75 bg-[#261a12] px-7 py-3.5 text-sm font-bold uppercase tracking-[0.16em] text-[#ffe0a8] transition hover:bg-[#3a2614]">Copy Result</button>
        <button data-restart class="cursor-pointer rounded-full bg-[#e8a94c] px-10 py-3.5 text-sm font-black uppercase tracking-[0.2em] text-[#140e0a] hover:bg-[#ffd080]">Play Again</button>
      </div>
    </div>
  `
  document.body.appendChild(el)
  const ratingEl = el.querySelector('[data-rating]')
  const modeEl = el.querySelector('[data-mode]')
  const newBestEl = el.querySelector('[data-newbest]')
  const clearEl = el.querySelector('[data-clear]')
  const hitsEl = el.querySelector('[data-hits]')
  const comboEl = el.querySelector('[data-combo]')
  const bestEl = el.querySelector('[data-best]')
  const copyBtn = el.querySelector('[data-copy]')
  el.querySelector('[data-restart]').addEventListener('click', onRestart)

  copyBtn.addEventListener('click', async () => {
    const ok = await onCopyResult?.()
    copyBtn.textContent = ok === false ? 'Copy Failed' : 'Copied!'
    setTimeout(() => {
      copyBtn.textContent = 'Copy Result'
    }, 2000)
  })

  return {
    show({ remaining, elapsedSeconds, riffResult = null, shuffled = false, records = null, isNewBestTime = false, isNewBestRating = false }) {
      const clearSec = typeof elapsedSeconds === 'number' ? elapsedSeconds : Math.max(0, CONFIG.timer.totalSeconds - remaining)
      clearEl.textContent = `Clear: ${formatTime(clearSec)}`
      if (riffResult) {
        ratingEl.textContent = riffResult.rating
        hitsEl.textContent = `Riff: ${riffResult.hits} / ${riffResult.total}`
        comboEl.textContent = `Max Combo: ${riffResult.maxCombo}`
      }
      const tags = []
      if (riffResult?.difficulty === 'rockstar') tags.push('ROCKSTAR')
      if (shuffled) tags.push('SHUFFLED')
      modeEl.textContent = tags.join(' · ')
      modeEl.classList.toggle('hidden', tags.length === 0)
      newBestEl.classList.toggle('hidden', !(isNewBestTime || isNewBestRating))
      if (records && typeof records.bestElapsedSec === 'number') {
        bestEl.textContent = `Best: ${formatTime(records.bestElapsedSec)} · ${records.bestRating ?? ''} · Clears: ${records.clears ?? 1}`
      } else {
        bestEl.textContent = ''
      }
      el.classList.remove('hidden')
    },
  }
}

/** Game over screen when timer expires. */
export function createGameOverScreen({ onRestart }) {
  const el = document.createElement('div')
  el.className = `${OVERLAY_BASE} hidden`
  el.innerHTML = `
    <div class="relative z-10 my-auto flex flex-col items-center px-6">
      <h2 class="club-display mb-2 text-5xl font-black text-[#c24234] sm:text-6xl">GAME OVER</h2>
      <p class="mb-8 text-base font-semibold text-[#dfd1ba]">Missed the gig — the crowd went home.</p>
      <button data-restart class="cursor-pointer rounded-full bg-[#e8a94c] px-10 py-3.5 text-sm font-black uppercase tracking-[0.2em] text-[#140e0a] hover:bg-[#ffd080]">Try Again</button>
    </div>
  `
  document.body.appendChild(el)
  el.querySelector('[data-restart]').addEventListener('click', onRestart)

  return {
    show: () => el.classList.remove('hidden'),
  }
}
