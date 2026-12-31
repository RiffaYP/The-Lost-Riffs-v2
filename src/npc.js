import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { CONFIG } from './config.js'
import { dampAngle } from './utils.js'

// ---------------------------------------------------------------------------
// Real Mixamo-rigged NPCs: Emma (Merch Illustrator) & Jason (Stage Bouncer)
// Uses compressed WebP-embedded FBX models (~3.3 MB each) sharing Idle.fbx
// and Walking_male.fbx natively (exact same 65-bone mixamorig:* skeleton).
// ---------------------------------------------------------------------------

export const NPC_DEFS = [
  {
    id: 'emma',
    name: 'Emma',
    role: 'Merch Illustrator',
    position: new THREE.Vector3(-15.8, 0, 4.9),
    facing: Math.PI * 0.65,
    blocksPlayer: true,
    getDialogue: (items, { jasonSteppedAside = false } = {}) => {
      const missing = items.filter((i) => !i.collected)
      if (missing.length === 0) {
        if (jasonSteppedAside) {
          return 'Jason dropped the rope — the stage is all yours! Go tear it up out there!'
        }
        return "You've got everything! Go talk to Jason by the stage gate — he'll drop the velvet rope. Tear it up out there!"
      }
      const next = missing[0]
      const hint = next.zoneHint ?? 'somewhere in the club'
      if (next.id === 'guitar' && next.locked) {
        return `Still missing ${missing.length} piece(s). Your Guitar is locked in its case at ${hint} — check the setlist note on the Green Room coffee table for the 3-digit code!`
      }
      if (next.id === 'interface' && next.locked) {
        return `Still missing ${missing.length} piece(s). Your Audio Interface is patched in at ${hint} — flip all 3 switches OFF on the patchbay to safely unplug it.`
      }
      if (next.id === 'pedal') {
        return `Still missing ${missing.length} piece(s). Your Distortion Pedal is sitting at ${hint} — hop up onto the flight case to grab it.`
      }
      return `Still missing ${missing.length} piece(s). Try checking ${hint} for your ${next.label}.`
    },
  },
  {
    id: 'jason',
    name: 'Jason',
    role: 'Stage Bouncer',
    position: new THREE.Vector3(0, 0, 7.1),
    facing: Math.PI, // Faces -Z toward Main Hall
    blocksPlayer: true,
    getDialogue: (items) => {
      const found = items.filter((i) => i.collected).length
      if (found >= items.length) {
        return "All 4 pieces accounted for. I'm dropping the rope — stage is all yours. Go melt some faces."
      }
      return `Hold up. No one hits The Basement stage half-geared. You've only got ${found}/${items.length} — grab the rest and come back. (Ask Emma at the Merch Table if you need a lead.)`
    },
  },
]

// Shared loader & cached animation clip promises
let sharedLoader = null
const clipCache = new Map()

function getLoader() {
  if (!sharedLoader) sharedLoader = new FBXLoader()
  return sharedLoader
}

function loadClipOnce(url) {
  if (!clipCache.has(url)) {
    const p = new Promise((resolve) => {
      getLoader().load(
        url,
        (fbx) => resolve(fbx.animations?.[0] ?? null),
        undefined,
        (err) => {
          console.error(`[npc] failed to load clip ${url}`, err)
          resolve(null)
        },
      )
    })
    clipCache.set(url, p)
  }
  return clipCache.get(url)
}

/**
 * Strips horizontal X/Z root-motion drift from a Mixamo clip's Hips.position
 * track so NPCs stay anchored cleanly to their group transform.
 */
