import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { CONFIG } from './config.js'
import { dampAngle, smoothstep } from './utils.js'

// ---------------------------------------------------------------------------
// Player physics root
// Default orientation convention: 0 = +Z, PI = -Z.
// ---------------------------------------------------------------------------
export function createPlayerRoot(scene, spawnPos = CONFIG.player.startPosition, spawnYaw = Math.PI) {
  const player = new THREE.Group()
  player.name = 'Player'
  player.position.copy(spawnPos)
  player.rotation.y = spawnYaw
  scene.add(player)
  return player
}

// ---------------------------------------------------------------------------
// PlayerController — movement, support surfaces, jumping, footstep SFX hooks
// ---------------------------------------------------------------------------
export class PlayerController {
  constructor(player, input, camera, collisionResolvers = []) {
    this.player = player
    this.input = input
    this.camera = camera
    this.orbitCamera = null
    this.collisionResolvers = collisionResolvers
    this.walls = null

    this.velocity = new THREE.Vector3()
    this.verticalVelocity = 0
    this.onGround = true
    this.justJumped = false
    this.coyoteTimer = 0
    this.jumpBufferTimer = 0
    this._stepTimer = 0

    // Optional SFX callbacks
    this.onFootstep = null
    this.onJump = null
    this.onLand = null

    // Scratch vectors
    this._forward = new THREE.Vector3()
    this._right = new THREE.Vector3()
    this._moveDir = new THREE.Vector3()
    this._targetVelocity = new THREE.Vector3()
    this._up = new THREE.Vector3(0, 1, 0)
  }

  update(dt) {
    this._updateHorizontalMovement(dt)
    this._updateVerticalMovement(dt)
    this._applyPhysicsAndCollisions(dt)
    this._resolveExternalCollisions()
    this._updateFootsteps(dt)
  }

  _updateFootsteps(dt) {
    if (!this.onGround) {
      this._stepTimer = 0.08
      return
    }
    const speed = Math.hypot(this.velocity.x, this.velocity.z)
    if (speed < 0.8) {
      this._stepTimer = 0.12
      return
    }
    const sprinting = Boolean(this.input.state.sprint || this.input.state.touchSprint) && speed > CONFIG.movement.walkSpeed * 0.7
    this._stepTimer -= dt
    if (this._stepTimer <= 0) {
      this.onFootstep?.(sprinting)
      this._stepTimer = sprinting ? 0.27 : 0.42
    }
  }

  _resolveExternalCollisions() {
    for (const resolve of this.collisionResolvers) {
      const hit = resolve(this.player.position)
      if (hit) {
        this.velocity.x *= 0.25
        this.velocity.z *= 0.25
      }
    }
  }

  _updateHorizontalMovement(dt) {
    const { movement: moveCfg } = CONFIG
    const keys = this.input.state

    if (this.orbitCamera) {
      this.orbitCamera.getFlatForward(this._forward)
    } else {
      this.camera.getWorldDirection(this._forward)
      this._forward.y = 0
      this._forward.normalize()
    }

    this._right.crossVectors(this._forward, this._up).normalize()

    this._moveDir.set(0, 0, 0)
    let forwardInput = Number(keys.forward) - Number(keys.backward) + (keys.analogY || 0)
    let rightInput = Number(keys.right) - Number(keys.left) + (keys.analogX || 0)
    const inputLen = Math.hypot(forwardInput, rightInput)
    if (inputLen > 1) {
      forwardInput /= inputLen
      rightInput /= inputLen
    }
    this._moveDir
      .addScaledVector(this._forward, forwardInput)
      .addScaledVector(this._right, rightInput)

    const isMoving = this._moveDir.lengthSq() > 0.0001
    if (isMoving) this._moveDir.normalize()

    const isSprinting = Boolean(keys.sprint || keys.touchSprint)
    const speedMag = isMoving ? Math.min(1, inputLen) : 0
    const targetSpeed = (isSprinting ? moveCfg.sprintSpeed : moveCfg.walkSpeed) * speedMag
    this._targetVelocity.copy(this._moveDir).multiplyScalar(targetSpeed)

    const rate = isMoving ? moveCfg.acceleration : moveCfg.deceleration
    const blend = 1 - Math.exp(-rate * dt)
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, this._targetVelocity.x, blend)
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, this._targetVelocity.z, blend)

    if (isMoving) {
      const targetYaw = Math.atan2(this._moveDir.x, this._moveDir.z)
      this.player.rotation.y = dampAngle(this.player.rotation.y, targetYaw, moveCfg.turnSpeed, dt)
    }
  }

  _updateVerticalMovement(dt) {
    const { jump: jumpCfg } = CONFIG

    this.coyoteTimer = Math.max(0, this.coyoteTimer - dt)
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt)

    if (this.onGround) {
      this.coyoteTimer = jumpCfg.coyoteTime
      if (this.verticalVelocity < 0) this.verticalVelocity = 0
    }

    if (this.input.consumeJump()) {
      this.jumpBufferTimer = jumpCfg.jumpBufferTime
    }

    if (this.coyoteTimer > 0 && this.jumpBufferTimer > 0) {
      this.verticalVelocity = Math.sqrt(2 * Math.abs(jumpCfg.gravity) * jumpCfg.jumpHeight)
      this.onGround = false
      this.coyoteTimer = 0
      this.jumpBufferTimer = 0
      this.justJumped = true
      this.onJump?.()
    }
  }

  _applyPhysicsAndCollisions(dt) {
    const { jump: jumpCfg, player: pCfg } = CONFIG
    const wasOnGround = this.onGround

    this.verticalVelocity += jumpCfg.gravity * dt

    const prevX = this.player.position.x
    const prevZ = this.player.position.z
    this.player.position.x += this.velocity.x * dt
    this.player.position.z += this.velocity.z * dt

    // Resolve horizontal wall & prop collisions BEFORE sampling support height
    if (this.walls) {
      const hit = this.walls.resolve(this.player.position, pCfg.radius)
      if (hit) {
        const movedX = this.player.position.x - prevX
        const movedZ = this.player.position.z - prevZ
        if (Math.abs(movedX) < Math.abs(this.velocity.x * dt) - 1e-5) this.velocity.x = 0
        if (Math.abs(movedZ) < Math.abs(this.velocity.z * dt) - 1e-5) this.velocity.z = 0
      }
    }

    const prevY = this.player.position.y
    this.player.position.y += this.verticalVelocity * dt

    const supportY = this.walls
      ? this.walls.getSupportHeight(this.player.position, pCfg.radius, prevY)
      : 0

    if (this.player.position.y <= supportY) {
      const impact = -this.verticalVelocity
      this.player.position.y = supportY
      this.verticalVelocity = 0
      this.onGround = true
      if (!wasOnGround && impact > 4.5) {
        this.onLand?.(Math.min(1, impact / 14))
      }
    } else if (wasOnGround && this.player.position.y - supportY <= 0.14 && this.verticalVelocity <= 0) {
      // Gently stick feet when walking down the stage ramp
      this.player.position.y = supportY
      this.verticalVelocity = 0
      this.onGround = true
    } else {
      this.onGround = false
    }
  }
}

