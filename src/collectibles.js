import * as THREE from 'three'
import { CONFIG } from './config.js'
import { createPhoneScreenTexture } from './textures.js'

// ---------------------------------------------------------------------------
// Detailed multi-part 3D gear collectibles (warm amber highlights, no neon)
// ---------------------------------------------------------------------------
// Curated unobstructed spots per gear (index 0 = Classic, 1-2 = Shuffle alternates)
export const ALT_LOCATIONS = {
  guitar: [
    { position: new THREE.Vector3(19.2, 0.95, 7.6), ringY: 0.03, zoneHint: 'Green Room (behind the sofa)' },
    { position: new THREE.Vector3(14.2, 0.95, 9.8), ringY: 0.03, zoneHint: 'Green Room (near the vanity mirror)' },
    { position: new THREE.Vector3(18.6, 0.95, -4.6), ringY: 0.03, zoneHint: 'Green Room (south corner)' },
  ],
  pedal: [
    { position: new THREE.Vector3(-6.5, 2.05, -15.0), ringY: 1.32, zoneHint: 'Storage Dock (on tall flight cases)' },
    { position: new THREE.Vector3(-14.5, 1.92, -15.8), ringY: 1.12, zoneHint: 'Storage Dock (west flight-case stack)' },
    { position: new THREE.Vector3(16.2, 1.95, -14.5), ringY: 1.22, zoneHint: 'Storage Dock (east roll-up door crate)' },
  ],
  interface: [
    { position: new THREE.Vector3(2.9, 0.92, -5.5), ringY: 0.03, zoneHint: 'FOH Sound Desk (Main Hall)' },
    { position: new THREE.Vector3(-3.2, 0.92, -5.5), ringY: 0.03, zoneHint: 'FOH Sound Desk west side (Main Hall)' },
    { position: new THREE.Vector3(8.6, 0.92, -0.5), ringY: 0.03, zoneHint: 'Main Hall (east side near Backstage)' },
  ],
  phone: [
    { position: new THREE.Vector3(-16.5, 1.55, -5.0), ringY: 0.8, zoneHint: 'Dive Bar side table' },
    { position: new THREE.Vector3(-16.5, 0.95, 10.6), ringY: 0.03, zoneHint: 'Merch corner (behind the table)' },
    { position: new THREE.Vector3(14.2, 0.95, -5.2), ringY: 0.03, zoneHint: 'Green Room (south wall)' },
  ],
}

export const COLLECTIBLE_DEFS = [
  {
    id: 'guitar',
    label: 'Guitar',
    shortLabel: 'Guitar',
    zoneHint: ALT_LOCATIONS.guitar[0].zoneHint,
    color: 0xe8a44a,
    position: ALT_LOCATIONS.guitar[0].position.clone(),
    lockType: 'case',
    locked: true,
  },
  {
    id: 'pedal',
    label: 'Distortion Pedal',
    shortLabel: 'Pedal',
    zoneHint: ALT_LOCATIONS.pedal[0].zoneHint,
    color: 0xc84a36,
    position: ALT_LOCATIONS.pedal[0].position.clone(),
    lockType: null,
    locked: false,
  },
  {
    id: 'interface',
    label: 'Audio Interface',
    shortLabel: 'Interface',
    zoneHint: ALT_LOCATIONS.interface[0].zoneHint,
    color: 0xd4b06a,
    position: ALT_LOCATIONS.interface[0].position.clone(),
    lockType: 'foh',
    locked: true,
  },
  {
    id: 'phone',
    label: 'Smartphone',
    shortLabel: 'Phone',
    zoneHint: ALT_LOCATIONS.phone[0].zoneHint,
    color: 0xf0cfa0,
    position: ALT_LOCATIONS.phone[0].position.clone(),
    lockType: null,
    locked: false,
  },
]

