import * as THREE from 'three'
import { CONFIG } from './config.js'

// ---------------------------------------------------------------------------
// Living Underground Club Crowd & Stage Bandmates
// Sculpted using smooth Capsule / Sphere / Cylinder geometry (no blocky boxes)
// dressed in muted rock tones fitting the warm tungsten club atmosphere.
// ---------------------------------------------------------------------------

const OUTFIT_PALETTES = [
  { jacket: 0x1e1b19, shirt: 0x5c2c22, pants: 0x202226, skin: 0xd9b18e, hair: 0x1c1512 }, // matte leather + rust
  { jacket: 0x333c32, shirt: 0xcabca4, pants: 0x262930, skin: 0xc79874, hair: 0x2b1d15 }, // olive bomber + cream
  { jacket: 0x4f2a20, shirt: 0x25211e, pants: 0x1d1c1b, skin: 0xe2bea0, hair: 0x181311 }, // rust flannel + black
  { jacket: 0x2a2d33, shirt: 0x8a7962, pants: 0x23201d, skin: 0xb88462, hair: 0x161210 }, // faded denim + khaki
  { jacket: 0x26211e, shirt: 0x6e3a28, pants: 0x28292e, skin: 0xdcb696, hair: 0x3b2618 }, // charcoal hoodie
  { jacket: 0x3b3127, shirt: 0x232120, pants: 0x1e1d1c, skin: 0xc99c7a, hair: 0x1b1715 }, // brown suede
]