// ---------------------------------------------------------------------------
// ThirdPersonCamera — wall-safe indoor orbit + menu preview + win climax orbit
// ---------------------------------------------------------------------------
export class ThirdPersonCamera {
  constructor(camera, target, boundaries = null) {
    const cfg = CONFIG.camera
    this.camera = camera
    this.target = target
    this.boundaries = boundaries

    this.yaw = Math.PI / 2 // Behind player looking -X out of Green Room
    this.pitch = cfg.initialPitch
    this._smoothYaw = this.yaw
    this._smoothPitch = this.pitch

    this._smoothedTargetPos = target.position.clone()
    this._desiredPos = new THREE.Vector3()
    this._desiredLookAt = new THREE.Vector3()
    this._currentLookAt = new THREE.Vector3()
    this._offset = new THREE.Vector3()

    this.mode = 'follow' // 'menu' | 'intro' | 'follow' | 'riff' | 'climax'
    this._modeTime = 0
    this._climaxCenter = new THREE.Vector3(0, 0.45, 13.5)

    // Intro fly-through curve state
    this._introDuration = 3.4
    this._introOnDone = null
    this._introPosCurve = null
    this._introLookCurve = null
    this._introTmpPos = new THREE.Vector3()
    this._introTmpLook = new THREE.Vector3()

    // Movement feel (bob + sprint FOV) & hit punch
    this._moveSpeed = 0
    this._isSprinting = false
    this._isGrounded = true
    this._bobPhase = 0
    this._punch = 0
    this._baseFov = CONFIG.camera.fov
    this._currentFov = CONFIG.camera.fov
    this._reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches

    this.snap()
  }

  setMovementFeel(speed, sprinting, grounded) {
    this._moveSpeed = speed
    this._isSprinting = sprinting
    this._isGrounded = grounded
  }

  triggerPunch(amount = 0.22) {
    this._punch = Math.min(0.6, this._punch + amount)
  }

  _clampPitch(p) {
    const cfg = CONFIG.camera
    return THREE.MathUtils.clamp(p, cfg.minPitch, cfg.maxPitch)
  }

  addMouseDelta(dx, dy) {
    const cfg = CONFIG.camera
    this.yaw -= dx * cfg.mouseSensitivity
    this.pitch = this._clampPitch(this.pitch + dy * cfg.mouseSensitivity)
  }

  addYaw(deltaYaw) {
    this.yaw += deltaYaw
  }

  startIntro(onDone = null) {
    const cfg = CONFIG.camera
    this._introOnDone = onDone
    this.mode = 'intro'
    this._modeTime = 0

    // Compute exact final follow-camera position around spawn so handoff has zero snap
    const endOrigin = new THREE.Vector3(
      this.target.position.x,
      this.target.position.y + cfg.lookAtHeight,
      this.target.position.z,
    )
    const endOffset = new THREE.Vector3()
    this._computeOffset(endOffset, this.yaw, this.pitch)
    const rawEnd = endOrigin.clone().add(endOffset)
    const safeEnd = this.boundaries
      ? this.boundaries.clampCameraPosition(endOrigin, rawEnd)
      : rawEnd

    this._introPosCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.0, 9.5),    // Main Stage hero shot
      new THREE.Vector3(3.5, 2.8, 3.0),  // Main Hall toward BACKSTAGE sign
      new THREE.Vector3(11.5, 2.45, -1.5), // Through wide open doorway
      new THREE.Vector3(15.6, 2.5, -3.2),  // Sweep beside player
      safeEnd,                             // Exact gameplay camera spot
    ])

    this._introLookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.1, 16.5),
      new THREE.Vector3(10.5, 2.6, -1.5),
      new THREE.Vector3(15.2, 1.55, -1.2),
      new THREE.Vector3(16.0, 1.45, -1.0),
      endOrigin,
    ])
  }

  skipIntro() {
    if (this.mode !== 'intro') return
    const cb = this._introOnDone
    this._introOnDone = null
    this.mode = 'follow'
    this.snap()
    cb?.()
  }

  setMode(mode, center = null) {
    this.mode = mode
    this._modeTime = 0
    if (center) this._climaxCenter.copy(center)
    if (mode === 'follow') this.snap()
  }

  _computeOffset(out, yaw, pitch, distance = CONFIG.camera.distance) {
    const cosP = Math.cos(pitch)
    return out.set(
      Math.sin(yaw) * cosP * distance,
      Math.sin(pitch) * distance,
      Math.cos(yaw) * cosP * distance,
    )
  }

  snap() {
    const cfg = CONFIG.camera
    this._smoothYaw = this.yaw
    this._smoothPitch = this.pitch
    this._smoothedTargetPos.copy(this.target.position)

    this._computeOffset(this._offset, this._smoothYaw, this._smoothPitch)
    const origin = new THREE.Vector3(
      this._smoothedTargetPos.x,
      this._smoothedTargetPos.y + cfg.lookAtHeight,
      this._smoothedTargetPos.z,
    )
    const rawPos = origin.clone().add(this._offset)
    const safePos = this.boundaries ? this.boundaries.clampCameraPosition(origin, rawPos) : rawPos

    this.camera.position.copy(safePos)
    this._currentLookAt.copy(origin)
    this.camera.lookAt(this._currentLookAt)
  }

  getFlatForward(out) {
    out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw))
    if (out.lengthSq() < 1e-8) return null
    return out.normalize()
  }

  update(dt) {
    this._modeTime += dt
    this._punch = Math.max(0, this._punch - dt * 2.2)

    // Dynamic FOV (subtle sprint kick + riff hit punch)
    const sprintBoost = this.mode === 'follow' && this._isSprinting && this._moveSpeed > 5.5 ? 4.5 : 0
    const targetFov = this._reducedMotion
      ? this._baseFov
      : this._baseFov + sprintBoost - this._punch * 3.5
    if (Math.abs(this._currentFov - targetFov) > 0.02) {
      this._currentFov = THREE.MathUtils.lerp(this._currentFov, targetFov, 1 - Math.exp(-8 * dt))
      this.camera.fov = this._currentFov
      this.camera.updateProjectionMatrix()
    }

    if (this.mode === 'intro' && this._introPosCurve && this._introLookCurve) {
      const rawT = Math.min(1, this._modeTime / this._introDuration)
      // Smooth ease-in-out
      const t = rawT * rawT * (3 - 2 * rawT)
      this._introPosCurve.getPoint(t, this._introTmpPos)
      this._introLookCurve.getPoint(t, this._introTmpLook)
      this.camera.position.copy(this._introTmpPos)
      this._currentLookAt.copy(this._introTmpLook)
      this.camera.lookAt(this._currentLookAt)
      if (rawT >= 1) {
        this.skipIntro()
      }
      return
    }

    if (this.mode === 'menu') {
      // Atmospheric slow pan inside the Main Hall looking at the lit Main Stage
      const t = this._modeTime * 0.16
      const px = Math.sin(t) * 6.5
      const pz = -2.2 + Math.cos(t * 0.7) * 2.2
      this.camera.position.set(px, 3.15 + Math.sin(t * 0.9) * 0.25, pz)
      this._currentLookAt.set(Math.sin(t * 0.5) * 1.4, 2.0, 13.5)
      this.camera.lookAt(this._currentLookAt)
      return
    }

    if (this.mode === 'riff') {
      // Dramatic low front-right concert angle framing player, guitar, drummer & banner
      const sway = Math.sin(this._modeTime * 0.85) * 0.45
      const shake = this._reducedMotion ? 0 : Math.sin(this._modeTime * 42) * this._punch * 0.22
      this._desiredPos.set(
        this._climaxCenter.x - 2.35 + sway,
        this._climaxCenter.y + 1.42 + shake,
        this._climaxCenter.z - 3.95,
      )
      this.camera.position.lerp(this._desiredPos, 1 - Math.exp(-4.5 * dt))
      this._desiredLookAt.set(
        this._climaxCenter.x - 0.15,
        this._climaxCenter.y + 1.32,
        this._climaxCenter.z + 0.35,
      )
      this._currentLookAt.lerp(this._desiredLookAt, 1 - Math.exp(-6.5 * dt))
      this.camera.lookAt(this._currentLookAt)
      return
    }

    if (this.mode === 'climax') {
      // Dramatic warm orbit around the player standing victorious on stage
      const angle = Math.PI + this._modeTime * 0.55
      const radius = 5.4
      this._desiredPos.set(
        this._climaxCenter.x + Math.sin(angle) * radius,
        this._climaxCenter.y + 2.05 + Math.sin(this._modeTime * 0.8) * 0.25,
        this._climaxCenter.z + Math.cos(angle) * radius,
      )
      this.camera.position.lerp(this._desiredPos, 1 - Math.exp(-3.2 * dt))
      this._desiredLookAt.set(
        this._climaxCenter.x,
        this._climaxCenter.y + 1.35,
        this._climaxCenter.z,
      )
      this._currentLookAt.lerp(this._desiredLookAt, 1 - Math.exp(-5 * dt))
      this.camera.lookAt(this._currentLookAt)
      return
    }

    // Normal indoor third-person follow mode with wall collision pullback
    const cfg = CONFIG.camera
    const yawBlend = 1 - Math.exp(-cfg.yawSmoothing * dt)
    const pitchBlend = 1 - Math.exp(-cfg.pitchSmoothing * dt)
    this._smoothYaw += (this.yaw - this._smoothYaw) * yawBlend
    this._smoothPitch += (this.pitch - this._smoothPitch) * pitchBlend

    const posBlend = 1 - Math.exp(-cfg.positionLerp * dt)
    this._smoothedTargetPos.lerp(this.target.position, posBlend)

    let bobY = 0
    if (!this._reducedMotion && this._isGrounded && this._moveSpeed > 0.6) {
      const freq = this._isSprinting ? 11.5 : 7.8
      this._bobPhase += dt * freq
      bobY = Math.sin(this._bobPhase) * (this._isSprinting ? 0.055 : 0.028)
    } else {
      this._bobPhase = 0
    }

    const origin = this._desiredLookAt.set(
      this._smoothedTargetPos.x,
      this._smoothedTargetPos.y + cfg.lookAtHeight + bobY * 0.5,
      this._smoothedTargetPos.z,
    )

    this._computeOffset(this._offset, this._smoothYaw, this._smoothPitch)
    this._desiredPos.copy(origin).add(this._offset)
    this._desiredPos.y += bobY

    const safePos = this.boundaries
      ? this.boundaries.clampCameraPosition(origin, this._desiredPos)
      : this._desiredPos

    this.camera.position.lerp(safePos, Math.min(1, 1 - Math.exp(-16 * dt)))

    const lookBlend = 1 - Math.exp(-cfg.lookLerp * dt)
    this._currentLookAt.lerp(origin, lookBlend)
    this.camera.lookAt(this._currentLookAt)
  }
}

