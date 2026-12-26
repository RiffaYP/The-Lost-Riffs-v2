// ---------------------------------------------------------------------------
// Mobile Touch Controls (warm vintage underground club aesthetic)
// - Bottom-left virtual analog joystick with auto-sprint when pushed past 82%
// - Independent right-side touch camera look drag on the canvas
// - Bottom-right JUMP and contextual TALK circular action buttons
// ---------------------------------------------------------------------------
export function detectTouchDevice() {
  if (typeof window === 'undefined') return false
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    Boolean(window.matchMedia?.('(pointer: coarse)')?.matches)
  )
}

export function createTouchControls({ canvas, input, orbitCamera, isEnabled }) {
  const isTouchDevice = detectTouchDevice()
  let enabled = isTouchDevice
  let visible = false

  const root = document.createElement('div')
  root.className = 'pointer-events-none fixed inset-0 z-30 hidden select-none'
  root.innerHTML = `
    <!-- Bottom-left Virtual Analog Joystick -->
    <div data-joy-base
      class="pointer-events-auto fixed bottom-6 left-6 flex h-[120px] w-[120px] touch-none items-center justify-center rounded-full border-2 border-[#e8a94c]/45 bg-[#140e0a]/55 backdrop-blur-sm">
      <div class="h-14 w-14 rounded-full border border-[#e8a94c]/25"></div>
      <div data-joy-knob
        class="absolute h-[52px] w-[52px] rounded-full border-2 border-[#ffe0a8]/80 bg-[#e8a94c]/75 shadow-[0_4px_16px_rgba(0,0,0,0.45)] transition-transform duration-75"></div>
    </div>

    <!-- Bottom-right Action Buttons -->
    <div class="pointer-events-auto fixed right-6 bottom-7 flex items-end gap-3">
      <button data-btn-talk
        class="flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-[#6e563b] bg-[#1a130e]/75 font-mono text-[10px] font-bold uppercase tracking-wider text-[#cbbca6] shadow-lg backdrop-blur-sm transition active:scale-95">
        <span data-talk-label>Talk</span>
      </button>
      <button data-btn-jump
        class="flex h-[74px] w-[74px] touch-none flex-col items-center justify-center rounded-full border-2 border-[#e8a94c]/75 bg-[#2a1d12]/80 font-mono text-[11px] font-black uppercase tracking-wider text-[#ffe0a8] shadow-lg backdrop-blur-sm transition active:scale-95 active:bg-[#e8a94c]/40">
        Jump
      </button>
    </div>
  `
  document.body.appendChild(root)

  const joyBase = root.querySelector('[data-joy-base]')
  const joyKnob = root.querySelector('[data-joy-knob]')
  const talkBtn = root.querySelector('[data-btn-talk]')
  const talkLabel = root.querySelector('[data-talk-label]')
  const jumpBtn = root.querySelector('[data-btn-jump]')

  const MAX_RADIUS = 38
  let joyPointerId = null
  let joyCenterX = 0
  let joyCenterY = 0

  function resetJoystick() {
    joyPointerId = null
    input.state.analogX = 0
    input.state.analogY = 0
    input.state.touchSprint = false
    joyKnob.style.transform = 'translate(0px, 0px)'
  }

  function updateJoystick(clientX, clientY) {
    let dx = clientX - joyCenterX
    let dy = clientY - joyCenterY
    const dist = Math.hypot(dx, dy)
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS
      dy = (dy / dist) * MAX_RADIUS
    }
    const nx = dx / MAX_RADIUS
    const ny = -dy / MAX_RADIUS // screen up = forward (+Y)
    const mag = Math.min(1, Math.hypot(nx, ny))
    input.state.analogX = mag < 0.12 ? 0 : nx
    input.state.analogY = mag < 0.12 ? 0 : ny
    input.state.touchSprint = mag > 0.82
    joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`
  }

  joyBase.addEventListener('pointerdown', (e) => {
    if (!enabled || !visible) return
    e.preventDefault()
    e.stopPropagation()
    joyPointerId = e.pointerId
    joyBase.setPointerCapture?.(e.pointerId)
    const rect = joyBase.getBoundingClientRect()
    joyCenterX = rect.left + rect.width / 2
    joyCenterY = rect.top + rect.height / 2
    updateJoystick(e.clientX, e.clientY)
  })
  joyBase.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return
    e.preventDefault()
    updateJoystick(e.clientX, e.clientY)
  })
  const endJoy = (e) => {
    if (e.pointerId === joyPointerId) resetJoystick()
  }
  joyBase.addEventListener('pointerup', endJoy)
  joyBase.addEventListener('pointercancel', endJoy)
  joyBase.addEventListener('lostpointercapture', endJoy)

  // --- Action buttons ---
  jumpBtn.addEventListener('pointerdown', (e) => {
    if (!enabled || !visible) return
    e.preventDefault()
    e.stopPropagation()
    input.triggerJump()
  })
  talkBtn.addEventListener('pointerdown', (e) => {
    if (!enabled || !visible) return
    e.preventDefault()
    e.stopPropagation()
    input.triggerInteract()
  })

  // --- Right-half canvas touch camera look ---
  let lookPointerId = null
  let lastLookX = 0
  let lastLookY = 0

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return
    if (!enabled || !isEnabled()) return
    if (lookPointerId !== null) return
    // Left half reserved for joystick, right half for camera orbit
    if (e.clientX < window.innerWidth * 0.42) return
    lookPointerId = e.pointerId
    lastLookX = e.clientX
    lastLookY = e.clientY
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookPointerId) return
    if (!enabled || !isEnabled()) {
      lookPointerId = null
      return
    }
    const dx = e.clientX - lastLookX
    const dy = e.clientY - lastLookY
    lastLookX = e.clientX
    lastLookY = e.clientY
    if (dx !== 0 || dy !== 0) {
      orbitCamera.addMouseDelta(dx * 1.4, dy * 1.2)
    }
  })
  const endLook = (e) => {
    if (e.pointerId === lookPointerId) lookPointerId = null
  }
  canvas.addEventListener('pointerup', endLook)
  canvas.addEventListener('pointercancel', endLook)

  function syncDom() {
    const show = enabled && visible
    root.classList.toggle('hidden', !show)
    if (!show) {
      resetJoystick()
      lookPointerId = null
    }
  }

  return {
    isTouchDevice,
    isEnabled: () => enabled,
    setEnabled(val) {
      enabled = Boolean(val)
      syncDom()
    },
    setVisible(val) {
      visible = Boolean(val)
      syncDom()
    },
    setInteractHighlight(active, label = 'Talk') {
      talkLabel.textContent = active ? label : 'Talk'
      talkBtn.className = active
        ? 'flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-[#ffe0a8] bg-[#e8a94c]/90 font-mono text-[10px] font-black uppercase tracking-wider text-[#140e0a] shadow-[0_0_18px_rgba(232,169,76,0.55)] transition active:scale-95'
        : 'flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-[#6e563b] bg-[#1a130e]/75 font-mono text-[10px] font-bold uppercase tracking-wider text-[#cbbca6] shadow-lg backdrop-blur-sm transition active:scale-95'
    },
  }
}