export function buildGuitarMesh() {
  const g = new THREE.Group()
  const sunburstMat = new THREE.MeshStandardMaterial({
    color: 0xb85226,
    emissive: 0x5c240c,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.3,
  })
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.6 })
  const pickGuard = new THREE.MeshStandardMaterial({ color: 0xede0c8, roughness: 0.4 })
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.22, metalness: 0.9 })

  // Lower + upper body bouts
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), sunburstMat)
  lower.rotation.x = Math.PI / 2
  lower.position.y = -0.18
  g.add(lower)
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 18), sunburstMat)
  upper.rotation.x = Math.PI / 2
  upper.position.y = 0.14
  g.add(upper)
  // Pickguard & pickups
  const pg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.02), pickGuard)
  pg.position.set(0.06, -0.02, 0.045)
  g.add(pg)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.03), chrome)
  bridge.position.set(0, -0.22, 0.05)
  g.add(bridge)
  // Neck + headstock
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.05), darkWood)
  neck.position.set(0, 0.62, 0.01)
  g.add(neck)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.05), sunburstMat)
  head.position.set(0, 1.15, 0.01)
  head.rotation.z = -0.1
  g.add(head)
  for (let i = 0; i < 3; i++) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6), chrome)
    peg.rotation.z = Math.PI / 2
    peg.position.set(-0.09, 1.09 + i * 0.065, 0.01)
    g.add(peg)
  }
  g.rotation.z = 0.22
  return g
}

function buildPedalMesh() {
  const g = new THREE.Group()
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xa63324,
    emissive: 0x4c140c,
    emissiveIntensity: 0.45,
    roughness: 0.38,
    metalness: 0.55,
  })
  const metal = new THREE.MeshStandardMaterial({ color: 0xd0cac0, roughness: 0.25, metalness: 0.9 })
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.5 })

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.74), bodyMat)
  g.add(box)
  const footswitch = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 12), metal)
  footswitch.position.set(0, 0.14, 0.22)
  g.add(footswitch)
  for (let i = -1; i <= 1; i++) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.058, 0.07, 12), knobMat)
    knob.position.set(i * 0.16, 0.14, -0.18)
    g.add(knob)
  }
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff6633 }),
  )
  led.position.set(0, 0.13, -0.02)
  g.add(led)
  g.rotation.x = 0.18
  return g
}

function buildInterfaceMesh() {
  const g = new THREE.Group()
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.28, 0.56),
    new THREE.MeshStandardMaterial({
      color: 0x2b2926,
      emissive: 0x3b2a14,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.78,
    }),
  )
  g.add(chassis)
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a455, roughness: 0.3, metalness: 0.85 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x100e0d, roughness: 0.6 })
  // 2 XLR combo jacks
  for (const x of [-0.26, -0.04]) {
    const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 14), dark)
    jack.rotation.x = Math.PI / 2
    jack.position.set(x, 0, 0.29)
    g.add(jack)
  }
  // Metallic gain knobs
  for (const x of [0.16, 0.31]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 12), brass)
    knob.rotation.x = Math.PI / 2
    knob.position.set(x, 0.03, 0.3)
    g.add(knob)
  }
  // Warm VU meter strip
  const vu = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.04, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xffb85c }),
  )
  vu.position.set(0.23, -0.07, 0.29)
  g.add(vu)
  return g
}

function buildPhoneMesh() {
  const g = new THREE.Group()
  const screenTex = createPhoneScreenTexture()
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.78, 0.055),
    new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.3, metalness: 0.82 }),
  )
  g.add(frame)
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.7),
    new THREE.MeshBasicMaterial({ map: screenTex }),
  )
  screen.position.z = 0.03
  g.add(screen)
  const screenBack = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.7),
    new THREE.MeshBasicMaterial({ color: 0x262220 }),
  )
  screenBack.position.z = -0.03
  screenBack.rotation.y = Math.PI
  g.add(screenBack)
  return g
}

function createCollectibleMesh(def) {
  const root = new THREE.Group()
  root.name = `Collectible_${def.id}`

  let model
  switch (def.id) {
    case 'guitar':
      model = buildGuitarMesh()
      break
    case 'pedal':
      model = buildPedalMesh()
      break
    case 'interface':
      model = buildInterfaceMesh()
      break
    case 'phone':
    default:
      model = buildPhoneMesh()
      break
  }

  model.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true
      c.receiveShadow = true
    }
  })
  root.add(model)

  // Warm rim glow pool (amber/crimson tones, no neon!)
  const light = new THREE.PointLight(def.color, 6.5, 6.5, 1.8)
  light.position.set(0, 0.1, 0)
  root.add(light)

  return root
}