function makeInPlaceClip(clip, name) {
  const clone = clip.clone()
  clone.name = name
  for (const track of clone.tracks) {
    if (!track.name.endsWith('.position')) continue
    if (!/Hips\.position$/i.test(track.name)) continue
    const vals = track.values
    if (vals.length >= 3) {
      const restX = vals[0]
      const restZ = vals[2]
      for (let i = 0; i < vals.length; i += 3) {
        vals[i] = restX
        vals[i + 2] = restZ
      }
    }
  }
  return clone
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

function findHeadBone(root) {
  let found = null
  root.traverse((o) => {
    if (found || !o.isBone) return
    if (o.name === 'mixamorig:Head' || o.name === 'mixamorigHead' || o.name === 'Head') {
      found = o
    }
  })
  return found
}

function configureNpcMaterials(model) {
  model.traverse((child) => {
    if (!(child.isMesh || child.isSkinnedMesh)) return
    child.castShadow = true
    child.receiveShadow = true
    child.frustumCulled = false
    const mats = Array.isArray(child.material) ? child.material : [child.material]
    for (const m of mats) {
      if (!m) continue
      // Keep DoubleSide only for hair/lace alpha cards; opaque skin/clothes use FrontSide.
      const isAlphaCard = Boolean(m.transparent || m.alphaMap)
      m.side = isAlphaCard ? THREE.DoubleSide : THREE.FrontSide
      if (isAlphaCard && m.alphaTest === 0 && m.alphaMap) m.alphaTest = 0.25
    }
  })
}

export function createNPCs(scene, totalGear) {
  // Dynamic gate barrier across the 6m stage gate while Jason blocks entry
  const gateBox = {
    minX: -3.0,
    maxX: 3.0,
    minY: 0,
    maxY: 4.0,
    minZ: 7.25,
    maxZ: 7.95,
    walkable: false,
    active: true,
    label: 'stage-gate-rope',
  }

  const idlePromise = loadClipOnce(CONFIG.assets.animations.idle)
  const walkPromise = loadClipOnce(CONFIG.assets.animations.walk)

  const loadPromises = []

  const npcs = NPC_DEFS.map((def) => {
    const group = new THREE.Group()
    group.name = `NPC_${def.id}`
    group.position.copy(def.position)
    group.rotation.y = def.facing
    scene.add(group)

    const isDynamic = typeof def.blocksPlayer === 'function'
    const record = {
      ...def,
      mesh: group,
      model: null,
      mixer: null,
      idleAction: null,
      walkAction: null,
      activeAnim: null,
      headBone: null,
      headYawOffset: 0,
      modelLoaded: false,
      homePosition: def.position.clone(),
      targetPosition: def.position.clone(),
      homeFacing: def.facing,
      colliderRadius: CONFIG.npc.colliderRadius,
      isDynamicBlocker: isDynamic,
      isBlocking: isDynamic ? true : def.blocksPlayer,
      hasSteppedAside: false,
      isWalking: false,
      talkingTimer: 0,
    }

    const url = CONFIG.assets.npcModels[def.id]
    if (url) {
      const p = new Promise((resolve) => {
        getLoader().load(
          url,
          async (fbx) => {
            fbx.name = `${def.id}_model`
            fbx.scale.setScalar(CONFIG.character.npcScale)
            configureNpcMaterials(fbx)
            fbx.updateMatrixWorld(true)

            // Ground feet cleanly at y = 0
            const minY = computeVertexMinY(fbx)
            if (Number.isFinite(minY) && Math.abs(minY) > 0.004) {
              fbx.position.y -= minY
            }

            group.add(fbx)
            record.model = fbx
            record.headBone = findHeadBone(fbx)

            const mixer = new THREE.AnimationMixer(fbx)
            record.mixer = mixer

            const [idleClip, walkClip] = await Promise.all([idlePromise, walkPromise])
            if (idleClip) {
              const inPlaceIdle = makeInPlaceClip(idleClip, `${def.id}_idle`)
              const idleAction = mixer.clipAction(inPlaceIdle)
              idleAction.setLoop(THREE.LoopRepeat, Infinity)
              idleAction.play()
              record.idleAction = idleAction
              record.activeAnim = 'idle'
            }
            if (walkClip) {
              const inPlaceWalk = makeInPlaceClip(walkClip, `${def.id}_walk`)
              const walkAction = mixer.clipAction(inPlaceWalk)
              walkAction.setLoop(THREE.LoopRepeat, Infinity)
              record.walkAction = walkAction
            }

            record.modelLoaded = true
            resolve(record)
          },
          undefined,
          (err) => {
            console.error(`[npc] failed to load ${url}`, err)
            resolve(record)
          },
        )
      })
      loadPromises.push(p)
    }

    return record
  })

  function crossfadeNpc(npc, targetKey, duration = 0.25) {
    if (npc.activeAnim === targetKey) return
    const next = targetKey === 'walk' ? npc.walkAction : npc.idleAction
    const prev = npc.activeAnim === 'walk' ? npc.walkAction : npc.idleAction
    if (!next) return
    next.reset().setEffectiveWeight(1).play()
    if (prev && prev !== next) prev.crossFadeTo(next, duration, false)
    npc.activeAnim = targetKey
  }

  return {
    npcs,
    gateBox,
    whenReady: () => Promise.all(loadPromises),

    updateColliders(gearCount) {
      for (const npc of npcs) {
        if (npc.hasSteppedAside) {
          npc.isBlocking = false
          continue
        }
        npc.isBlocking = npc.isDynamicBlocker
          ? npc.blocksPlayer(gearCount, totalGear)
          : npc.blocksPlayer
      }
    },

    stepAside(npc, offsetX = 3.55) {
      npc.hasSteppedAside = true
      npc.isBlocking = false
      npc.colliderRadius = 0
      npc.isWalking = true
      npc.targetPosition.set(
        npc.homePosition.x + offsetX,
        npc.homePosition.y,
        npc.homePosition.z - 0.5,
      )
      gateBox.active = false
      crossfadeNpc(npc, 'walk', 0.22)
    },

    triggerTalk(npc) {
      npc.talkingTimer = 2.6
    },

    getNearest(playerPos) {
      const maxSq = CONFIG.npc.interactRadius * CONFIG.npc.interactRadius
      let best = null
      let bestSq = maxSq
      for (const npc of npcs) {
        const dx = npc.mesh.position.x - playerPos.x
        const dz = npc.mesh.position.z - playerPos.z
        const dSq = dx * dx + dz * dz
        if (dSq <= bestSq) {
          bestSq = dSq
          best = npc
        }
      }
      return best
    },

    resolveCollision(playerPos) {
      let corrected = false
      for (const npc of npcs) {
        if (!npc.isBlocking) continue
        const minDist = npc.colliderRadius + CONFIG.player.radius
        let dx = playerPos.x - npc.mesh.position.x
        let dz = playerPos.z - npc.mesh.position.z
        const distSq = dx * dx + dz * dz
        if (distSq >= minDist * minDist) continue

        let dist = Math.sqrt(distSq)
        if (dist < 1e-5) {
          dx = 0
          dz = -1
          dist = 1
        }
        const push = minDist - dist
        playerPos.x += (dx / dist) * push
        playerPos.z += (dz / dist) * push
        corrected = true
      }
      return corrected
    },

    update(elapsed, dt, playerPos) {
      const lookSq = CONFIG.npc.lookRadius * CONFIG.npc.lookRadius
      const walkSpeed = 1.65

      for (const npc of npcs) {
        // 1. Walk step-aside logic (Jason moving out of stage gate)
        if (npc.isWalking) {
          const toTargetX = npc.targetPosition.x - npc.mesh.position.x
          const toTargetZ = npc.targetPosition.z - npc.mesh.position.z
          const dist = Math.hypot(toTargetX, toTargetZ)
          if (dist <= 0.08) {
            npc.mesh.position.copy(npc.targetPosition)
            npc.isWalking = false
            crossfadeNpc(npc, 'idle', 0.28)
          } else {
            const step = Math.min(dist, walkSpeed * dt)
            npc.mesh.position.x += (toTargetX / dist) * step
            npc.mesh.position.z += (toTargetZ / dist) * step
            const walkYaw = Math.atan2(toTargetX, toTargetZ)
            npc.mesh.rotation.y = dampAngle(npc.mesh.rotation.y, walkYaw, 7, dt)
          }
        } else if (npc.hasSteppedAside) {
          // Turn politely back to watch the player walk onto the stage
          const desiredFacing = Math.atan2(-1, -0.35)
          npc.mesh.rotation.y = dampAngle(npc.mesh.rotation.y, desiredFacing, 4, dt)
        }

        if (npc.talkingTimer > 0) npc.talkingTimer = Math.max(0, npc.talkingTimer - dt)

        // 2. Advance Mixamo AnimationMixer FIRST
        if (npc.mixer) {
          npc.mixer.update(dt)
        }

        // 3. Layer gentle damped head-look offset on top of animated Head bone
        if (npc.headBone) {
          const dx = playerPos.x - npc.mesh.position.x
          const dz = playerPos.z - npc.mesh.position.z
          let targetOffset = 0
          if (dx * dx + dz * dz <= lookSq && !npc.isWalking) {
            const desiredWorld = Math.atan2(dx, dz)
            let localYaw = desiredWorld - npc.mesh.rotation.y
            while (localYaw > Math.PI) localYaw -= Math.PI * 2
            while (localYaw < -Math.PI) localYaw += Math.PI * 2
            targetOffset = THREE.MathUtils.clamp(localYaw, -0.58, 0.58)
          }
          npc.headYawOffset = dampAngle(npc.headYawOffset, targetOffset, 4.5, dt)
          npc.headBone.rotation.y += npc.headYawOffset
        }
      }
    },
  }
}
