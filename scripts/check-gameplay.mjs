// Verifies core gameplay bug fixes:
//   - Pedal cannot be picked up from the floor (must climb flight cases)
//   - Floor collectibles remain reachable from y = 0
//   - Stage gate barrier is tall enough to prevent vault-jumping
//
//   node scripts/check-gameplay.mjs
import * as THREE from 'three'
import { CONFIG, isOnStageDeck } from '../src/config.js'
import { COLLECTIBLE_DEFS, ALT_LOCATIONS, checkPickups } from '../src/collectibles.js'
import { createNPCs } from '../src/npc.js'
import { createBoundaries } from '../src/boundaries.js'

const assert = (cond, msg) => {
  if (!cond) {
    console.error('FAIL:', msg)
    process.exit(1)
  }
}

// 1. Height tolerance constant check
assert(
  CONFIG.collectibles.pickupHeightTolerance === 0.85,
  `expected pickupHeightTolerance === 0.85, got ${CONFIG.collectibles.pickupHeightTolerance}`,
)

// Build lightweight mock collectible items using real COLLECTIBLE_DEFS positions
const items = COLLECTIBLE_DEFS.map((def) => ({
  ...def,
  collected: false,
  mesh: { position: def.position.clone() },
}))

const pedal = items.find((i) => i.id === 'pedal')
assert(!!pedal, 'missing pedal collectible def')

// 2. Pedal must NOT be reachable from floor (y = 0)
const floorPedalCheck = checkPickups([pedal], new THREE.Vector3(pedal.position.x, 0, pedal.position.z))
assert(floorPedalCheck.length === 0, 'pedal should NOT be picked up from floor y = 0')

// 3. Pedal MUST be reachable when standing on the 1.3m flight-case top
const topPedalCheck = checkPickups([pedal], new THREE.Vector3(pedal.position.x, 1.3, pedal.position.z))
assert(topPedalCheck.length === 1 && topPedalCheck[0].id === 'pedal', 'pedal SHOULD be picked up from y = 1.3')

// 4. Floor collectibles MUST be reachable from floor (y = 0) when unlocked
for (const id of ['guitar', 'interface', 'phone']) {
  const item = items.find((i) => i.id === id)
  assert(!!item, `missing ${id} collectible def`)
  const hit = checkPickups([{ ...item, locked: false }], new THREE.Vector3(item.position.x, 0, item.position.z))
  assert(hit.length === 1 && hit[0].id === id, `${id} should be reachable from floor y = 0 when unlocked`)
}

// 4b. Locked items must be skipped by checkPickups until unlocked
const lockedGuitar = { ...items.find((i) => i.id === 'guitar'), locked: true }
assert(
  checkPickups([lockedGuitar], new THREE.Vector3(lockedGuitar.position.x, 0, lockedGuitar.position.z)).length === 0,
  'locked guitar should NOT be auto-picked up before unlocking',
)
assert(
  checkPickups([{ ...lockedGuitar, locked: false }], new THREE.Vector3(lockedGuitar.position.x, 0, lockedGuitar.position.z)).length === 1,
  'unlocked guitar SHOULD be picked up',
)

// 4c. Shuffle Gear ALT_LOCATIONS must define 3 valid unobstructed, reachable spots per item
const bobAmp = CONFIG.collectibles.bobAmplitude
const w = CONFIG.world
const pedalCrateHeights = [1.3, 1.1, 1.2]
for (const id of ['guitar', 'pedal', 'interface', 'phone']) {
  const spots = ALT_LOCATIONS[id]
  assert(Array.isArray(spots) && spots.length === 3, `expected 3 ALT_LOCATIONS for ${id}`)
  spots.forEach((s, idx) => {
    assert(s.position && Number.isFinite(s.position.x) && Number.isFinite(s.position.y) && Number.isFinite(s.position.z), `invalid spot pos for ${id}[${idx}]`)
    assert(typeof s.ringY === 'number' && typeof s.zoneHint === 'string' && s.zoneHint.length > 0, `invalid spot metadata for ${id}[${idx}]`)
    assert(
      s.position.x > w.minX + 0.6 && s.position.x < w.maxX - 0.6 &&
      s.position.z > w.minZ + 0.6 && s.position.z < w.maxZ - 0.6,
      `${id}[${idx}] out of world bounds`,
    )

    const lowPos = s.position.clone().setY(s.position.y - bobAmp)
    const highPos = s.position.clone().setY(s.position.y + bobAmp)
    if (id === 'pedal') {
      const lowMock = { id, collected: false, locked: false, mesh: { position: lowPos } }
      const highMock = { id, collected: false, locked: false, mesh: { position: highPos } }
      assert(
        checkPickups([lowMock], new THREE.Vector3(s.position.x, 0, s.position.z)).length === 0,
        `pedal[${idx}] should NOT be reachable from floor y=0 even at lowest bob (${lowPos.y.toFixed(2)})`,
      )
      const crateY = pedalCrateHeights[idx]
      assert(
        checkPickups([lowMock], new THREE.Vector3(s.position.x, crateY, s.position.z)).length === 1 &&
        checkPickups([highMock], new THREE.Vector3(s.position.x, crateY, s.position.z)).length === 1,
        `pedal[${idx}] should be reachable from crate top y=${crateY} across full bob range`,
      )
    } else {
      const lowMock = { id, collected: false, locked: false, mesh: { position: lowPos } }
      const highMock = { id, collected: false, locked: false, mesh: { position: highPos } }
      assert(
        checkPickups([lowMock], new THREE.Vector3(s.position.x, 0, s.position.z)).length === 1 &&
        checkPickups([highMock], new THREE.Vector3(s.position.x, 0, s.position.z)).length === 1,
        `${id}[${idx}] should be reachable from floor y=0 across full bob range`,
      )
    }
  })
}