// ---------------------------------------------------------------------------
// Mouse look — pointer lock with drag fallback
// ---------------------------------------------------------------------------
export function createMouseLook(canvas, orbitCamera, isEnabled, onLockReleased) {
  let dragging = false
  let lastX = 0
  let lastY = 0
  let usingPointerLock = false
  let suppressReleaseCallback = false

  const isLocked = () => document.pointerLockElement === canvas || usingPointerLock

  function requestLock() {
    if (!canvas.requestPointerLock) return false
    try {
      const result = canvas.requestPointerLock()
      if (result && typeof result.catch === 'function') result.catch(() => {})
      return true
    } catch {
      return false
    }
  }

  function releaseLock({ silent = false } = {}) {
    const wasLocked = isLocked()
    if (silent && wasLocked) suppressReleaseCallback = true
    if (wasLocked) document.exitPointerLock?.()
    usingPointerLock = false
    dragging = false
  }

  function onPointerLockChange() {
    const wasLocked = usingPointerLock
    usingPointerLock = document.pointerLockElement === canvas
    document.body.classList.toggle('pointer-locked', usingPointerLock)

    if (wasLocked && !usingPointerLock) {
      if (suppressReleaseCallback) suppressReleaseCallback = false
      else onLockReleased?.()
    }
  }

  function onPointerLockError() {
    usingPointerLock = false
  }

  function onPointerDown(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return
    if (!isEnabled()) return
    if (event.button === 1 || event.button === 2) {
      releaseLock({ silent: true })
      return
    }
    if (event.button !== 0) return
    if (!isLocked() && canvas.requestPointerLock) requestLock()
    dragging = true
    lastX = event.clientX
    lastY = event.clientY
  }

  function onPointerUp(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return
    if (event.button === 0) dragging = false
  }

  function onPointerCancel(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return
    dragging = false
  }

  function onPointerMove(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return
    if (!isEnabled()) return
    if (isLocked()) {
      const mx = event.movementX || 0
      const my = event.movementY || 0
      if (mx !== 0 || my !== 0) orbitCamera.addMouseDelta(mx, my)
      return
    }
    if (!dragging) return
    const dx = event.clientX - lastX
    const dy = event.clientY - lastY
    lastX = event.clientX
    lastY = event.clientY
    if (dx !== 0 || dy !== 0) orbitCamera.addMouseDelta(dx, dy)
  }

  function onContextMenu(event) {
    if (isEnabled()) event.preventDefault()
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
  window.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('contextmenu', onContextMenu)
  document.addEventListener('pointerlockchange', onPointerLockChange)
  document.addEventListener('pointerlockerror', onPointerLockError)

  return {
    isLocked,
    release: () => releaseLock({ silent: true }),
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      window.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
      document.removeEventListener('pointerlockerror', onPointerLockError)
    },
  }
}

// ---------------------------------------------------------------------------
// Character loading & verified world-space Mixamo -> Tripo retargeting
// ---------------------------------------------------------------------------
const BONE_ALIASES = {
  Chest: ['Spine2', 'UpperChest', 'Spine1'],
}