export function createCollectibles(scene) {
  const cfg = CONFIG.collectibles

  const items = COLLECTIBLE_DEFS.map((def) => {
    const mesh = createCollectibleMesh(def)
    mesh.position.copy(def.position)
    scene.add(mesh)

    const initialLoc = ALT_LOCATIONS[def.id]?.[0]
    const ringY = initialLoc ? initialLoc.ringY : 0.03
    const ringColor = def.locked ? 0xc24234 : def.color
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.64, 24),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: def.locked ? 0.62 : 0.45,
        side: THREE.DoubleSide,
      }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.set(def.position.x, ringY, def.position.z)
    scene.add(ring)

    return {
      ...def,
      position: def.position.clone(),
      mesh,
      ring,
      baseY: def.position.y,
      phase: Math.random() * Math.PI * 2,
      collected: false,
      locked: Boolean(def.locked),
      lockType: def.lockType ?? null,
    }
  })

  function applyLayout(shuffled = false) {
    for (const item of items) {
      const spots = ALT_LOCATIONS[item.id]
      if (!spots || spots.length === 0) continue
      const idx = shuffled ? Math.floor(Math.random() * spots.length) : 0
      const spot = spots[idx]
      item.position.copy(spot.position)
      item.baseY = spot.position.y
      item.zoneHint = spot.zoneHint
      item.mesh.position.copy(spot.position)
      item.ring.position.set(spot.position.x, spot.ringY, spot.position.z)
    }
  }

  function getNearestLocked(playerPos, maxDist = 2.4) {
    const rSq = maxDist * maxDist
    let best = null
    let bestSq = rSq
    for (const item of items) {
      if (item.collected || !item.locked) continue
      const dx = item.mesh.position.x - playerPos.x
      const dz = item.mesh.position.z - playerPos.z
      const dy = Math.abs(item.mesh.position.y - (playerPos.y + 0.9))
      if (dy > 1.2) continue
      const dSq = dx * dx + dz * dz
      if (dSq <= bestSq) {
        bestSq = dSq
        best = item
      }
    }
    return best
  }

  return {
    items,
    applyLayout,
    getNearestLocked,
    animate(elapsed, dt) {
      for (const item of items) {
        if (item.collected) continue
        item.mesh.rotation.y += cfg.spinSpeed * dt
        item.mesh.position.y = item.baseY + Math.sin(elapsed * cfg.bobSpeed + item.phase) * cfg.bobAmplitude
        if (item.id === 'phone') {
          item.mesh.rotation.z = Math.sin(elapsed * 4.2) * 0.08
        }
        const s = (item.locked ? 0.98 : 0.94) + Math.sin(elapsed * (item.locked ? 4.2 : 2.8) + item.phase) * 0.09
        item.ring.scale.set(s, s, 1)
      }
    },
    disposeItem(item) {
      scene.remove(item.mesh)
      scene.remove(item.ring)
      item.mesh.traverse((child) => {
        if (!child.isMesh) return
        child.geometry?.dispose()
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose())
        else child.material?.dispose()
      })
      item.ring.geometry?.dispose()
      item.ring.material?.dispose()
    },
  }
}

export function checkPickups(items, playerPosition) {
  const pickedUp = []
  const rSq = CONFIG.collectibles.pickupRadius * CONFIG.collectibles.pickupRadius
  const hTol = CONFIG.collectibles.pickupHeightTolerance

  for (const item of items) {
    if (item.collected || item.locked) continue
    const dx = item.mesh.position.x - playerPosition.x
    const dz = item.mesh.position.z - playerPosition.z
    const dy = Math.abs(item.mesh.position.y - (playerPosition.y + 0.9))
    if (dx * dx + dz * dz <= rSq && dy <= hTol) {
      pickedUp.push(item)
    }
  }
  return pickedUp
}
