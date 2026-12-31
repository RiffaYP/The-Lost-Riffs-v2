import * as THREE from 'three'
import { CONFIG, getZoneAt, isOnStageDeck } from './config.js'
import { createRenderer, createWorld } from './world.js'
import { createPostFX } from './postfx.js'
import { createBoundaries } from './boundaries.js'
import {
  createPlayerRoot,
  PlayerController,
  ThirdPersonCamera,
  createMouseLook,
  loadPlayerCharacter,
  PlayerAnimator,
  createEquippedGuitar,
  createStagePerformance,
} from './player.js'
import { createCollectibles, checkPickups, buildGuitarMesh } from './collectibles.js'
import { createNPCs } from './npc.js'
import { createCrowd } from './crowd.js'
import { createRiffMinigame } from './climax.js'
import { createPuzzles } from './puzzles.js'
import { createAudioSystem } from './audio.js'
import { createInput } from './input.js'
import { createTouchControls, detectTouchDevice } from './touch.js'
import { loadRecords, saveRun, buildShareText } from './records.js'
import {
  createVignetteOverlay,
  createIntroOverlay,
  createZoneHud,
  createTimerUI,
  createControlsHint,
  createInventoryUI,
  createMinimap,
  createInteractionUI,
  createStartScreen,
  createPauseMenu,
  createWinScreen,
  createGameOverScreen,
} from './ui.js'
import './style.css'