const ARM_ALIGN_CHILDREN = {
  LeftArm: 'LeftForeArm',
  LeftForeArm: 'LeftHand',
  LeftHand: 'LeftHandMiddle1',
  RightArm: 'RightForeArm',
  RightForeArm: 'RightHand',
  RightHand: 'RightHandMiddle1',
}

export function stripMixamoPrefix(trackName) {
  const dot = trackName.lastIndexOf('.')
  if (dot === -1) return trackName
  let node = trackName.slice(0, dot)
  const prop = trackName.slice(dot)

  const pipe = node.lastIndexOf('|')
  if (pipe !== -1) node = node.slice(pipe + 1)

  if (node.startsWith('mixamorig:')) node = node.slice('mixamorig:'.length)
  else if (node.startsWith('mixamorig')) node = node.slice('mixamorig'.length)

  return `${node}${prop}`
}

function findSkinnedMesh(root) {
  let found = null
  root.traverse((o) => {
    if (!found && o.isSkinnedMesh) found = o
  })
  return found
}

export function collectBoneMap(root) {
  const map = new Map()
  root.traverse((o) => {
    if (o.isBone && !map.has(o.name)) map.set(o.name, o)
  })
  return map
}

function collectBonesTopDown(root) {
  const seen = new Set()
  const list = []
  root.traverse((o) => {
    if (o.isBone && !seen.has(o.name)) {
      seen.add(o.name)
      list.push(o)
    }
  })
  return list
}

export function findRestBone(restMap, boneName) {
  const candidates = [boneName, ...(BONE_ALIASES[boneName] ?? [])]
  for (const name of candidates) {
    const found =
      restMap.get(name) ||
      restMap.get(`mixamorig:${name}`) ||
      restMap.get(`mixamorig${name}`)
    if (found) return found
  }
  return null
}

function worldQuat(obj, out) {
  const m = new THREE.Matrix4().extractRotation(obj.matrixWorld)
  return out.setFromRotationMatrix(m)
}

function worldPos(obj, out) {
  return out.setFromMatrixPosition(obj.matrixWorld)
}

function isArmOrFingerBone(boneName) {
  if (boneName in ARM_ALIGN_CHILDREN) return true
  return boneName.startsWith('LeftHand') || boneName.startsWith('RightHand')
}

function getAlignChildName(boneName) {
  if (boneName in ARM_ALIGN_CHILDREN) return ARM_ALIGN_CHILDREN[boneName]
  const fingerMatch = boneName.match(/^((?:Left|Right)Hand(?:Thumb|Index|Middle|Ring|Pinky))([12])$/)
  if (fingerMatch) return `${fingerMatch[1]}${Number(fingerMatch[2]) + 1}`
  return null
}

function computeBindAlignments(tgtBones, srcRestPos, tgtRestPos, boneNameToSrc) {
  const alignments = new Map()
  const vTgt = new THREE.Vector3()
  const vSrc = new THREE.Vector3()

  for (const bone of tgtBones) {
    const name = bone.name
    if (!isArmOrFingerBone(name)) continue
    const srcBone = boneNameToSrc.get(name)
    if (!srcBone) continue

    const childName = getAlignChildName(name)
    if (childName) {
      const childTgtPos = tgtRestPos.get(childName)
      const childSrcBone = boneNameToSrc.get(childName)
      const childSrcPos = childSrcBone ? srcRestPos.get(childSrcBone.name) : null
      const myTgtPos = tgtRestPos.get(name)
      const mySrcPos = srcRestPos.get(srcBone.name)

      if (childTgtPos && childSrcPos && myTgtPos && mySrcPos) {
        vTgt.subVectors(childTgtPos, myTgtPos)
        vSrc.subVectors(childSrcPos, mySrcPos)
        if (vTgt.lengthSq() > 1e-8 && vSrc.lengthSq() > 1e-8) {
          vTgt.normalize()
          vSrc.normalize()
          alignments.set(name, new THREE.Quaternion().setFromUnitVectors(vTgt, vSrc))
          continue
        }
      }
    }

    const parentAlign = bone.parent?.isBone ? alignments.get(bone.parent.name) : null
    if (parentAlign) alignments.set(name, parentAlign.clone())
  }

  return alignments
}

