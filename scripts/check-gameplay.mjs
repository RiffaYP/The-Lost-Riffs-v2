// Verifies core gameplay bug fixes:
//   - Pedal cannot be picked up from the floor (must climb flight cases)
//   - Floor collectibles remain reachable from y = 0
//   - Stage gate barrier is tall enough to prevent vault-jumping
//
//   node scripts/check-gameplay.mjs
import * as THREE from 'three'
import { CONFIG } from '../src/config.js'
import { COLLECTIBLE_DEFS, checkPickups } from '../src/collectibles.js'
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

// 4. Floor collectibles MUST be reachable from floor (y = 0)
for (const id of ['guitar', 'interface', 'phone']) {
  const item = items.find((i) => i.id === id)
  assert(!!item, `missing ${id} collectible def`)
  const hit = checkPickups([item], new THREE.Vector3(item.position.x, 0, item.position.z))
  assert(hit.length === 1 && hit[0].id === id, `${id} should be reachable from floor y = 0`)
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