function buildPerson({ palette, seated = false, hasBeanie = false, hasGlass = false, hasBass = false, isDrummer = false }) {
  const root = new THREE.Group()
  const jacketMat = new THREE.MeshStandardMaterial({ color: palette.jacket, roughness: 0.78, metalness: 0.08 })
  const shirtMat = new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.88 })
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.88 })
  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.7 })
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.9 })
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x151311, roughness: 0.55 })

  const hipY = seated ? 0.56 : 0.86

  // Legs
  for (const side of [-1, 1]) {
    if (seated) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 6, 10), pantsMat)
      thigh.rotation.x = Math.PI / 2
      thigh.position.set(side * 0.12, hipY - 0.02, 0.16)
      root.add(thigh)
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 6, 10), pantsMat)
      shin.position.set(side * 0.12, hipY - 0.28, 0.34)
      root.add(shin)
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.11, 5, 8), bootMat)
      boot.rotation.x = Math.PI / 2
      boot.position.set(side * 0.12, 0.06, 0.38)
      root.add(boot)
    } else {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.64, 6, 10), pantsMat)
      leg.position.set(side * 0.115, 0.45, 0)
      root.add(leg)
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.12, 5, 8), bootMat)
      boot.rotation.x = Math.PI / 2
      boot.position.set(side * 0.115, 0.06, 0.05)
      root.add(boot)
    }
  }

  // Upper body pivot (allows natural breathing / groove / bouncing)
  const torsoPivot = new THREE.Group()
  torsoPivot.position.set(0, hipY, 0)
  root.add(torsoPivot)

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), pantsMat)
  pelvis.scale.set(1.1, 0.65, 0.78)
  pelvis.position.y = 0.02
  torsoPivot.add(pelvis)

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 8, 14), jacketMat)
  torso.scale.set(1.14, 1.0, 0.72)
  torso.position.y = 0.3
  torsoPivot.add(torso)

  // Inner shirt strip on chest front
  const chestStrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.24, 6, 10), shirtMat)
  chestStrip.scale.set(1.0, 1.0, 0.42)
  chestStrip.position.set(0, 0.31, 0.12)
  torsoPivot.add(chestStrip)

  // Smooth rounded shoulders
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), jacketMat)
    sh.position.set(side * 0.23, 0.47, 0)
    torsoPivot.add(sh)
  }

  // Head pivot
  const headPivot = new THREE.Group()
  headPivot.position.set(0, 0.61, 0)
  torsoPivot.add(headPivot)

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 10), skinMat)
  neck.position.y = 0.02
  headPivot.add(neck)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat)
  head.scale.set(0.92, 1.06, 0.96)
  head.position.y = 0.17
  headPivot.add(head)

  if (hasBeanie) {
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.MeshStandardMaterial({ color: 0x3b4032, roughness: 0.95 }),
    )
    beanie.position.set(0, 0.2, -0.01)
    headPivot.add(beanie)
  } else {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    )
    hairCap.position.set(0, 0.19, -0.018)
    headPivot.add(hairCap)
  }

  // Articulated arms
  const makeArm = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.25, 0.47, 0)
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 8), jacketMat)
    upper.position.y = -0.14
    pivot.add(upper)

    const forePivot = new THREE.Group()
    forePivot.position.y = -0.27
    pivot.add(forePivot)
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 6, 8), jacketMat)
    fore.position.y = -0.12
    forePivot.add(fore)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat)
    hand.position.y = -0.25
    forePivot.add(hand)

    torsoPivot.add(pivot)
    return { pivot, forePivot, hand }
  }

  const leftArm = makeArm(1)
  const rightArm = makeArm(-1)

  if (isDrummer) {
    // Drum stool + wooden drumsticks
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), bootMat)
    stoolTop.position.set(0, 0.46, 0)
    root.add(stoolTop)
    const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.46, 8), new THREE.MeshStandardMaterial({ color: 0x3b3834, metalness: 0.7, roughness: 0.4 }))
    stoolLeg.position.set(0, 0.23, 0)
    root.add(stoolLeg)

    const stickMat = new THREE.MeshStandardMaterial({ color: 0xd9be94, roughness: 0.65 })
    for (const arm of [leftArm, rightArm]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.42, 6), stickMat)
      stick.rotation.x = Math.PI / 2.2
      stick.position.set(0, -0.24, 0.18)
      arm.forePivot.add(stick)
      arm.pivot.rotation.x = -0.65
      arm.forePivot.rotation.x = -0.75
    }
  } else if (hasBass) {
    // 4-string dark sunburst bass guitar slung across front
    const bass = new THREE.Group()
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b1f18, roughness: 0.28, metalness: 0.3 })
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x2a1b12, roughness: 0.6 })
    const pgMat = new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.5 })
    const bLower = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 14), bodyMat)
    bLower.rotation.x = Math.PI / 2
    bass.add(bLower)
    const pg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.19, 0.015), pgMat)
    pg.position.set(0.03, 0.02, 0.035)
    bass.add(pg)
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.035), woodMat)
    neck.position.set(0, 0.56, 0.01)
    bass.add(neck)
    const headB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.035), bodyMat)
    headB.position.set(0, 1.06, 0.01)
    bass.add(headB)

    bass.position.set(0.04, 0.16, 0.18)
    bass.rotation.z = -1.18
    bass.rotation.y = 0.12
    torsoPivot.add(bass)

    leftArm.pivot.setRotationFromEuler(new THREE.Euler(-0.62, 0.25, 0.4))
    leftArm.forePivot.rotation.x = -0.75
    rightArm.pivot.setRotationFromEuler(new THREE.Euler(-0.52, -0.1, -0.2))
    rightArm.forePivot.rotation.x = -0.65
  } else if (hasGlass) {
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.036, 0.13, 10),
      new THREE.MeshStandardMaterial({ color: 0xc87d2e, transparent: true, opacity: 0.82, roughness: 0.2 }),
    )
    glass.position.set(0, -0.25, 0.06)
    rightArm.forePivot.add(glass)
    rightArm.pivot.rotation.x = -0.45
    rightArm.forePivot.rotation.x = -0.85
  }

  root.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true
      c.receiveShadow = true
    }
  })

  return { root, torsoPivot, headPivot, leftArm, rightArm, baseHipY: hipY }
}