export function retargetClipWorld(sourceClip, name, src, tgt, options = {}) {
  const hipsMode = options.hipsMode ?? (name === 'jump' ? 'lock-all' : 'in-place')

  let tgtRoot = tgt.root ?? null
  if (!tgtRoot) {
    const firstBone = tgt.bones.values().next().value
    if (!firstBone) return null
    tgtRoot = firstBone
    while (tgtRoot.parent) tgtRoot = tgtRoot.parent
  }

  src.root.updateWorldMatrix(true, true)
  tgtRoot.updateWorldMatrix(true, true)

  const srcRestWorld = new Map()
  const srcRestWorldInv = new Map()
  const srcRestPos = new Map()
  for (const [boneName, bone] of src.bones) {
    const q = worldQuat(bone, new THREE.Quaternion())
    srcRestWorld.set(boneName, q)
    srcRestWorldInv.set(boneName, q.clone().invert())
    srcRestPos.set(boneName, worldPos(bone, new THREE.Vector3()))
  }

  const tgtOrderedBones = collectBonesTopDown(tgtRoot)
  if (tgtOrderedBones.length === 0) return null

  const tgtRestWorld = new Map()
  const tgtRestLocal = new Map()
  const tgtRestPos = new Map()
  const boneNameToSrc = new Map()

  for (const bone of tgtOrderedBones) {
    const bName = bone.name
    tgtRestWorld.set(bName, worldQuat(bone, new THREE.Quaternion()))
    tgtRestLocal.set(bName, bone.quaternion.clone())
    tgtRestPos.set(bName, worldPos(bone, new THREE.Vector3()))
    const srcBone = findRestBone(src.bones, bName)
    if (srcBone) boneNameToSrc.set(bName, srcBone)
  }

  if (boneNameToSrc.size === 0) return null

  const bindAlignments = computeBindAlignments(tgtOrderedBones, srcRestPos, tgtRestPos, boneNameToSrc)

  const nonBoneParentWorldInv = new Map()
  for (const bone of tgtOrderedBones) {
    const parent = bone.parent
    if (parent && !parent.isBone) {
      nonBoneParentWorldInv.set(bone.name, worldQuat(parent, new THREE.Quaternion()).invert())
    }
  }

  const tgtHips = tgtOrderedBones.find((b) => b.name === 'Hips') ?? null
  const srcHips = tgtHips ? boneNameToSrc.get('Hips') ?? null : null
  const tgtHipsRestLocal = tgtHips ? tgtHips.position.clone() : null
  const srcHipsRestLocal = srcHips ? srcHips.position.clone() : null
  const hipsYScale =
    tgtHipsRestLocal && srcHipsRestLocal && Math.abs(srcHipsRestLocal.y) > 1e-5
      ? tgtHipsRestLocal.y / srcHipsRestLocal.y
      : 1

  const numFrames = Math.max(2, Math.round(sourceClip.duration * 60) + 1)
  const dt = sourceClip.duration / (numFrames - 1)

  const mixerRoot = src.skinned ?? src.root
  const mixer = new THREE.AnimationMixer(mixerRoot)
  const action = mixer.clipAction(sourceClip)
  action.setLoop(THREE.LoopOnce, 1)
  action.clampWhenFinished = true
  action.play()

  const valuesByBone = tgtOrderedBones.map(() => [])
  const prevLocalByBone = tgtOrderedBones.map(() => new THREE.Quaternion())
  const hipsPosValues = []
  const times = []

  const qSrcWorld = new THREE.Quaternion()
  const qDelta = new THREE.Quaternion()
  const qTgtWorld = new THREE.Quaternion()
  const qParentInv = new THREE.Quaternion()
  const qLocal = new THREE.Quaternion()
  const identityQ = new THREE.Quaternion()
  const tgtWorldAtFrame = new Map()

  for (let frame = 0; frame < numFrames; frame++) {
    const t = frame === numFrames - 1 ? sourceClip.duration : frame * dt
    mixer.setTime(t)
    src.root.updateWorldMatrix(true, true)

    times.push(t)
    tgtWorldAtFrame.clear()

    for (let i = 0; i < tgtOrderedBones.length; i++) {
      const targetBone = tgtOrderedBones[i]
      const boneName = targetBone.name
      const sourceBone = boneNameToSrc.get(boneName)
      const parentBone = targetBone.parent?.isBone ? targetBone.parent : null

      if (sourceBone) {
        const srcRestInv = srcRestWorldInv.get(sourceBone.name)
        const tgtRest = tgtRestWorld.get(boneName)
        const alignC = bindAlignments.get(boneName) ?? identityQ
        worldQuat(sourceBone, qSrcWorld)
        qDelta.copy(qSrcWorld).multiply(srcRestInv)
        qTgtWorld.copy(qDelta).multiply(alignC).multiply(tgtRest)
      } else if (parentBone && tgtWorldAtFrame.has(parentBone.name)) {
        qTgtWorld.copy(tgtWorldAtFrame.get(parentBone.name)).multiply(tgtRestLocal.get(boneName))
      } else {
        qTgtWorld.copy(tgtRestWorld.get(boneName))
      }

      tgtWorldAtFrame.set(boneName, qTgtWorld.clone())

      if (parentBone && tgtWorldAtFrame.has(parentBone.name)) {
        qParentInv.copy(tgtWorldAtFrame.get(parentBone.name)).invert()
      } else {
        qParentInv.copy(nonBoneParentWorldInv.get(boneName) ?? identityQ)
      }

      qLocal.copy(qParentInv).multiply(qTgtWorld).normalize()

      if (frame > 0 && qLocal.dot(prevLocalByBone[i]) < 0) {
        qLocal.set(-qLocal.x, -qLocal.y, -qLocal.z, -qLocal.w)
      }
      prevLocalByBone[i].copy(qLocal)
      qLocal.toArray(valuesByBone[i], valuesByBone[i].length)
    }

    if (tgtHips && tgtHipsRestLocal) {
      let y = tgtHipsRestLocal.y
      if (hipsMode !== 'lock-all' && srcHips && srcHipsRestLocal) {
        y += (srcHips.position.y - srcHipsRestLocal.y) * hipsYScale
      }
      hipsPosValues.push(tgtHipsRestLocal.x, y, tgtHipsRestLocal.z)
    }
  }

  mixer.stopAllAction()
  mixer.uncacheRoot(mixerRoot)

  const tracks = []
  for (let i = 0; i < tgtOrderedBones.length; i++) {
    tracks.push(
      new THREE.QuaternionKeyframeTrack(`${tgtOrderedBones[i].name}.quaternion`, times.slice(), valuesByBone[i]),
    )
  }
  if (tgtHips && hipsPosValues.length > 0) {
    tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times.slice(), hipsPosValues))
  }

  return new THREE.AnimationClip(name, sourceClip.duration, tracks)
}

function classifyBoneGroup(boneName) {
  if (boneName.startsWith('LeftForeArm') || boneName.startsWith('LeftHand')) return 'L_LOWER_ARM'
  if (boneName.startsWith('RightForeArm') || boneName.startsWith('RightHand')) return 'R_LOWER_ARM'
  if (boneName === 'LeftArm' || boneName === 'LeftShoulder') return 'L_UPPER_ARM'
  if (boneName === 'RightArm' || boneName === 'RightShoulder') return 'R_UPPER_ARM'
  if (boneName.startsWith('Left')) return 'L_LEG'
  if (boneName.startsWith('Right')) return 'R_LEG'
  return 'TORSO'
}

const ALLOWED_BONE_GROUPS = {
  L_LOWER_ARM: new Set(['L_LOWER_ARM', 'L_UPPER_ARM']),
  R_LOWER_ARM: new Set(['R_LOWER_ARM', 'R_UPPER_ARM']),
  L_UPPER_ARM: new Set(['L_UPPER_ARM', 'L_LOWER_ARM', 'TORSO']),
  R_UPPER_ARM: new Set(['R_UPPER_ARM', 'R_LOWER_ARM', 'TORSO']),
  L_LEG: new Set(['L_LEG', 'R_LEG', 'TORSO']),
  R_LEG: new Set(['R_LEG', 'L_LEG', 'TORSO']),
  TORSO: new Set(['TORSO', 'L_UPPER_ARM', 'R_UPPER_ARM', 'L_LEG', 'R_LEG']),
}

