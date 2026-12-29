// Verifies core gameplay bug fixes:
//   - Pedal cannot be picked up from the floor (must climb flight cases)
//   - Floor collectibles remain reachable from y = 0
//   - Stage gate barrier is tall enough to prevent vault-jumping
//
//   node scripts/check-gameplay.mjs
import * as THREE from 'three'
import { CONFIG } from '../src/config.js'
import { COLLECTIBLE_DEFS, ALT_LOCATIONS, checkPickups } from '../src/collectibles.js'
import { createNPCs } from '../src/npc.js'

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

// 5. Stage gate barrier anti-vault check (mock minimal scene + FBXLoader stubs)
globalThis.window = globalThis
globalThis.self = globalThis
class FakeImage {
  constructor() { this.style = {} }
  addEventListener() {}
  removeEventListener() {}
}
globalThis.Image = FakeImage
globalThis.document = {
  createElementNS: () => new FakeImage(),
  createElement: () => new FakeImage(),
}
globalThis.Request = class { constructor(url) { this.url = url } }
globalThis.fetch = () => new Promise(() => {}) // prevent Node fetch on relative 'models/*.fbx'
const mockScene = new THREE.Scene()
const npcSystem = createNPCs(mockScene, items.length)
assert(
  npcSystem.gateBox.maxY >= 3.5,
  `gateBox.maxY too low (${npcSystem.gateBox.maxY}); player could vault-jump over it`,
)

console.log(
  `PASS: pickupHeightTolerance=${CONFIG.collectibles.pickupHeightTolerance}, pedal floor=blocked / case-top=ok, floor items=ok, gateBox.maxY=${npcSystem.gateBox.maxY}.`,
)
