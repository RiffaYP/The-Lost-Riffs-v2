// ---------------------------------------------------------------------------
// Input: keyboard + analog touch state tracker with one-shot consumers
// ---------------------------------------------------------------------------
export function createInput() {
  const state = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    // Touch analog joystick (-1..1; +Y = forward)
    analogX: 0,
    analogY: 0,
    touchSprint: false,
    jumpPressed: false,
    interactPressed: false,
    pausePressed: false,
    toggleHintsPressed: false,
    toggleMutePressed: false,
    cameraLeft: false,
    cameraRight: false,
  }

  const keyMap = {
    KeyW: 'forward',
    ArrowUp: 'forward',
    KeyS: 'backward',
    ArrowDown: 'backward',
    KeyA: 'left',
    KeyD: 'right',
  }

  function onKeyDown(event) {
    if (event.code in keyMap) {
      state[keyMap[event.code]] = true
      event.preventDefault()
    }
    if (event.code === 'ArrowLeft') {
      state.cameraLeft = true
      event.preventDefault()
    }
    if (event.code === 'ArrowRight') {
      state.cameraRight = true
      event.preventDefault()
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      state.sprint = true
    }
    if (event.code === 'Space') {
      if (!event.repeat) state.jumpPressed = true
      event.preventDefault()
    }
    if (event.code === 'KeyE') {
      if (!event.repeat) state.interactPressed = true
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (!event.repeat) state.pausePressed = true
    }
    if (event.code === 'KeyH') {
      if (!event.repeat) state.toggleHintsPressed = true
    }
    if (event.code === 'KeyM') {
      if (!event.repeat) state.toggleMutePressed = true
    }
  }

  function onKeyUp(event) {
    if (event.code in keyMap) state[keyMap[event.code]] = false
    if (event.code === 'ArrowLeft') state.cameraLeft = false
    if (event.code === 'ArrowRight') state.cameraRight = false
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      state.sprint = false
    }
  }

  function onBlur() {
    for (const key of Object.keys(state)) {
      if (typeof state[key] === 'number') state[key] = 0
      else state[key] = false
    }
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)

  function consume(flag) {
    if (!state[flag]) return false
    state[flag] = false
    return true
  }

  return {
    state,
    consumeJump: () => consume('jumpPressed'),
    consumeInteract: () => consume('interactPressed'),
    consumePause: () => consume('pausePressed'),
    consumeToggleHints: () => consume('toggleHintsPressed'),
    consumeToggleMute: () => consume('toggleMutePressed'),
    triggerJump() {
      state.jumpPressed = true
    },
    triggerInteract() {
      state.interactPressed = true
    },
    triggerPause() {
      state.pausePressed = true
    },
    clearMovement() {
      state.forward = false
      state.backward = false
      state.left = false
      state.right = false
      state.sprint = false
      state.analogX = 0
      state.analogY = 0
      state.touchSprint = false
      state.cameraLeft = false
      state.cameraRight = false
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    },
  }
}