export function sanitizePlayerMesh(model) {
  model.updateMatrixWorld(true)

  let cleanedVerts = 0
  let reassignedKeys = 0
  let totalTriangles = 0

  model.traverse((child) => {
    if (!child.isSkinnedMesh) return
    const geo = child.geometry
    const pos = geo?.attributes?.position
    const si = geo?.attributes?.skinIndex
    const sw = geo?.attributes?.skinWeight
    const bones = child.skeleton?.bones
    if (!pos || !si || !sw || !bones?.length) return

    const boneIndexByName = new Map()
    const boneGroupByIdx = bones.map((b, idx) => {
      boneIndexByName.set(b.name, idx)
      return classifyBoneGroup(b.name)
    })

    const hipsIdx = boneIndexByName.get('Hips')
    const spineIdx = boneIndexByName.get('Spine')
    const chestIdx = boneIndexByName.get('Chest')
    if (hipsIdx === undefined || spineIdx === undefined || chestIdx === undefined) return
    const lLegIdx = boneIndexByName.get('LeftUpLeg') ?? hipsIdx
    const rLegIdx = boneIndexByName.get('RightUpLeg') ?? hipsIdx

    const tmp = new THREE.Vector3()
    const hipsY = worldPos(bones[hipsIdx], tmp).y
    const spineY = worldPos(bones[spineIdx], tmp).y

    const lArmIdx = boneIndexByName.get('LeftArm')
    const rArmIdx = boneIndexByName.get('RightArm')
    let armY = spineY + 0.29
    let armX = 0.195
    if (lArmIdx !== undefined && rArmIdx !== undefined) {
      const lp = worldPos(bones[lArmIdx], new THREE.Vector3())
      const rp = worldPos(bones[rArmIdx], new THREE.Vector3())
      armY = (lp.y + rp.y) * 0.5
      armX = (Math.abs(lp.x) + Math.abs(rp.x)) * 0.5
    }

    const legFadeStart = hipsY - 0.045
    const legFadeEnd = spineY - 0.055
    const armFadeStartY = spineY + 0.085
    const armFadeEndY = armY - 0.065
    const armFadeStartX = armX - 0.035
    const armFadeEndX = armX + 0.045
    const chestThresholdY = spineY + 0.1
    const hipSplitY = hipsY + 0.025
    const seamMinY = hipsY - 0.28
    const seamMaxY = armY + 0.05
    const seamMaxX = armX + 0.1

    const vKey = new Int32Array(pos.count)
    const keyMap = new Map()
    const restX = new Float32Array(pos.count)
    const restY = new Float32Array(pos.count)
    const keyPosX = []
    const keyPosY = []

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i)
      const ly = pos.getY(i)
      const lz = pos.getZ(i)
      const k = `${Math.round(lx * 100)},${Math.round(ly * 100)},${Math.round(lz * 100)}`
      tmp.set(lx, ly, lz).applyMatrix4(child.matrixWorld)
      restX[i] = tmp.x
      restY[i] = tmp.y
      let id = keyMap.get(k)
      if (id === undefined) {
        id = keyMap.size
        keyMap.set(k, id)
        keyPosX.push(tmp.x)
        keyPosY.push(tmp.y)
      }
      vKey[i] = id
    }

    const nUnique = keyMap.size
    const keyGroupTotals = Array.from({ length: nUnique }, () => new Map())
    for (let i = 0; i < pos.count; i++) {
      const gt = keyGroupTotals[vKey[i]]
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k)
        if (w <= 0) continue
        const bi = si.getComponent(i, k)
        const g = boneGroupByIdx[bi] ?? 'TORSO'
        gt.set(g, (gt.get(g) || 0) + w)
      }
    }

    const keyGroup = new Array(nUnique)
    for (let id = 0; id < nUnique; id++) {
      let bestG = 'TORSO'
      let bestW = -1
      for (const [g, w] of keyGroupTotals[id]) {
        if (w > bestW) {
          bestW = w
          bestG = g
        }
      }
      keyGroup[id] = bestG
    }

    const idx = geo.index
    const triCount = Math.floor((idx ? idx.count : pos.count) / 3)
    totalTriangles += triCount

    const vAdj = Array.from({ length: nUnique }, () => new Set())
    for (let t = 0; t < triCount; t++) {
      const a = vKey[idx ? idx.getX(t * 3) : t * 3]
      const b = vKey[idx ? idx.getX(t * 3 + 1) : t * 3 + 1]
      const c = vKey[idx ? idx.getX(t * 3 + 2) : t * 3 + 2]
      if (a !== b) {
        vAdj[a].add(b)
        vAdj[b].add(a)
      }
      if (b !== c) {
        vAdj[b].add(c)
        vAdj[c].add(b)
      }
      if (c !== a) {
        vAdj[c].add(a)
        vAdj[a].add(c)
      }
    }

    const misassignedKeys = new Set()
    for (const [lowerG, upperG] of [['L_LOWER_ARM', 'L_UPPER_ARM'], ['R_LOWER_ARM', 'R_UPPER_ARM']]) {
      const visited = new Uint8Array(nUnique)
      for (let id = 0; id < nUnique; id++) {
        if (keyGroup[id] !== lowerG || visited[id]) continue
        const queue = [id]
        visited[id] = 1
        let touchesUpper = false
        let touchesBody = false
        for (let qi = 0; qi < queue.length; qi++) {
          const cur = queue[qi]
          for (const nb of vAdj[cur]) {
            const ng = keyGroup[nb]
            if (ng === lowerG && !visited[nb]) {
              visited[nb] = 1
              queue.push(nb)
            } else if (ng === upperG) {
              touchesUpper = true
            } else if (ng === 'L_LEG' || ng === 'R_LEG' || ng === 'TORSO') {
              touchesBody = true
            }
          }
        }
        if (!touchesUpper && touchesBody) {
          for (let qi = 0; qi < queue.length; qi++) misassignedKeys.add(queue[qi])
        }
      }
    }
    reassignedKeys += misassignedKeys.size

    let keyW = Array.from({ length: nUnique }, () => new Map())
    for (let i = 0; i < pos.count; i++) {
      const id = vKey[i]
      const x = restX[i]
      const y = restY[i]
      const ax = Math.abs(x)
      const wMap = new Map()
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k)
        if (w <= 0) continue
        const bi = si.getComponent(i, k)
        wMap.set(bi, (wMap.get(bi) || 0) + w)
      }

      let bg = keyGroup[id]
      if (misassignedKeys.has(id)) {
        for (const [bi] of [...wMap.entries()]) {
          const g = boneGroupByIdx[bi] ?? 'TORSO'
          if (g === 'L_LOWER_ARM' || g === 'R_LOWER_ARM' || g === 'L_UPPER_ARM' || g === 'R_UPPER_ARM') {
            wMap.delete(bi)
          }
        }
        if (wMap.size === 0) wMap.set(y < hipSplitY ? (x >= 0 ? lLegIdx : rLegIdx) : hipsIdx, 1)
        bg = y < hipSplitY ? (x >= 0 ? 'L_LEG' : 'R_LEG') : 'TORSO'
      } else {
        const allow = ALLOWED_BONE_GROUPS[bg]
        for (const [bi] of [...wMap.entries()]) {
          const g = boneGroupByIdx[bi] ?? 'TORSO'
          if (!allow.has(g)) wMap.delete(bi)
        }
      }

      const legKeep = 1 - smoothstep(legFadeStart, legFadeEnd, y)
      const armKeep = Math.max(smoothstep(armFadeStartY, armFadeEndY, y), smoothstep(armFadeStartX, armFadeEndX, ax))
      for (const [bi, w] of [...wMap.entries()]) {
        const g = boneGroupByIdx[bi] ?? 'TORSO'
        if ((g === 'L_LEG' || g === 'R_LEG') && legKeep < 1) {
          wMap.set(bi, w * legKeep)
          wMap.set(hipsIdx, (wMap.get(hipsIdx) || 0) + w * (1 - legKeep))
        }
        if ((g === 'L_UPPER_ARM' || g === 'R_UPPER_ARM') && bg === 'TORSO' && armKeep < 1) {
          wMap.set(bi, w * armKeep)
          const dst = y > chestThresholdY ? chestIdx : spineIdx
          wMap.set(dst, (wMap.get(dst) || 0) + w * (1 - armKeep))
        }
      }

      const targetMap = keyW[id]
      for (const [bi, w] of wMap) targetMap.set(bi, (targetMap.get(bi) || 0) + w)
    }

    for (let id = 0; id < nUnique; id++) {
      let sum = 0
      for (const w of keyW[id].values()) sum += w
      if (sum > 1e-5) {
        for (const [bi, w] of keyW[id]) keyW[id].set(bi, w / sum)
      } else {
        keyW[id].set(keyPosY[id] > spineY - 0.09 ? spineIdx : hipsIdx, 1)
      }
    }

    for (let pass = 0; pass < 3; pass++) {
      const next = Array.from({ length: nUnique }, () => new Map())
      for (let id = 0; id < nUnique; id++) {
        const y = keyPosY[id]
        const ax = Math.abs(keyPosX[id])
        const neighbors = vAdj[id]
        if (y < seamMinY || y > seamMaxY || ax > seamMaxX || neighbors.size === 0) {
          next[id] = keyW[id]
          continue
        }
        const blended = new Map()
        for (const [bi, w] of keyW[id]) blended.set(bi, (blended.get(bi) || 0) + w * 0.5)
        const invN = 0.5 / neighbors.size
        for (const nb of neighbors) {
          for (const [bi, w] of keyW[nb]) blended.set(bi, (blended.get(bi) || 0) + w * invN)
        }
        next[id] = blended
      }
      keyW = next
    }

    const sortedByKey = new Array(nUnique)
    for (let id = 0; id < nUnique; id++) {
      const sorted = [...keyW[id].entries()]
        .filter(([, w]) => w > 1e-5)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
      let sum = 0
      for (let s = 0; s < sorted.length; s++) sum += sorted[s][1]
      if (sum <= 1e-5) {
        sorted.length = 0
        sorted.push([keyPosY[id] > spineY - 0.09 ? spineIdx : hipsIdx, 1])
        sum = 1
      }
      for (let s = 0; s < sorted.length; s++) sorted[s][1] /= sum
      sortedByKey[id] = sorted
    }

    for (let i = 0; i < pos.count; i++) {
      const sorted = sortedByKey[vKey[i]]
      for (let k = 0; k < 4; k++) {
        if (k < sorted.length) {
          si.setComponent(i, k, sorted[k][0])
          sw.setComponent(i, k, sorted[k][1])
        } else {
          si.setComponent(i, k, 0)
          sw.setComponent(i, k, 0)
        }
      }
      cleanedVerts++
    }

    si.needsUpdate = true
    sw.needsUpdate = true
  })

  return { cleanedVerts, reassignedKeys, cutTriangles: 0, totalTriangles }
}