export function createCrowd(scene, qualityKey = 'high') {
  const stageY = CONFIG.stage.height

  // --- Stage Bandmates -----------------------------------------------------
  const drummerRig = buildPerson({ palette: OUTFIT_PALETTES[1], seated: true, hasBeanie: true, isDrummer: true })
  drummerRig.root.position.set(0, stageY + 0.28, 17.2)
  drummerRig.root.rotation.y = Math.PI // face -Z toward crowd
  scene.add(drummerRig.root)

  const bassistRig = buildPerson({ palette: OUTFIT_PALETTES[0], hasBass: true })
  bassistRig.root.position.set(-4.1, stageY, 13.8)
  bassistRig.root.rotation.y = Math.PI - 0.32
  scene.add(bassistRig.root)

  const bandmates = [
    { role: 'drummer', rig: drummerRig },
    { role: 'bassist', rig: bassistRig },
  ]

  // --- Club Crowd Patrons --------------------------------------------------
  const patronSpecs = [
    // 6 Barricade Fans (sides only — center x:-3..+3 kept completely clear!)
    { x: -7.8, z: 6.2, yaw: 0.12, type: 'barricade', pal: 0, beanie: false },
    { x: -6.0, z: 6.4, yaw: 0.06, type: 'barricade', pal: 1, beanie: true },
    { x: -4.2, z: 6.1, yaw: 0.22, type: 'barricade', pal: 2, beanie: false },
    { x: 4.2,  z: 6.1, yaw: -0.22, type: 'barricade', pal: 3, beanie: true },
    { x: 6.0,  z: 6.4, yaw: -0.08, type: 'barricade', pal: 4, beanie: false },
    { x: 7.8,  z: 6.2, yaw: -0.15, type: 'barricade', pal: 5, beanie: false },

    // 3 Dive Bar Patrons (seated facing west toward the bar counter)
    { x: -17.7, z: -3.0, yaw: -Math.PI / 2, type: 'bar', pal: 3, seated: true, glass: true },
    { x: -17.7, z: -0.7, yaw: -Math.PI / 2, type: 'bar', pal: 5, seated: true },
    { x: -17.7, z: 1.6,  yaw: -Math.PI / 2, type: 'bar', pal: 2, seated: true, beanie: true },

    // 3 Main Hall Patrons near pub tables
    { x: -5.1, z: 2.3,  yaw: 0.65,  type: 'hall', pal: 4, glass: true },
    { x: 5.1,  z: 2.3,  yaw: -0.65, type: 'hall', pal: 0 },
    { x: -5.4, z: -3.3, yaw: 0.4,   type: 'hall', pal: 1, beanie: true },
  ]

  const patrons = patronSpecs.map((spec, idx) => {
    const rig = buildPerson({
      palette: OUTFIT_PALETTES[spec.pal % OUTFIT_PALETTES.length],
      seated: Boolean(spec.seated),
      hasBeanie: Boolean(spec.beanie),
      hasGlass: Boolean(spec.glass),
    })
    rig.root.position.set(spec.x, 0, spec.z)
    rig.root.rotation.y = spec.yaw
    scene.add(rig.root)

    return {
      ...spec,
      rig,
      phase: idx * 0.93,
      collidable: spec.type === 'barricade' || spec.type === 'hall',
      radius: 0.44,
    }
  })

  function applyQuality(key) {
    const isLow = key === 'low'
    for (const p of patrons) {
      if (p.type !== 'barricade') {
        p.rig.root.visible = !isLow
      }
    }
  }
  applyQuality(qualityKey)

  function resolveCollision(playerPos) {
    let corrected = false
    for (const p of patrons) {
      if (!p.collidable || !p.rig.root.visible) continue
      const minDist = p.radius + CONFIG.player.radius
      let dx = playerPos.x - p.rig.root.position.x
      let dz = playerPos.z - p.rig.root.position.z
      const dSq = dx * dx + dz * dz
      if (dSq >= minDist * minDist) continue
      let d = Math.sqrt(dSq)
      if (d < 1e-5) {
        dx = 0
        dz = -1
        d = 1
      }
      const push = minDist - d
      playerPos.x += (dx / d) * push
      playerPos.z += (dz / d) * push
      corrected = true
    }
    return corrected
  }

  function update(elapsed, dt, energyFactor = 0, beatKick = 0) {
    // ~118 BPM rock pulse
    const beatHz = 118 / 60
    const beat = elapsed * Math.PI * 2 * beatHz
    const energy = THREE.MathUtils.clamp(energyFactor, 0, 1)

    // --- Drummer animation ---
    const hitL = Math.sin(beat)
    const hitR = Math.sin(beat * 2)
    drummerRig.leftArm.pivot.rotation.x = -0.62 + hitL * 0.28
    drummerRig.leftArm.forePivot.rotation.x = -0.7 + Math.max(0, -hitL) * 0.42
    drummerRig.rightArm.pivot.rotation.x = -0.62 + hitR * 0.24
    drummerRig.rightArm.forePivot.rotation.x = -0.72 + Math.max(0, -hitR) * 0.36
    drummerRig.headPivot.rotation.x = 0.08 + Math.abs(Math.sin(beat * 0.5)) * (0.14 + energy * 0.16)
    drummerRig.torsoPivot.position.y = drummerRig.baseHipY + Math.abs(Math.sin(beat * 0.5)) * 0.018

    // --- Bassist animation ---
    const groove = Math.sin(beat * 0.5)
    bassistRig.torsoPivot.position.y = bassistRig.baseHipY + Math.abs(groove) * (0.03 + energy * 0.04)
    bassistRig.torsoPivot.rotation.z = groove * (0.05 + energy * 0.06)
    bassistRig.headPivot.rotation.x = 0.05 + Math.abs(Math.sin(beat)) * (0.12 + energy * 0.18)
    bassistRig.rightArm.forePivot.rotation.x = -0.65 + Math.sin(beat * 2) * (0.18 + energy * 0.2)

    // --- Crowd patrons animation ---
    for (const p of patrons) {
      if (!p.rig.root.visible) continue
      const ph = p.phase
      const isFan = p.type === 'barricade'
      const sway = Math.sin(beat * 0.5 + ph)
      const bobAmp = isFan ? 0.025 + energy * 0.095 + beatKick * 0.06 : 0.014 + energy * 0.02
      const bob = Math.abs(Math.sin(beat + ph)) * bobAmp

      p.rig.torsoPivot.position.y = p.rig.baseHipY + bob
      p.rig.torsoPivot.rotation.z = sway * (isFan ? 0.04 + energy * 0.06 : 0.025)
      p.rig.headPivot.rotation.x = Math.sin(beat + ph) * (isFan ? 0.12 + energy * 0.18 : 0.07)

      if (isFan) {
        // Raise arms and cheer as riff/climax energy climbs!
        const armTargetX = -0.15 - energy * (2.35 + 0.35 * Math.sin(beat * 1.5 + ph)) - beatKick * 0.3
        const blend = 1 - Math.exp(-6.5 * dt)
        p.rig.leftArm.pivot.rotation.x = THREE.MathUtils.lerp(p.rig.leftArm.pivot.rotation.x, armTargetX, blend)
        p.rig.rightArm.pivot.rotation.x = THREE.MathUtils.lerp(p.rig.rightArm.pivot.rotation.x, armTargetX * 0.92, blend)
        p.rig.leftArm.pivot.rotation.z = THREE.MathUtils.lerp(p.rig.leftArm.pivot.rotation.z, energy * 0.22, blend)
        p.rig.rightArm.pivot.rotation.z = THREE.MathUtils.lerp(p.rig.rightArm.pivot.rotation.z, -energy * 0.22, blend)
      }
    }
  }

  return {
    patrons,
    bandmates,
    applyQuality,
    resolveCollision,
    update,
  }
}