// 5. Stage gate barrier anti-vault & full world flank bypass check
const fakeCtx = new Proxy(
  {},
  {
    get: (_t, p) => {
      if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => ({ addColorStop() {} })
      return () => {}
    },
  },
)
globalThis.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {} }
globalThis.self = globalThis
class FakeImage {
  constructor() { this.style = {} }
  addEventListener() {}
  removeEventListener() {}
}
globalThis.Image = FakeImage
globalThis.document = {
  createElementNS: () => new FakeImage(),
  createElement: () => ({ width: 512, height: 512, style: {}, getContext: () => fakeCtx, addEventListener() {}, removeEventListener() {} }),
}
globalThis.Request = class { constructor(url) { this.url = url } }
globalThis.fetch = () => new Promise(() => {}) // prevent Node fetch on relative 'models/*.fbx'

const { createWorld } = await import('../src/world.js')
const mockScene = new THREE.Scene()
const world = createWorld(mockScene, 'high')
const npcSystem = createNPCs(mockScene, items.length)
assert(
  npcSystem.gateBox.maxY >= 3.5,
  `gateBox.maxY too low (${npcSystem.gateBox.maxY}); player could vault-jump over it`,
)

// Every solid collider must have non-negative minY and valid extents
for (const b of world.solidBoxes) {
  assert(b.minY >= -0.01, `solidBox ${b.label} has negative minY=${b.minY}`)
  assert(b.maxY > b.minY && b.maxX > b.minX && b.maxZ > b.minZ, `solidBox ${b.label} has invalid extents`)
}

// Jason must stay solid at 4/4 gear until he steps aside
const jason = npcSystem.npcs.find((n) => n.id === 'jason')
assert(!!jason, 'missing Jason NPC')
npcSystem.updateColliders(items.length)
assert(jason.isBlocking === true, 'Jason should remain blocking at 4/4 gear before stepping aside')

const bounds = createBoundaries({
  wallBoxes: world.wallBoxes,
  solidBoxes: world.solidBoxes,
  ramps: world.ramps,
})
bounds.addDynamicBox(npcSystem.gateBox)

function walkPath(points) {
  const pos = new THREE.Vector3(points[0][0], 0, points[0][1])
  for (let i = 1; i < points.length; i++) {
    const tgt = new THREE.Vector3(points[i][0], 0, points[i][1])
    for (let s = 0; s < 140; s++) {
      const dir = tgt.clone().sub(pos)
      dir.y = 0
      if (dir.length() < 0.08) break
      dir.normalize().multiplyScalar(0.15)
      pos.x += dir.x
      pos.z += dir.z
      bounds.resolve(pos, CONFIG.player.radius)
      pos.y = bounds.getSupportHeight(pos, CONFIG.player.radius, pos.y)
    }
  }
  return pos
}

const westEnd = walkPath([[-12, 0], [-12, 12], [-6, 12]])
assert(!isOnStageDeck(westEnd), `west stage flank bypass succeeded at (${westEnd.x.toFixed(2)}, ${westEnd.z.toFixed(2)})`)

const eastEnd = walkPath([[14, 6], [12, 8.4], [9, 8.4], [9, 12], [6, 12]])
assert(!isOnStageDeck(eastEnd), `east stage flank bypass succeeded at (${eastEnd.x.toFixed(2)}, ${eastEnd.z.toFixed(2)})`)

const frontBlocked = walkPath([[0, 4], [0, 12]])
assert(!isOnStageDeck(frontBlocked), `front stage gate bypass succeeded while locked at (${frontBlocked.x.toFixed(2)}, ${frontBlocked.z.toFixed(2)})`)

npcSystem.stepAside(jason, 3.55)
assert(jason.isBlocking === false && npcSystem.gateBox.active === false, 'Jason/gate should open after stepAside()')

const frontOpen = walkPath([[0, 4], [0, 12]])
assert(isOnStageDeck(frontOpen), `player could not walk onto stage after gate opened (ended at ${frontOpen.x.toFixed(2)}, ${frontOpen.y.toFixed(2)}, ${frontOpen.z.toFixed(2)})`)

console.log(
  `PASS: pickupHeightTolerance=${CONFIG.collectibles.pickupHeightTolerance}, pedal floor=blocked / case-top=ok, floor items=ok, gateBox.maxY=${npcSystem.gateBox.maxY}, flanks=sealed, gateOpen=ok.`,
)