function computeVertexMinY(root) {
  root.updateMatrixWorld(true)
  let minY = Infinity
  const v = new THREE.Vector3()
  root.traverse((child) => {
    if (!(child.isMesh || child.isSkinnedMesh)) return
    const pos = child.geometry?.attributes?.position
    if (!pos) return
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld)
      if (v.y < minY) minY = v.y
    }
  })
  return minY
}

export function loadPlayerCharacter(scene, playerRoot, onProgress = null) {
  const fbxLoader = new FBXLoader()
  const cfg = CONFIG.assets.animations
  let done = 0
  const totalSteps = 5
  const report = (label) => onProgress?.(done / totalSteps, label)

  report('Loading character model…')

  const playerModelPromise = new Promise((resolve, reject) => {
    fbxLoader.load(
      CONFIG.assets.playerModel,
      (fbx) => {
        done++
        report('Loading animations…')
        resolve(fbx)
      },
      undefined,
      (err) => reject(new Error(`player FBX failed: ${err?.message ?? err}`)),
    )
  })

  const clipSpecs = [
    ['idle', cfg.idle],
    ['walk', cfg.walk],
    ['run', cfg.run],
    ['jump', cfg.jump],
  ]

  const clipPromises = clipSpecs.map(
    ([key, url]) =>
      new Promise((resolve) => {
        fbxLoader.load(
          url,
          (fbx) => {
            done++
            report(`Loaded ${key} animation…`)
            resolve({
              key,
              clip: fbx.animations?.[0] ?? null,
              root: fbx,
              bones: collectBoneMap(fbx),
              skinned: findSkinnedMesh(fbx),
            })
          },
          undefined,
          (err) => {
            console.error(`[anim] failed to load ${url}`, err)
            done++
            resolve({ key, clip: null })
          },
        )
      }),
  )

  return Promise.all([playerModelPromise, ...clipPromises]).then(([model, ...clips]) => {
    model.name = 'PlayerModel'
    model.scale.setScalar(CONFIG.character.playerScale)
    model.updateMatrixWorld(true)

    sanitizePlayerMesh(model)

    model.traverse((child) => {
      if (child.isMesh || child.isSkinnedMesh) {
        child.castShadow = true
        child.receiveShadow = true
        child.frustumCulled = false
        if (Array.isArray(child.material)) {
          for (const m of child.material) m.side = THREE.FrontSide
        } else if (child.material) {
          child.material.side = THREE.FrontSide
        }
      }
    })

    const minY = computeVertexMinY(model)
    if (Number.isFinite(minY) && Math.abs(minY) > 0.005) model.position.y -= minY

    // Retarget before attaching under the yaw-rotated playerRoot
    const visualRoot = new THREE.Group()
    visualRoot.name = 'PlayerVisual'
    visualRoot.rotation.y = 0
    visualRoot.add(model)
    visualRoot.updateMatrixWorld(true)

    const mixer = new THREE.AnimationMixer(model)
    const actions = {}
    const targetBones = collectBoneMap(model)

    for (const { key, clip, root, bones, skinned } of clips) {
      if (!clip) continue
      let finalClip = clip
      try {
        finalClip =
          retargetClipWorld(clip, key, { root, bones, skinned }, { root: model, bones: targetBones }) ?? clip
      } catch (err) {
        console.warn(`[anim] retarget failed for ${key}, using raw clip`, err)
      }
      const action = mixer.clipAction(finalClip)
      action.setLoop(key === 'jump' ? THREE.LoopOnce : THREE.LoopRepeat, key === 'jump' ? 1 : Infinity)
      action.clampWhenFinished = key === 'jump'
      actions[key] = action
    }

    playerRoot.add(visualRoot)
    if (actions.idle) actions.idle.play()
    onProgress?.(1, 'Ready!')

    return {
      model: visualRoot,
      mixer,
      actions,
      clipsLoaded: Object.keys(actions).length,
      chestBone: targetBones.get('Chest') ?? null,
      bones: targetBones,
    }
  })
}

/**
 * Additive rock-out performance layer applied AFTER playerAnimator.tick(dt)
 * while the player is performing on stage ('riff' / 'climax').
 * Drives rhythmic 118 BPM sway/headbang, fretting hand pose, and strumming arm.
 */
