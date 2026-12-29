// ---------------------------------------------------------------------------
// Interactive Stage Mini-Riff (Vintage Fretboard Bar)
// Bottom-docked so the stage, bandmates, guitar, and cheering crowd shine.
// ---------------------------------------------------------------------------
const LANES = [
  { key: 'KeyA', label: 'A' },
  { key: 'KeyS', label: 'S' },
  { key: 'KeyD', label: 'D' },
  { key: 'KeyF', label: 'F' },
]

// Two Final Riff difficulty charts
const CHARTS = {
  normal: {
    label: 'Final Riff',
    travelTime: 1.45,
    perfectWin: 0.12,
    goodWin: 0.28,
    notes: [
      { lane: 0, time: 1.4 },
      { lane: 1, time: 2.3 },
      { lane: 2, time: 3.15 },
      { lane: 0, time: 4.0 },
      { lane: 1, time: 4.85 },
      { lane: 3, time: 5.7 },
      { lane: 2, time: 6.55 },
      { lane: 3, time: 7.45 },
    ],
  },
  rockstar: {
    label: 'Final Riff · Rockstar',
    travelTime: 1.15,
    perfectWin: 0.1,
    goodWin: 0.23,
    notes: [
      { lane: 0, time: 1.2 },
      { lane: 1, time: 1.8 },
      { lane: 2, time: 2.35 },
      { lane: 3, time: 2.9 },
      { lane: 2, time: 3.45 },
      { lane: 1, time: 4.0 },
      { lane: 0, time: 4.55 },
      { lane: 2, time: 5.1 },
      { lane: 1, time: 5.65 },
      { lane: 3, time: 6.2 },
      { lane: 2, time: 6.75 },
      { lane: 0, time: 7.3 },
      { lane: 3, time: 7.85 },
      { lane: 1, time: 8.45 },
    ],
  },
}