// ---------------------------------------------------------------------------
// THE LOST RIFFS v2 — Underground Club ("The Basement")
// ---------------------------------------------------------------------------
function main() {
  const container = document.querySelector('#app')
  const isTouch = detectTouchDevice()
  let qualityKey = isTouch
    ? (navigator.deviceMemory && navigator.deviceMemory <= 4 ? 'low' : 'medium')
    : 'high'

  // --- Core Three.js setup -------------------------------------------------
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(
    CONFIG.camera.fov,
    window.innerWidth / window.innerHeight,
    0.1,
    180,
  )
  const renderer = createRenderer(container, qualityKey)
  const world = createWorld(scene, qualityKey)
  const postfx = createPostFX(renderer, scene, camera, qualityKey)
  const boundaries = createBoundaries({
    wallBoxes: world.wallBoxes,
    solidBoxes: world.solidBoxes,
    ramps: world.ramps,
  })

  // --- Player root (Green Room spawn facing -X out the doorway) ------------
  const player = createPlayerRoot(scene, CONFIG.player.startPosition, CONFIG.player.startYaw)
  const input = createInput()
  const audio = createAudioSystem(camera, scene)

  // --- Collectibles, NPCs & Living Crowd -----------------------------------
  const collectibles = createCollectibles(scene)
  const items = collectibles.items
  const npcSystem = createNPCs(scene, items.length)
  boundaries.addDynamicBox(npcSystem.gateBox)
  npcSystem.whenReady().then((loaded) => {
    const ok = loaded.filter((n) => n.modelLoaded).length
    console.log(`[npc] loaded ${ok}/${loaded.length} rigged NPC models`)
  })
  const crowd = createCrowd(scene, qualityKey)

  // --- Controller & indoor wall-safe camera --------------------------------
  const controller = new PlayerController(player, input, camera, [
    (pos) => npcSystem.resolveCollision(pos),
    (pos) => crowd.resolveCollision(pos),
  ])
  controller.walls = boundaries
  controller.onFootstep = (sprinting) => audio.playFootstep(sprinting)
  controller.onLand = (intensity) => audio.playLand(intensity)

  const followCamera = new ThirdPersonCamera(camera, player, boundaries)
  followCamera.setMode('menu')
  controller.orbitCamera = followCamera

  // --- UI ------------------------------------------------------------------
  createVignetteOverlay()
  const zoneHud = createZoneHud()
  const timerUI = createTimerUI()
  const controlsHint = createControlsHint({ initialMuted: audio.getSettings().muted })
  const inventoryUI = createInventoryUI()
  const minimap = createMinimap()
  const interactionUI = createInteractionUI()

  // --- Game state ----------------------------------------------------------
  // 'menu' | 'intro' | 'playing' | 'paused' | 'riff' | 'climax' | 'won' | 'over'
  let gameState = 'menu'
  let timeRemaining = CONFIG.timer.totalSeconds
  let activeNpc = null
  let dialogueNpc = null
  let climaxTimer = 0
  let climaxFactor = 0
  let crowdEnergy = 0
  let beatKick = 0
  let strumPulse = 0
  let lastRiffResult = null
  let lastElapsedSeconds = 0
  let shuffleGear = false
  let riffDifficulty = 'normal'
  let savedRecords = loadRecords()
  let hasGuitar = false
  let pausedAtMs = 0
  let equippedGuitar = null
  let stagePerformance = null
  let mouseLook = null

  const restart = () => window.location.reload()
  const gearCount = () => items.filter((i) => i.collected).length

  // --- Touch Controls (auto-enabled on mobile/tablet, toggleable in Pause) -
  const touchControls = createTouchControls({
    canvas: renderer.domElement,
    input,
    orbitCamera: followCamera,
    isEnabled: () => gameState === 'playing' && !puzzles.isOpen(),
  })
  let touchEnabled = touchControls.isTouchDevice

  controlsHint.setTouchLayout(touchEnabled)
  minimap.setTouchLayout(touchEnabled)

  function syncHudVisibility() {
    const showHud = gameState === 'playing' || gameState === 'paused'
    zoneHud.setVisible(showHud)
    timerUI.setVisible(showHud)
    controlsHint.setVisible(showHud)
    inventoryUI.setVisible(showHud)
    minimap.setVisible(showHud)
    touchControls.setVisible(gameState === 'playing' && !puzzles.isOpen())
  }

  function applyQuality(q) {
    qualityKey = q
    world.applyQuality(q, renderer)
    postfx.applyQuality(q)
    crowd.applyQuality(q)
    startScreen.setQualityActive(q)
    pauseMenu.setQualityActive(q)
  }

  function toggleTouchControls() {
    touchEnabled = !touchEnabled
    touchControls.setEnabled(touchEnabled)
    controlsHint.setTouchLayout(touchEnabled)
    minimap.setTouchLayout(touchEnabled)
    pauseMenu.setTouchEnabled(touchEnabled)
    syncHudVisibility()
  }

  function toggleMute() {
    const m = audio.toggleMute()
    controlsHint.setMuted(m)
    pauseMenu.setMuted(m)
  }

  controlsHint.onMuteClick(toggleMute)
  controlsHint.onToggleClick(() => controlsHint.toggle())
  controlsHint.onPauseClick(() => pause())

  // --- Intro fly-through overlay & skip listener ---------------------------
  function onIntroKey(e) {
    if (gameState !== 'intro') return
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault()
      followCamera.skipIntro()
    }
  }

  function finishIntro() {
    if (gameState !== 'intro') return
    window.removeEventListener('keydown', onIntroKey)
    introOverlay.hide()
    gameState = 'playing'
    input.clearMovement()
    input.consumeJump()
    input.consumeInteract()
    input.consumePause()
    timerUI.render(timeRemaining)
    syncHudVisibility()
    timer.update(performance.now())
    timer.getDelta()
  }

  const introOverlay = createIntroOverlay({
    onSkip: () => followCamera.skipIntro(),
  })

  // --- Interactive Per-Gear Puzzles (Padlock, Setlist Clue, FOH Unplug) ----
  const SETLIST_POS = new THREE.Vector3(17.1, 0, 2.2)

  function collectGearItem(item, noteMsg) {
    if (!item || item.collected) return
    item.locked = false
    item.collected = true
    if (item.id === 'guitar') {
      hasGuitar = true
      equippedGuitar?.setEquipped(true)
      equippedGuitar?.setMode('back')
    }
    collectibles.disposeItem(item)
    const newCount = gearCount()
    inventoryUI.setCollected(items)
    audio.playPickup(Math.max(0, newCount - 1))
    if (newCount === items.length) {
      inventoryUI.notify('All gear found! Head to Jason at the stage gate!', 4500)
    } else {
      inventoryUI.notify(noteMsg ?? `Picked up: ${item.label}`, 2400)
    }
  }

  function openPuzzle(openFn) {
    input.clearMovement()
    controller.velocity.set(0, 0, 0)
    controller.jumpBufferTimer = 0
    mouseLook?.release()
    openFn()
    syncHudVisibility()
  }

  const puzzles = createPuzzles({
    onGuitarUnlock: () => {
      const g = items.find((i) => i.id === 'guitar')
      collectGearItem(g, 'Unlocked Guitar Case!')
    },
    onInterfaceUnlock: () => {
      const iface = items.find((i) => i.id === 'interface')
      collectGearItem(iface, 'Safely unplugged Audio Interface!')
    },
    onClose: () => {
      input.clearMovement()
      input.consumeInteract()
      input.consumePause()
      input.consumeJump()
      syncHudVisibility()
    },
  })

  // --- Start / Pause / Win / Game Over screens -----------------------------
  const startScreen = createStartScreen({
    initialQuality: qualityKey,
    records: savedRecords,
    onQualityChange: applyQuality,
    onStart: (opts = {}) => {
      if (gameState !== 'menu') return
      shuffleGear = Boolean(opts.shuffleGear)
      riffDifficulty = opts.riffDifficulty === 'rockstar' ? 'rockstar' : 'normal'
      collectibles.applyLayout(shuffleGear)
      audio.unlock()
      gameState = 'intro'
      startScreen.hide()
      syncHudVisibility()
      introOverlay.show()
      window.addEventListener('keydown', onIntroKey)
      followCamera.startIntro(finishIntro)
    },
  })

  const pauseMenu = createPauseMenu({
    initialQuality: qualityKey,
    initialTouch: touchEnabled,
    initialAudio: audio.getSettings(),
    onResume: () => resume(),
    onRestart: restart,
    onQualityChange: applyQuality,
    onTouchToggle: toggleTouchControls,
    onVolumeChange: (patch) => audio.setVolumes(patch),
    onMuteToggle: toggleMute,
    onCustomTrack: (file) => audio.loadCustomTrack(file),
  })

  async function copyResultToClipboard() {
    const text = buildShareText({
      elapsedSeconds: lastElapsedSeconds,
      remainingSeconds: timeRemaining,
      riffResult: lastRiffResult,
      shuffled: shuffleGear,
    })
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return true
      }
    } catch {
      // fall through to textarea fallback
    }
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.focus()
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }

  const winScreen = createWinScreen({ onRestart: restart, onCopyResult: copyResultToClipboard })
  const gameOverScreen = createGameOverScreen({ onRestart: restart })

  // --- Load rigged player character & retarget Mixamo clips ----------------
  let playerAnimator = null
  loadPlayerCharacter(scene, player, (frac, label) => {
    startScreen.setProgress(frac, label)
  })
    .then(({ mixer, actions, clipsLoaded, chestBone, bones }) => {
      playerAnimator = new PlayerAnimator(mixer, actions)
      equippedGuitar = createEquippedGuitar(chestBone, buildGuitarMesh())
      stagePerformance = createStagePerformance(bones)
      if (hasGuitar) {
        equippedGuitar.setEquipped(true)
        if (gameState === 'riff' || gameState === 'climax' || gameState === 'won') {
          equippedGuitar.setMode('front')
        }
      }
      console.log(`[player] ready with ${clipsLoaded}/4 clips`)
    })
    .catch((err) => {
      console.error('[player] failed to load model:', err)
      startScreen.setProgress(1, 'Ready (character fallback)')
    })

  // --- Mouse look ----------------------------------------------------------
  mouseLook = createMouseLook(
    renderer.domElement,
    followCamera,
    () => gameState === 'playing' && !puzzles.isOpen(),
    () => {
      if (gameState === 'playing' && !puzzles.isOpen()) pause()
    },
  )

  function pause() {
    if (gameState !== 'playing') return
    gameState = 'paused'
    pausedAtMs = performance.now()
    input.consumePause()
    input.clearMovement()
    controller.velocity.set(0, 0, 0)
    audio.setPaused(true)
    mouseLook?.release()
    pauseMenu.show()
    syncHudVisibility()
  }

  function resume() {
    if (gameState !== 'paused') return
    gameState = 'playing'
    input.clearMovement()
    audio.setPaused(false)
    pauseMenu.hide()
    syncHudVisibility()
    timer.update(performance.now())
    timer.getDelta()
  }

  function triggerGameOver() {
    if (gameState === 'over') return
    gameState = 'over'
    input.clearMovement()
    puzzles.close()
    audio.setPaused(true)
    interactionUI.hideDialogue()
    interactionUI.setPrompt(false)
    mouseLook?.release()
    syncHudVisibility()
    gameOverScreen.show()
  }

  const riffMinigame = createRiffMinigame({
    onHit: (lane, isPerfect) => {
      audio.playRiffHit(lane, isPerfect)
      beatKick = 1.0
      strumPulse = 1.0
      climaxFactor = Math.min(1, climaxFactor + (isPerfect ? 0.16 : 0.08))
      followCamera.triggerPunch(isPerfect ? 0.28 : 0.16)
    },
    onMiss: () => {},
    onFinish: (result) => {
      lastRiffResult = result
      startClimax()
    },
  })

  function startRiff() {
    if (gameState === 'riff' || gameState === 'climax' || gameState === 'won') return
    gameState = 'riff'
    input.clearMovement()
    puzzles.close()
    controller.velocity.set(0, 0, 0)
    interactionUI.hideDialogue()
    interactionUI.setPrompt(false)
    mouseLook?.release()

    // Position player center-stage beside the vocal mic facing the crowd (-Z)
    player.position.set(0.55, CONFIG.stage.height, 12.1)
    player.rotation.y = Math.PI
    if (equippedGuitar) {
      equippedGuitar.setEquipped(true)
      equippedGuitar.setMode('front')
    }
    hasGuitar = true
    climaxFactor = 0.45
    audio.setClimaxMode(true)
    followCamera.setMode('riff', new THREE.Vector3(0.55, CONFIG.stage.height, 12.1))
    syncHudVisibility()
    inventoryUI.notify(riffDifficulty === 'rockstar' ? 'ROCKSTAR FINAL RIFF!' : 'HIT THE FINAL RIFF!', 2400)
    riffMinigame.start(riffDifficulty)
  }

  function startClimax() {
    if (gameState === 'climax' || gameState === 'won') return
    gameState = 'climax'
    climaxTimer = 0
    input.clearMovement()
    interactionUI.hideDialogue()
    interactionUI.setPrompt(false)
    mouseLook?.release()
    audio.setClimaxMode(true)
    audio.playApplause()
    beatKick = 1.0
    world.triggerFlyers()
    followCamera.setMode('climax', player.position.clone())
    syncHudVisibility()
    inventoryUI.notify("SHOWTIME! Let's rock!", 2600)
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    postfx.resize(window.innerWidth, window.innerHeight)
  })

  // --- Animation loop ------------------------------------------------------
  const timer = new THREE.Timer()
  let elapsed = 0

  function animate(timestamp) {
    requestAnimationFrame(animate)

    timer.update(timestamp)
    const dt = Math.min(timer.getDelta(), 0.05)
    elapsed += dt

    if (input.consumePause()) {
      if (puzzles.isOpen()) {
        puzzles.close()
      } else if (gameState === 'playing' && interactionUI.isDialogueOpen()) {
        interactionUI.hideDialogue()
        dialogueNpc = null
      } else if (gameState === 'playing') {
        pause()
      } else if (gameState === 'paused' && performance.now() - pausedAtMs > 180) {
        resume()
      }
    }
    if (input.consumeToggleHints()) controlsHint.toggle()
    if (input.consumeToggleMute()) toggleMute()

    const interactNow = input.consumeInteract()

    if (gameState === 'playing') {
      // Keyboard camera look fallback
      if (!puzzles.isOpen()) {
        const yawInput = Number(input.state.cameraLeft) - Number(input.state.cameraRight)
        if (yawInput !== 0) followCamera.addYaw(yawInput * CONFIG.camera.keyboardYawSpeed * dt)
      }

      simulate(dt, interactNow)
      timeRemaining = Math.max(0, timeRemaining - dt)
      timerUI.render(timeRemaining)
      if (timeRemaining === 0) triggerGameOver()
    } else if (gameState === 'intro') {
      followCamera.update(dt)
      if (playerAnimator) playerAnimator.tick(dt)
    } else if (gameState === 'riff') {
      crowdEnergy = THREE.MathUtils.lerp(crowdEnergy, 0.72, 1 - Math.exp(-3 * dt))
      followCamera.update(dt)
      if (playerAnimator) {
        playerAnimator.update({ moving: false, sprinting: false, speed: 0, grounded: true, justJumped: false })
        playerAnimator.tick(dt)
      }
      stagePerformance?.update(elapsed, dt, true, strumPulse)
    } else if (gameState === 'climax') {
      climaxTimer += dt
      climaxFactor = Math.min(1, 0.55 + climaxTimer / 1.5)
      crowdEnergy = THREE.MathUtils.lerp(crowdEnergy, 1.0, 1 - Math.exp(-3.5 * dt))
      followCamera.update(dt)
      if (playerAnimator) {
        playerAnimator.update({ moving: false, sprinting: false, speed: 0, grounded: true, justJumped: false })
        playerAnimator.tick(dt)
      }
      stagePerformance?.update(elapsed, dt, true, strumPulse)
      if (climaxTimer >= 2.4) {
        gameState = 'won'
        lastElapsedSeconds = Math.max(1, Math.round(CONFIG.timer.totalSeconds - timeRemaining))
        const saved = saveRun({ elapsedSeconds: lastElapsedSeconds, riffResult: lastRiffResult })
        savedRecords = saved.records
        syncHudVisibility()
        winScreen.show({
          remaining: timeRemaining,
          elapsedSeconds: lastElapsedSeconds,
          riffResult: lastRiffResult,
          shuffled: shuffleGear,
          ...saved,
        })
      }
    } else if (gameState === 'menu') {
      followCamera.update(dt)
      if (playerAnimator) playerAnimator.tick(dt)
    }

    if (gameState !== 'paused') {
      beatKick = Math.max(0, beatKick - dt * 3.4)
      strumPulse = Math.max(0, strumPulse - dt * 2.8)
      if (gameState !== 'riff' && gameState !== 'climax') {
        stagePerformance?.update(elapsed, dt, false, 0)
      }
      equippedGuitar?.update(dt, strumPulse)
      crowd.update(elapsed, dt, crowdEnergy, beatKick)
      npcSystem.update(elapsed, dt, player.position)
      collectibles.animate(elapsed, dt)
      world.update(elapsed, dt, climaxFactor)
      minimap.render(elapsed, player.position, player.rotation.y, items, npcSystem.npcs)
    }

    postfx.render(climaxFactor)
  }

  function simulate(dt, interactNow) {
    if (puzzles.isOpen()) {
      input.clearMovement()
      interactionUI.setPrompt(false)
      touchControls.setInteractHighlight(false)
      followCamera.setMovementFeel(0, false, controller.onGround)
      followCamera.update(dt)
      if (playerAnimator) {
        playerAnimator.update({ moving: false, sprinting: false, speed: 0, grounded: controller.onGround, justJumped: false })
        playerAnimator.tick(dt)
      }
      return
    }

    npcSystem.updateColliders(gearCount())
    controller.update(dt)
    const speed = Math.hypot(controller.velocity.x, controller.velocity.z)
    const sprinting = Boolean(input.state.sprint || input.state.touchSprint) && speed > CONFIG.movement.walkSpeed * 0.5
    followCamera.setMovementFeel(speed, sprinting, controller.onGround)
    followCamera.update(dt)

    if (playerAnimator) {
      playerAnimator.update({
        moving: speed > 0.15,
        sprinting,
        speed,
        grounded: controller.onGround,
        justJumped: controller.justJumped,
      })
      playerAnimator.tick(dt)
    }
    controller.justJumped = false

    // Zone & objective HUD
    const zone = getZoneAt(player.position.x, player.position.z)
    zoneHud.setZone(zone.label)

    const found = gearCount()
    if (found < items.length) {
      zoneHud.setObjective(`Find lost gear (${found}/${items.length}) — check floorplan`)
    } else if (!npcSystem.npcs.find((n) => n.id === 'jason').hasSteppedAside) {
      zoneHud.setObjective('Talk to Jason at the stage gate!')
    } else {
      zoneHud.setObjective('Walk onto the Main Stage!')
    }

    // Collectibles pickup (skips locked gear until solved)
    const picked = checkPickups(items, player.position)
    if (picked.length > 0) {
      for (const item of picked) {
        collectGearItem(item)
      }
    }

    // Contextual interaction priority: Locked Gear -> Setlist Clue -> NPC
    const nearLocked = collectibles.getNearestLocked(player.position, 2.4)
    const setlistDx = player.position.x - SETLIST_POS.x
    const setlistDz = player.position.z - SETLIST_POS.z
    const nearSetlist = setlistDx * setlistDx + setlistDz * setlistDz <= 2.5 * 2.5
    activeNpc = npcSystem.getNearest(player.position)

    if (dialogueNpc && interactionUI.isDialogueOpen()) {
      const dx = player.position.x - dialogueNpc.mesh.position.x
      const dz = player.position.z - dialogueNpc.mesh.position.z
      if (dx * dx + dz * dz > CONFIG.npc.dialogueRadius * CONFIG.npc.dialogueRadius) {
        interactionUI.hideDialogue()
        dialogueNpc = null
      }
    }

    let promptLabel = ''
    if (!interactionUI.isDialogueOpen()) {
      if (nearLocked) {
        promptLabel = nearLocked.lockType === 'case' ? 'Unlock Guitar Case' : 'Unplug Audio Interface'
      } else if (nearSetlist) {
        promptLabel = 'Read Setlist Note'
      } else if (activeNpc) {
        promptLabel = `Talk to ${activeNpc.name}`
      }
    }

    interactionUI.setPrompt(promptLabel.length > 0, promptLabel)
    touchControls.setInteractHighlight(
      promptLabel.length > 0 || interactionUI.isDialogueOpen(),
      interactionUI.isDialogueOpen() ? 'Close' : nearLocked ? 'Open' : nearSetlist ? 'Read' : 'Talk',
    )

    if (interactNow) {
      if (interactionUI.isDialogueOpen()) {
        interactionUI.hideDialogue()
        dialogueNpc = null
      } else if (nearLocked) {
        openPuzzle(() => (nearLocked.lockType === 'case' ? puzzles.openGuitarPadlock() : puzzles.openFohSwitchboard()))
      } else if (nearSetlist) {
        openPuzzle(() => puzzles.openSetlistClue())
      } else if (activeNpc) {
        npcSystem.triggerTalk(activeNpc)
        const jasonSteppedAside = Boolean(npcSystem.npcs.find((n) => n.id === 'jason')?.hasSteppedAside)
        const line = activeNpc.getDialogue(items, { jasonSteppedAside })
        interactionUI.showDialogue(activeNpc.name, activeNpc.role, line)
        dialogueNpc = activeNpc

        if (activeNpc.id === 'jason' && gearCount() >= items.length && !activeNpc.hasSteppedAside) {
          npcSystem.stepAside(activeNpc, 3.55)
          world.setGateOpen(true)
        }
      }
    }

    // Win trigger: all gear collected AND physically standing on the stage deck
    if (gearCount() >= items.length && isOnStageDeck(player.position)) {
      startRiff()
    }
  }

  timerUI.render(timeRemaining)
  inventoryUI.setCollected(items)
  syncHudVisibility()
  animate()

  window.game = {
    scene,
    camera,
    renderer,
    postfx,
    world,
    boundaries,
    player,
    controller,
    followCamera,
    collectibles,
    puzzles,
    npcSystem,
    crowd,
    audio,
    startRiff,
    get state() {
      return gameState
    },
    get quality() {
      return qualityKey
    },
    applyQuality,
    gearCount,
  }
}

main()
