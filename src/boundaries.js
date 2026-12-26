import * as THREE from 'three'
import { CONFIG } from './config.js'

// ---------------------------------------------------------------------------
// Boundaries & support surfaces
// Handles:
//   - Horizontal circle-vs-AABB collision against walls & solid props
//   - Smooth step-up onto props shorter than `stepHeight` (e.g. stage steps)
//   - Walkable surfaces (floor, stage ramp, stage deck, climbable crates)
//   - Ray/segment collision against walls for the indoor third-person camera
// ---------------------------------------------------------------------------
export function createBoundaries({ wallBoxes = [], solidBoxes = [], ramps = [], extraWallBoxes = [] } = {}) {
  const stepHeight = CONFIG.movement.stepHeight

  // Mutable dynamic boxes (e.g., velvet rope barrier that opens once Jason moves)
  const dynamicBoxes = []

  function addDynamicBox(box) {
    dynamicBoxes.push(box)
    return box
  }

  /**
   * Computes the highest walkable surface beneath the player's footprint.
   * Only considers surfaces at or below `currentY + stepHeight` so the player
   * can step onto the stage ramp or land cleanly on crates they jump above,
   * without teleporting straight through the side of a tall box.
   */
  function getSupportHeight(pos, radius, currentY) {
    let bestY = 0
    const pad = radius * 0.45

    // Ramps (linearly interpolated Y along Z or X)
    for (const r of ramps) {
      if (
        pos.x + pad >= r.minX &&
        pos.x - pad <= r.maxX &&
        pos.z + pad >= r.minZ &&
        pos.z - pad <= r.maxZ
      ) {
        let t = 0
        if (r.axis === 'z') {
          t = THREE.MathUtils.clamp((pos.z - r.minZ) / (r.maxZ - r.minZ), 0, 1)
        } else {
          t = THREE.MathUtils.clamp((pos.x - r.minX) / (r.maxX - r.minX), 0, 1)
        }
        const h = THREE.MathUtils.lerp(r.startY, r.endY, t)
        if (h <= currentY + stepHeight + 0.12 && h > bestY) {
          bestY = h
        }
      }
    }

    // Solid walkable tops (stage deck, flight cases, crates, low tables)
    for (const b of solidBoxes) {
      if (!b.walkable) continue
      if (
        pos.x + pad >= b.minX &&
        pos.x - pad <= b.maxX &&
        pos.z + pad >= b.minZ &&
        pos.z - pad <= b.maxZ
      ) {
        if (b.maxY <= currentY + stepHeight + 0.08 && b.maxY > bestY) {
          bestY = b.maxY
        }
      }
    }

    return bestY
  }

  function resolveAgainstBox(position, radius, box) {
    // Allow walking smoothly over surfaces up to stepHeight above current feet
    if (box.walkable && position.y + stepHeight >= box.maxY) return false
    if (position.y >= box.maxY - 0.02) return false
    if (position.y + CONFIG.player.height <= box.minY) return false

    const closestX = THREE.MathUtils.clamp(position.x, box.minX, box.maxX)
    const closestZ = THREE.MathUtils.clamp(position.z, box.minZ, box.maxZ)
    const dx = position.x - closestX
    const dz = position.z - closestZ
    const distSq = dx * dx + dz * dz

    if (distSq >= radius * radius) return false

    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq)
      const push = radius - dist
      position.x += (dx / dist) * push
      position.z += (dz / dist) * push
    } else {
      // Eject along shallowest axis if center is inside
      const toMinX = position.x - box.minX
      const toMaxX = box.maxX - position.x
      const toMinZ = position.z - box.minZ
      const toMaxZ = box.maxZ - position.z
      const minPen = Math.min(toMinX, toMaxX, toMinZ, toMaxZ)

      if (minPen === toMinX) position.x = box.minX - radius
      else if (minPen === toMaxX) position.x = box.maxX + radius
      else if (minPen === toMinZ) position.z = box.minZ - radius
      else position.z = box.maxZ + radius
    }

    return true
  }

  function resolve(position, radius) {
    let corrected = false
    for (const b of wallBoxes) {
      if (resolveAgainstBox(position, radius, b)) corrected = true
    }
    for (const b of solidBoxes) {
      if (resolveAgainstBox(position, radius, b)) corrected = true
    }
    for (const b of dynamicBoxes) {
      if (!b.active) continue
      if (resolveAgainstBox(position, radius, b)) corrected = true
    }
    return corrected
  }

  /**
   * Slab-method ray-vs-AABB intersection returning distance t in [0, maxDist]
   * or null if no hit. Used to pull the third-person camera safely inside
   * indoor brick walls.
   */
  const cameraWalls = [...wallBoxes, ...extraWallBoxes]
  const tmpDir = new THREE.Vector3()

  function clampCameraPosition(origin, desired, margin = CONFIG.camera.wallMargin) {
    tmpDir.subVectors(desired, origin)
    const maxDist = tmpDir.length()
    if (maxDist < 1e-4) return desired.clone()
    tmpDir.divideScalar(maxDist)

    let closestT = maxDist

    for (const b of cameraWalls) {
      // Skip boxes shorter than 1.6m (don't aggressively yank camera on low bars)
      if (b.maxY < 1.6) continue

      let tMin = 0
      let tMax = closestT

      // X slab
      if (Math.abs(tmpDir.x) < 1e-7) {
        if (origin.x < b.minX || origin.x > b.maxX) continue
      } else {
        const inv = 1 / tmpDir.x
        let t1 = (b.minX - origin.x) * inv
        let t2 = (b.maxX - origin.x) * inv
        if (t1 > t2) [t1, t2] = [t2, t1]
        tMin = Math.max(tMin, t1)
        tMax = Math.min(tMax, t2)
        if (tMin > tMax) continue
      }

      // Y slab
      if (Math.abs(tmpDir.y) < 1e-7) {
        if (origin.y < b.minY || origin.y > b.maxY) continue
      } else {
        const inv = 1 / tmpDir.y
        let t1 = (b.minY - origin.y) * inv
        let t2 = (b.maxY - origin.y) * inv
        if (t1 > t2) [t1, t2] = [t2, t1]
        tMin = Math.max(tMin, t1)
        tMax = Math.min(tMax, t2)
        if (tMin > tMax) continue
      }

      // Z slab
      if (Math.abs(tmpDir.z) < 1e-7) {
        if (origin.z < b.minZ || origin.z > b.maxZ) continue
      } else {
        const inv = 1 / tmpDir.z
        let t1 = (b.minZ - origin.z) * inv
        let t2 = (b.maxZ - origin.z) * inv
        if (t1 > t2) [t1, t2] = [t2, t1]
        tMin = Math.max(tMin, t1)
        tMax = Math.min(tMax, t2)
        if (tMin > tMax) continue
      }

      if (tMin >= 0 && tMin < closestT) {
        closestT = tMin
      }
    }

    const safeDist =
      closestT < maxDist
        ? Math.max(CONFIG.camera.minDistance, closestT - margin)
        : maxDist

    const out = origin.clone().addScaledVector(tmpDir, safeDist)
    out.y = Math.min(out.y, CONFIG.camera.ceilingLimit)
    out.y = Math.max(out.y, 0.55)
    return out
  }

  return {
    wallBoxes,
    solidBoxes,
    ramps,
    dynamicBoxes,
    addDynamicBox,
    getSupportHeight,
    resolve,
    clampCameraPosition,
  }
}