export function createRiffMinigame({ onHit, onMiss, onFinish }) {
  const el = document.createElement('div')
  el.className =
    'club-panel fixed bottom-5 left-1/2 z-40 hidden w-[min(560px,calc(100vw-1.5rem))] -translate-x-1/2 rounded-xl px-4 py-3 text-center'
  el.innerHTML = `
    <div class="mb-2 flex items-center justify-between text-[11px]">
      <span data-title class="font-mono font-bold uppercase tracking-[0.22em] text-[#e8a94c]">Final Riff</span>
      <span data-feedback class="font-mono text-xs font-black tracking-wider text-[#ffd080] h-4">HIT A / S / D / F (or Space)</span>
      <button data-skip class="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-[#b8a790] hover:text-[#f4ead8]">Skip (Enter)</button>
    </div>
    <div data-track-area class="relative mx-auto h-28 w-full overflow-hidden rounded-lg border border-[#5a442d] bg-[#140e0a]">
      <div class="pointer-events-none absolute inset-x-0 bottom-4 h-1 bg-[#e8a94c]/80 shadow-[0_0_12px_rgba(232,169,76,0.55)]"></div>
      <div class="grid h-full grid-cols-4">
        ${LANES.map(
          (l, i) => `
          <button data-lane="${i}" class="relative h-full cursor-pointer touch-none border-r border-[#2e2218] last:border-r-0 transition-colors hover:bg-[#e8a94c]/8">
            <span class="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 rounded border border-[#6e563b] bg-[#241a13] px-2 py-px font-mono text-[10px] font-bold text-[#f4ead8]">${l.label}</span>
          </button>`,
        ).join('')}
      </div>
      <div data-notes class="pointer-events-none absolute inset-0"></div>
    </div>
    <div class="mt-2 flex items-center justify-between px-1 font-mono text-[11px] text-[#cbbca6]">
      <span data-progress>0 / 8</span>
      <span data-combo class="text-[#e8a94c] font-bold">Combo: 0</span>
    </div>
  `
  document.body.appendChild(el)

  const titleEl = el.querySelector('[data-title]')
  const feedbackEl = el.querySelector('[data-feedback]')
  const notesWrap = el.querySelector('[data-notes]')
  const progressEl = el.querySelector('[data-progress]')
  const comboEl = el.querySelector('[data-combo]')
  const skipBtn = el.querySelector('[data-skip]')
  const laneButtons = [...el.querySelectorAll('[data-lane]')]

  let active = false
  let activeDiff = 'normal'
  let chart = CHARTS.normal
  let elapsed = 0
  let notes = []
  let hits = 0
  let perfects = 0
  let combo = 0
  let maxCombo = 0
  let feedbackTimer = 0
  let rafId = null
  let lastTs = 0

  function setFeedback(text, color = '#ffd080') {
    feedbackEl.textContent = text
    feedbackEl.style.color = color
    feedbackTimer = 0.6
  }

  function flashLane(lane, good) {
    const btn = laneButtons[lane]
    if (!btn) return
    btn.style.backgroundColor = good ? 'rgba(232,169,76,0.34)' : 'rgba(194,66,52,0.28)'
    setTimeout(() => {
      btn.style.backgroundColor = ''
    }, 140)
  }

  function computeRating() {
    const total = chart.notes.length
    const hitRatio = hits / total
    const perfRatio = perfects / total
    if (hitRatio >= 0.87 && perfRatio >= 0.5) return 'LEGENDARY SET!'
    if (hitRatio >= 0.72) return 'CROWD FAVORITE!'
    if (hitRatio >= 0.5) return 'SOLID GIG!'
    return 'ENCORE READY!'
  }

  function finish() {
    if (!active) return
    active = false
    if (rafId !== null) cancelAnimationFrame(rafId)
    rafId = null
    window.removeEventListener('keydown', onKeyDown)
    el.classList.add('hidden')
    notesWrap.innerHTML = ''
    onFinish?.({
      hits,
      perfects,
      total: chart.notes.length,
      maxCombo,
      rating: computeRating(),
      difficulty: activeDiff,
    })
  }

  function attemptHit(laneIdx, anyLane = false) {
    if (!active) return
    let best = null
    let bestAbs = Infinity
    for (const n of notes) {
      if (n.resolved) continue
      if (!anyLane && n.lane !== laneIdx) continue
      const diff = Math.abs(elapsed - n.time)
      if (diff <= chart.goodWin && diff < bestAbs) {
        bestAbs = diff
        best = n
      }
    }

    if (!best) {
      flashLane(anyLane ? 1 : laneIdx, false)
      return
    }

    best.resolved = true
    best.el.remove()
    const isPerfect = bestAbs <= chart.perfectWin
    hits++
    if (isPerfect) perfects++
    combo++
    if (combo > maxCombo) maxCombo = combo

    flashLane(best.lane, true)
    setFeedback(isPerfect ? 'PERFECT!' : 'ROCK ON!', isPerfect ? '#ffe0a8' : '#e8a94c')
    progressEl.textContent = `${hits} / ${chart.notes.length}`
    comboEl.textContent = `Combo: ${combo}`
    onHit?.(best.lane, isPerfect, combo)
  }

  function onKeyDown(e) {
    if (!active) return
    if (e.code === 'Enter') {
      e.preventDefault()
      finish()
      return
    }
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) attemptHit(0, true)
      return
    }
    const idx = LANES.findIndex((l) => l.key === e.code)
    if (idx !== -1 && !e.repeat) {
      e.preventDefault()
      attemptHit(idx, false)
    }
  }

  laneButtons.forEach((btn, idx) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      attemptHit(idx, false)
    })
  })
  skipBtn.addEventListener('click', () => finish())

  function tick(ts) {
    if (!active) return
    const dt = Math.min((ts - lastTs) / 1000, 0.05)
    lastTs = ts
    elapsed += dt

    if (feedbackTimer > 0) {
      feedbackTimer -= dt
      if (feedbackTimer <= 0) {
        feedbackTimer = 0
        feedbackEl.textContent = 'HIT A / S / D / F (or Space)'
        feedbackEl.style.color = '#b8a790'
      }
    }

    const hitLineY = 84

    for (const n of notes) {
      if (n.resolved) continue
      const timeUntil = n.time - elapsed
      if (timeUntil < -chart.goodWin) {
        n.resolved = true
        n.el.remove()
        combo = 0
        comboEl.textContent = 'Combo: 0'
        setFeedback('MISS', '#c25444')
        onMiss?.(n.lane)
        continue
      }
      const prog = 1 - timeUntil / chart.travelTime
      if (prog < -0.1 || prog > 1.25) {
        n.el.style.opacity = '0'
      } else {
        n.el.style.opacity = '1'
        const y = prog * hitLineY
        n.el.style.transform = `translate(-50%, ${y.toFixed(1)}px)`
      }
    }

    if (elapsed >= chart.notes[chart.notes.length - 1].time + 0.85) {
      finish()
      return
    }
    rafId = requestAnimationFrame(tick)
  }

  function start(difficulty = 'normal') {
    if (active) return
    activeDiff = difficulty === 'rockstar' ? 'rockstar' : 'normal'
    chart = CHARTS[activeDiff]
    active = true
    elapsed = 0
    hits = 0
    perfects = 0
    combo = 0
    maxCombo = 0
    notesWrap.innerHTML = ''
    titleEl.textContent = chart.label
    progressEl.textContent = `0 / ${chart.notes.length}`
    comboEl.textContent = 'Combo: 0'
    setFeedback('GET READY…', '#ffd080')

    notes = chart.notes.map((entry) => {
      const bar = document.createElement('div')
      bar.className =
        'absolute top-0 h-4 w-[18%] rounded-full border border-[#ffe4bd] bg-[#c87932] shadow-[0_0_10px_rgba(232,169,76,0.55)]'
      bar.style.left = `${(entry.lane + 0.5) * 25}%`
      bar.style.opacity = '0'
      notesWrap.appendChild(bar)
      return { ...entry, el: bar, resolved: false }
    })

    el.classList.remove('hidden')
    window.addEventListener('keydown', onKeyDown)
    lastTs = performance.now()
    rafId = requestAnimationFrame(tick)
  }

  return {
    start,
    skip: finish,
    isActive: () => active,
  }
}
