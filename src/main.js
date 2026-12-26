import * as THREE from 'three'
import { CONFIG, getZoneAt, isOnStageDeck } from './config.js'
import { createRenderer, createWorld } from './world.js'
import { createBoundaries } from './boundaries.js'
import {
  createPlayerRoot,
  PlayerController,
  ThirdPersonCamera,
  createMouseLook,
  loadPlayerCharacter,
  PlayerAnimator,
} from './player.js'
import { createCollectibles, checkPickups } from './collectibles.js'
import { createNPCs } from './npc.js'
import { createStageAudio } from './audio.js'
import { createSfx } from './sfx.js'
import { createInput } from './input.js'
import {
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
  let qualityKey = 'high'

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
  const boundaries = createBoundaries({
    wallBoxes: world.wallBoxes,
    solidBoxes: world.solidBoxes,
    ramps: world.ramps,
  })

  // --- Player root (Green Room spawn facing -X out the doorway) ------------
  const player = createPlayerRoot(scene, CONFIG.player.startPosition, CONFIG.player.startYaw)
  const input = createInput()

  // --- Audio & procedural rock SFX -----------------------------------------
  const stageAudio = createStageAudio(camera, scene)
  const sfx = createSfx(stageAudio.listener.context)
  let muted = false

  // --- Collectibles & NPCs -------------------------------------------------
  const collectibles = createCollectibles(scene)
  const items = collectibles.items
  const npcSystem = createNPCs(scene, items.length)
  boundaries.addDynamicBox(npcSystem.gateBox)
  npcSystem.whenReady().then((loaded) => {
    const ok = loaded.filter((n) => n.modelLoaded).length
    console.log(`[npc] loaded ${ok}/${loaded.length} rigged NPC models`)
  })

  // --- Controller & indoor wall-safe camera --------------------------------
  const controller = new PlayerController(player, input, camera, [
    (pos) => npcSystem.resolveCollision(pos),
  ])
  controller.walls = boundaries
  controller.onFootstep = (sprinting) => sfx.playFootstep(sprinting)
  controller.onJump = () => sfx.playJump()
  controller.onLand = (intensity) => sfx.playLand(intensity)

  const followCamera = new ThirdPersonCamera(camera, player, boundaries)
  followCamera.setMode('menu')
  controller.orbitCamera = followCamera

  // --- UI ------------------------------------------------------------------
  const zoneHud = createZoneHud()
  const timerUI = createTimerUI()
  const controlsHint = createControlsHint()
  const inventoryUI = createInventoryUI()
  const minimap = createMinimap()
  const interactionUI = createInteractionUI()

  // --- Game state ----------------------------------------------------------
  // 'menu' | 'playing' | 'paused' | 'climax' | 'won' | 'over'
  let gameState = 'menu'
  let timeRemaining = CONFIG.timer.totalSeconds
  let activeNpc = null
  let dialogueNpc = null
  let climaxTimer = 0
  let climaxFactor = 0
  let mouseLook = null

  const restart = () => window.location.reload()
  const gearCount = () => items.filter((i) => i.collected).length

  function applyQuality(q) {
    qualityKey = q
    world.applyQuality(q, renderer)
    startScreen.setQualityActive(q)
    pauseMenu.setQualityActive(q)
  }

  function toggleMute() {
    muted = !muted
    stageAudio.setMuted(muted)
    sfx.setMuted(muted)
    controlsHint.setMuted(muted)
    pauseMenu.setMuted(muted)
  }

  controlsHint.onMuteClick(toggleMute)
  controlsHint.onToggleClick(() => controlsHint.toggle())

  // --- Start / Pause / Win / Game Over screens -----------------------------
  const startScreen = createStartScreen({
    initialQuality: qualityKey,
    onQualityChange: applyQuality,
    onStart: async () => {
      gameState = 'playing'
      startScreen.hide()
      followCamera.setMode('follow')
      timerUI.render(timeRemaining)
      await stageAudio.unlock()
    },
  })

  const pauseMenu = createPauseMenu({
    initialQuality: qualityKey,
    onResume: () => resume(),
    onRestart: restart,
    onQualityChange: applyQuality,
    onMuteToggle: toggleMute,
  })

  const winScreen = createWinScreen({ onRestart: restart })
  const gameOverScreen = createGameOverScreen({ onRestart: restart })

  // --- Load rigged player character & retarget Mixamo clips ----------------
  let playerAnimator = null
  loadPlayerCharacter(scene, player, (frac, label) => {
    startScreen.setProgress(frac, label)
  })
    .then(({ mixer, actions, clipsLoaded }) => {
      playerAnimator = new PlayerAnimator(mixer, actions)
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
    () => gameState === 'playing',
    () => {
      if (gameState === 'playing') pause()
    },
  )

  function pause() {
    if (gameState !== 'playing') return
    gameState = 'paused'
    input.clearMovement()
    stageAudio.setPaused(true)
    mouseLook?.release()
    pauseMenu.show()
  }

  function resume() {
    if (gameState !== 'paused') return
    gameState = 'playing'
    input.clearMovement()
    stageAudio.setPaused(false)
    pauseMenu.hide()
    timer.update(performance.now())
    timer.getDelta()
  }

  function triggerGameOver() {
    if (gameState === 'over') return
    gameState = 'over'
    input.clearMovement()
    stageAudio.setPaused(true)
    interactionUI.hideDialogue()
    interactionUI.setPrompt(false)
    mouseLook?.release()
    gameOverScreen.show()
  }

  function startClimax() {
    if (gameState === 'climax' || gameState === 'won') return
    gameState = 'climax'
    climaxTimer = 0
    input.clearMovement()
    interactionUI.hideDialogue()
    interactionUI.setPrompt(false)
    mouseLook?.release()
    stageAudio.setClimaxVolume()
    sfx.playWinRiff()
    followCamera.setMode('climax', player.position.clone())
    inventoryUI.notify("SHOWTIME! Let's rock!", 3000)
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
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
      if (gameState === 'playing') pause()
      else if (gameState === 'paused') resume()
    }
    if (input.consumeToggleHints()) controlsHint.toggle()
    if (input.consumeToggleMute()) toggleMute()

    const interactNow = input.consumeInteract()

    if (gameState === 'playing') {
      // Keyboard camera look fallback
      const yawInput = Number(input.state.cameraLeft) - Number(input.state.cameraRight)
      if (yawInput !== 0) followCamera.addYaw(yawInput * CONFIG.camera.keyboardYawSpeed * dt)

      simulate(dt, interactNow)
      timeRemaining = Math.max(0, timeRemaining - dt)
      timerUI.render(timeRemaining)
      if (timeRemaining === 0) triggerGameOver()
    } else if (gameState === 'climax') {
      climaxTimer += dt
      climaxFactor = Math.min(1, climaxTimer / 1.2)
      followCamera.update(dt)
      if (playerAnimator) {
        playerAnimator.update({ moving: false, sprinting: false, speed: 0, grounded: true, justJumped: false })
        playerAnimator.tick(dt)
      }
      if (climaxTimer >= 2.8) {
        gameState = 'won'
        winScreen.show(timeRemaining)
      }
    } else if (gameState === 'menu') {
      followCamera.update(dt)
      if (playerAnimator) playerAnimator.tick(dt)
    }

    npcSystem.update(elapsed, dt, player.position)
    collectibles.animate(elapsed, dt)
    world.update(elapsed, dt, climaxFactor)
    minimap.render(elapsed, player.position, player.rotation.y, items, npcSystem.npcs)

    renderer.render(scene, camera)
  }

  function simulate(dt, interactNow) {
    npcSystem.updateColliders(gearCount())
    controller.update(dt)
    followCamera.update(dt)

    if (playerAnimator) {
      const speed = Math.hypot(controller.velocity.x, controller.velocity.z)
      playerAnimator.update({
        moving: speed > 0.15,
        sprinting: input.state.sprint && speed > CONFIG.movement.walkSpeed * 0.5,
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

    // Collectibles pickup
    const picked = checkPickups(items, player.position)
    if (picked.length > 0) {
      for (const item of picked) {
        item.collected = true
        collectibles.disposeItem(item)
      }
      const newCount = gearCount()
      inventoryUI.setCollected(items)
      sfx.playPickup(Math.max(0, newCount - 1))

      if (newCount === items.length) {
        inventoryUI.notify('All gear found! Head to Jason at the stage gate!', 4500)
      } else {
        inventoryUI.notify(`Picked up: ${picked.map((p) => p.label).join(', ')}`, 2400)
      }
    }

    // NPC interaction
    activeNpc = npcSystem.getNearest(player.position)

    if (dialogueNpc && interactionUI.isDialogueOpen()) {
      const dx = player.position.x - dialogueNpc.mesh.position.x
      const dz = player.position.z - dialogueNpc.mesh.position.z
      if (dx * dx + dz * dz > CONFIG.npc.dialogueRadius * CONFIG.npc.dialogueRadius) {
        interactionUI.hideDialogue()
        dialogueNpc = null
      }
    }

    interactionUI.setPrompt(
      activeNpc !== null && !interactionUI.isDialogueOpen(),
      activeNpc ? `Talk to ${activeNpc.name}` : 'Talk',
    )

    if (interactNow) {
      if (interactionUI.isDialogueOpen()) {
        interactionUI.hideDialogue()
        dialogueNpc = null
      } else if (activeNpc) {
        sfx.playDialogue()
        npcSystem.triggerTalk(activeNpc)
        const line = activeNpc.getDialogue(items)
        interactionUI.showDialogue(activeNpc.name, activeNpc.role, line)
        dialogueNpc = activeNpc

        if (activeNpc.id === 'jason' && gearCount() >= items.length && !activeNpc.hasSteppedAside) {
          npcSystem.stepAside(activeNpc, 3.55)
          world.setGateOpen(true)
          sfx.playGateOpen()
        }
      }
    }

    // Win trigger: all gear collected AND physically standing on the stage deck
    if (gearCount() >= items.length && isOnStageDeck(player.position)) {
      startClimax()
    }
  }

  timerUI.render(timeRemaining)
  inventoryUI.setCollected(items)
  animate()

  window.game = {
    scene,
    camera,
    renderer,
    world,
    boundaries,
    player,
    controller,
    followCamera,
    collectibles,
    npcSystem,
    stageAudio,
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