export function createStagePerformance(bones) {
  if (!bones) return { update() {} }

  const spine = bones.get('Spine') ?? null
  const chest = bones.get('Chest') ?? null
  const head = bones.get('Head') ?? null
  const lArm = bones.get('LeftArm') ?? null
  const lFore = bones.get('LeftForeArm') ?? null
  const rArm = bones.get('RightArm') ?? null
  const rFore = bones.get('RightForeArm') ?? null

  const euler = new THREE.Euler()
  const qDelta = new THREE.Quaternion()
  const qId = new THREE.Quaternion()
  let weight = 0

  function addRot(bone, rx, ry, rz, w) {
    if (!bone || w <= 0.001) return
    euler.set(rx, ry, rz)
    qDelta.setFromEuler(euler)
    if (w < 0.999) qDelta.slerp(qId, 1 - w)
    bone.quaternion.multiply(qDelta)
  }

  return {
    update(elapsed, dt, active, strumPulse = 0) {
      const targetW = active ? 1 : 0
      weight = THREE.MathUtils.lerp(weight, targetW, 1 - Math.exp(-5.5 * dt))
      if (weight <= 0.002) return

      const beat = elapsed * Math.PI * 2 * (118 / 60)
      const groove = Math.sin(beat * 0.5)
      const kick = Math.sin(beat)
      const strumWave = Math.sin(beat * 2) * 0.14
      const hitSwing = strumPulse * 0.42

      // Body groove & energetic headbang
      addRot(spine, 0.06 + Math.abs(groove) * 0.05, groove * 0.12, groove * 0.05, weight)
      addRot(chest, 0.05 + strumPulse * 0.08, -groove * 0.08, groove * 0.04, weight)
      addRot(head, 0.12 + Math.abs(kick) * 0.18 + strumPulse * 0.22, groove * 0.1, 0, weight)

      // Left arm raised inward to fret the front-mounted guitar neck
      addRot(lArm, -0.78, 0.36, -0.18, weight)
      addRot(lFore, -0.72, 0.18, 0.28, weight)

      // Right arm positioned across guitar body with continuous + reactive strumming
      addRot(rArm, -0.68 - strumPulse * 0.12, -0.28, 0.24, weight)
      addRot(rFore, -0.65 + strumWave + hitSwing, -0.12, -0.35 - strumWave * 0.8 - hitSwing * 0.6, weight)
    },
  }
}

/**
 * Mounts the detailed electric guitar onto the player's Chest bone (scale 82
 * compensates for FBX 0.01 cm->m root scaling). Transitions smoothly between
 * 'back' (slung across shoulders while exploring) and 'front' (stage riff).
 */
export function createEquippedGuitar(chestBone, guitarMesh) {
  if (!chestBone || !guitarMesh) {
    return { setEquipped() {}, setMode() {}, update() {} }
  }

  const mount = new THREE.Group()
  mount.name = 'EquippedGuitarMount'
  mount.scale.setScalar(82)
  mount.visible = false

  // Dark leather strap loop around torso/shoulder
  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.024, 6, 18),
    new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.85 }),
  )
  strap.scale.set(0.62, 1.35, 0.8)
  strap.position.set(-0.04, 0.16, 0.06)
  strap.rotation.set(0.1, 0.35, 0.45)
  mount.add(strap)

  guitarMesh.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true
      c.receiveShadow = true
    }
  })
  mount.add(guitarMesh)
  chestBone.add(mount)

  const poses = {
    back: {
      pos: new THREE.Vector3(2, -16, -15),
      euler: new THREE.Euler(0.08, Math.PI, -0.58),
    },
    front: {
      pos: new THREE.Vector3(2, -26, 20),
      euler: new THREE.Euler(0.08, 0.18, -1.25),
    },
  }

  let mode = 'back'
  mount.position.copy(poses.back.pos)
  mount.quaternion.setFromEuler(poses.back.euler)
  const targetQuat = new THREE.Quaternion()
  const strumQuat = new THREE.Quaternion()
  const strumEuler = new THREE.Euler()

  return {
    setEquipped(v) {
      mount.visible = Boolean(v)
    },
    setMode(m) {
      mode = m === 'front' ? 'front' : 'back'
    },
    update(dt, strumPulse = 0) {
      if (!mount.visible) return
      const p = poses[mode]
      const blend = 1 - Math.exp(-7 * dt)
      mount.position.lerp(p.pos, blend)
      targetQuat.setFromEuler(p.euler)
      if (mode === 'front' && strumPulse > 0.001) {
        strumEuler.set(0, 0, Math.sin(strumPulse * 14) * strumPulse * 0.16)
        strumQuat.setFromEuler(strumEuler)
        targetQuat.multiply(strumQuat)
      }
      mount.quaternion.slerp(targetQuat, blend)
    },
  }
}

export class PlayerAnimator {
  constructor(mixer, actions) {
    this.mixer = mixer
    this.actions = actions
    this.current = null
    this.jumpAction = actions.jump ?? null
    this.jumpStartOffset = CONFIG.character.jumpStartOffset ?? 0
    this.jumpTimeScale = CONFIG.character.jumpTimeScale ?? 1

    if (actions.idle) {
      actions.idle.reset().play()
      this.current = 'idle'
    }
  }

  play(key, fade = CONFIG.character.fadeDuration) {
    const next = this.actions[key]
    if (!next || this.current === key) return

    const prevKey = this.current
    const prev = prevKey ? this.actions[prevKey] : null

    next.reset()
    next.setEffectiveTimeScale(1)
    next.setEffectiveWeight(1)

    const isLocomotionSwap =
      (prevKey === 'walk' && key === 'run') || (prevKey === 'run' && key === 'walk')
    if (isLocomotionSwap && prev) {
      const prevDur = prev.getClip()?.duration ?? 0
      const nextDur = next.getClip()?.duration ?? 0
      if (prevDur > 0 && nextDur > 0) {
        const phase = (((prev.time % prevDur) + prevDur) % prevDur) / prevDur
        next.time = phase * nextDur
      }
    }

    next.play()
    if (prev && prev !== next) prev.crossFadeTo(next, fade, false)
    this.current = key
  }

  triggerJump() {
    if (!this.jumpAction) return
    const clipDur = this.jumpAction.getClip()?.duration ?? 0
    const startOffset =
      clipDur > 0.1 ? Math.min(this.jumpStartOffset, Math.max(0, clipDur - 0.05)) : 0

    this.jumpAction.reset()
    this.jumpAction.time = startOffset
    this.jumpAction.setEffectiveTimeScale(this.jumpTimeScale)
    this.jumpAction.setEffectiveWeight(1)
    this.jumpAction.play()

    const prev = this.current ? this.actions[this.current] : null
    if (prev && prev !== this.jumpAction) prev.crossFadeTo(this.jumpAction, 0.1, false)
    this.current = 'jump'
  }

  update(s) {
    if (s.justJumped) this.triggerJump()
    if (!s.grounded) {
      if (this.current !== 'jump') this.triggerJump()
      return
    }

    const landingFade = this.current === 'jump' ? 0.13 : CONFIG.character.fadeDuration
    if (s.moving) {
      const targetKey = s.sprinting ? 'run' : 'walk'
      this.play(targetKey, landingFade)
      if (typeof s.speed === 'number') {
        const refSpeed = targetKey === 'run' ? CONFIG.movement.sprintSpeed : CONFIG.movement.walkSpeed
        const action = this.actions[targetKey]
        if (action && refSpeed > 0) {
          action.setEffectiveTimeScale(THREE.MathUtils.clamp(s.speed / refSpeed, 0.75, 1.35))
        }
      }
    } else {
      this.play('idle', landingFade)
    }
  }

  tick(dt) {
    this.mixer.update(dt)
  }
}
