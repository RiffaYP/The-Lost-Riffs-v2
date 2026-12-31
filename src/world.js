import * as THREE from 'three'
import { CONFIG } from './config.js'
import {
  createBrickTexture,
  createFloorWoodTexture,
  createConcreteTexture,
  createPosterTexture,
  createAmpGrilleTexture,
  createFlightCaseTexture,
  createChalkboardTexture,
  createStageBannerTexture,
  createSignTexture,
  createLightBeamTexture,
  createDustSpriteTexture,
  createVintageRugTexture,
  createDirectionalSignTexture,
} from './textures.js'

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
export function createRenderer(container, qualityKey = 'high') {
  const preset = CONFIG.qualityPresets[qualityKey] ?? CONFIG.qualityPresets.high
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.shadowMap.enabled = preset.shadowsEnabled
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  container.appendChild(renderer.domElement)

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  return renderer
}

// ---------------------------------------------------------------------------
// Underground Club World ("The Basement")
// 44m (x: -22..+22) x 40m (z: -20..+20) x 7.5m high
// Strictly warm tungsten / amber / deep crimson lighting — zero neon.
// ---------------------------------------------------------------------------
export function createWorld(scene, qualityKey = 'high') {
  const preset = CONFIG.qualityPresets[qualityKey] ?? CONFIG.qualityPresets.high
  const W = CONFIG.world
  const S = CONFIG.stage

  scene.background = new THREE.Color(0x120d0a)
  scene.fog = new THREE.FogExp2(0x16100b, 0.022)

  const wallBoxes = []
  const solidBoxes = []
  const ramps = []
  const shadowLights = []
  const flickers = []
  const volumetricMeshes = []
  const stageSpots = []

  // --- Shared procedural textures & materials ------------------------------
  const brickTexBig = createBrickTexture(7, 2.5)
  const brickTexMed = createBrickTexture(3, 2.2)
  const woodFloorTex = createFloorWoodTexture(7, 7)
  const stageWoodTex = createFloorWoodTexture(4, 3)
  const concreteTex = createConcreteTexture(8, 5)
  const grilleTex = createAmpGrilleTexture()
  const flightTexA = createFlightCaseTexture('AUDIO // FRAGILE')
  const flightTexB = createFlightCaseTexture('AMPS // HEAVY')
  const chalkTex = createChalkboardTexture()
  const bannerTex = createStageBannerTexture()
  const backstageSignTex = createSignTexture('BACKSTAGE')
  const storageSignTex = createSignTexture('STORAGE DOCK')
  const beamTex = createLightBeamTexture()
  const dustSpriteTex = createDustSpriteTexture()
  const rugTex = createVintageRugTexture()
  const posterTextures = [0, 1, 2, 3].map((v) => createPosterTexture(v))
  const haloMat = new THREE.SpriteMaterial({
    map: dustSpriteTex,
    color: 0xffbf70,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTexBig.map,
    bumpMap: brickTexBig.bumpMap,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.04,
  })
  const brickPartMat = new THREE.MeshStandardMaterial({
    map: brickTexMed.map,
    bumpMap: brickTexMed.bumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.04,
  })
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3a261a,
    roughness: 0.72,
    metalness: 0.08,
  })
  const trimWoodMat = new THREE.MeshStandardMaterial({
    color: 0x261912,
    roughness: 0.78,
    metalness: 0.06,
  })
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x232220,
    roughness: 0.55,
    metalness: 0.78,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb88d48,
    roughness: 0.35,
    metalness: 0.85,
  })
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0x451714,
    roughness: 0.96,
    metalness: 0.02,
  })
  const flightMatA = new THREE.MeshStandardMaterial({
    map: flightTexA,
    roughness: 0.65,
    metalness: 0.35,
  })
  const flightMatB = new THREE.MeshStandardMaterial({
    map: flightTexB,
    roughness: 0.65,
    metalness: 0.35,
  })
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f35,
    roughness: 0.9,
    metalness: 0.04,
  })
  const ampBoxMat = new THREE.MeshStandardMaterial({
    color: 0x181513,
    roughness: 0.8,
    metalness: 0.15,
  })
  const ampGrilleMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    roughness: 0.85,
    metalness: 0.1,
  })
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4b2a1b,
    roughness: 0.62,
    metalness: 0.08,
  })
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.95,
    metalness: 0.2,
  })
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd796 })

  // Helper: add a wall with collision box
  function addWall(x, y, z, sx, sy, sz, mat = brickMat, label = 'wall') {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat)
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    mesh.castShadow = true
    scene.add(mesh)
    wallBoxes.push({
      minX: x - sx / 2,
      maxX: x + sx / 2,
      minY: y - sy / 2,
      maxY: y + sy / 2,
      minZ: z - sz / 2,
      maxZ: z + sz / 2,
      label,
    })
    return mesh
  }

  // Helper: add a solid prop with AABB collision
  function addSolidBox(mesh, sx, sy, sz, { walkable = false, label = 'prop' } = {}) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.add(mesh)
    const p = mesh.position
    solidBoxes.push({
      minX: p.x - sx / 2,
      maxX: p.x + sx / 2,
      minY: p.y - sy / 2,
      maxY: p.y + sy / 2,
      minZ: p.z - sz / 2,
      maxZ: p.z + sz / 2,
      walkable,
      label,
    })
    return mesh
  }

  // Helper: mount a gig poster flat on a wall
  function addPoster(x, y, z, rotY, variant, w = 1.05, h = 1.45) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: posterTextures[variant % posterTextures.length],
        roughness: 0.9,
        metalness: 0.02,
      }),
    )
    mesh.position.set(x, y, z)
    mesh.rotation.y = rotY
    scene.add(mesh)
    return mesh
  }

  // Helper: hanging industrial Edison bulb fixture
  function addHangingLamp(x, y, z, { color = 0xffb35c, intensity = 16, distance = 15, cage = false, flicker = false } = {}) {
    const cordLen = Math.max(0.2, W.ceilingY - y)
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, cordLen, 6), ironMat)
    cord.position.set(x, y + cordLen / 2, z)
    scene.add(cord)

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(cage ? 0.34 : 0.24, 0.22, 12, 1, true),
      ironMat,
    )
    shade.material.side = THREE.DoubleSide
    shade.position.set(x, y + 0.12, z)
    scene.add(shade)

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), bulbMat)
    bulb.position.set(x, y, z)
    scene.add(bulb)

    const halo = new THREE.Sprite(haloMat)
    halo.position.set(x, y, z)
    halo.scale.set(0.75, 0.75, 1)
    scene.add(halo)

    if (intensity > 0) {
      const light = new THREE.PointLight(color, intensity, distance, 1.8)
      light.position.set(x, y - 0.15, z)
      scene.add(light)
      if (flicker) {
        flickers.push({ light, base: intensity, phase: Math.random() * Math.PI * 2 })
      }
    }
  }

  // =========================================================================
  // 1. FLOORS & CEILING
  // =========================================================================
  // Main Hall + Bar + Merch wooden floor (z: -8..+20)
  const mainFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 28),
    new THREE.MeshStandardMaterial({
      map: woodFloorTex.map,
      bumpMap: woodFloorTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.06,
    }),
  )
  mainFloor.rotation.x = -Math.PI / 2
  mainFloor.position.set(0, 0, 6)
  mainFloor.receiveShadow = true
  scene.add(mainFloor)

  // Storage Dock concrete floor (z: -20..-8)
  const storageFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 12),
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.92,
      metalness: 0.04,
    }),
  )
  storageFloor.rotation.x = -Math.PI / 2
  storageFloor.position.set(0, 0.004, -14)
  storageFloor.receiveShadow = true
  scene.add(storageFloor)

  // Green Room worn vintage Persian rug
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 5.2),
    new THREE.MeshStandardMaterial({
      map: rugTex,
      roughness: 0.96,
      metalness: 0.01,
    }),
  )
  rug.rotation.x = -Math.PI / 2
  rug.position.set(16.8, 0.012, 2.2)
  rug.receiveShadow = true
  scene.add(rug)

  // Ceiling slab
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(46, 42), ceilingMat)
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.set(0, W.ceilingY, 0)
  scene.add(ceiling)

  // Exposed steel I-beam rafters
  for (let z = -16; z <= 16; z += 6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(44, 0.38, 0.32), ironMat)
    beam.position.set(0, W.ceilingY - 0.19, z)
    scene.add(beam)
  }
  // Overhead ventilation duct running along East-West
  const duct = new THREE.Mesh(new THREE.BoxGeometry(40, 0.52, 0.72), new THREE.MeshStandardMaterial({
    color: 0x3a3836,
    roughness: 0.52,
    metalness: 0.65,
  }))
  duct.position.set(0, W.ceilingY - 0.62, -13.5)
  scene.add(duct)

  // =========================================================================
  // 2. EXTERIOR WALLS & INTERIOR PARTITIONS (wide doorways >= 4.8m)
  // =========================================================================
  const h = W.ceilingY
  const th = 0.6

  // Exterior perimeter
  addWall(0, h / 2, W.maxZ + th / 2, 44 + th * 2, h, th, brickMat, 'wall-north')
  addWall(0, h / 2, W.minZ - th / 2, 44 + th * 2, h, th, brickMat, 'wall-south')
  addWall(W.minX - th / 2, h / 2, 0, th, h, 40, brickMat, 'wall-west')
  addWall(W.maxX + th / 2, h / 2, 0, th, h, 40, brickMat, 'wall-east')

  // Wood wainscoting along lower walls in Main Hall
  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(44, 1.15, 0.08),
    trimWoodMat,
  )
  wainscot.position.set(0, 0.575, W.maxZ - 0.04)
  scene.add(wainscot)

  // Green Room partition wall at x = 11 (two wide doorways: z -4..1 and z 4..9)
  addWall(11, h / 2, -6, 0.55, h, 4.0, brickPartMat, 'part-gr-south')
  addWall(11, h / 2, 2.5, 0.55, h, 3.0, brickPartMat, 'part-gr-mid')
  addWall(11, h / 2, 14.5, 0.55, h, 11.0, brickPartMat, 'part-gr-north')
  // Doorway header beams
  addWall(11, h - 1.15, -1.5, 0.55, 2.3, 5.2, brickPartMat, 'part-gr-hdr1')
  addWall(11, h - 1.15, 6.5, 0.55, 2.3, 5.2, brickPartMat, 'part-gr-hdr2')

  // BACKSTAGE illuminated warm sign mounted above the Green Room north/main entry
  const signBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.68, 2.7),
    new THREE.MeshStandardMaterial({ map: backstageSignTex, emissive: 0xffc87a, emissiveMap: backstageSignTex, emissiveIntensity: 0.45, roughness: 0.4 }),
  )
  signBack.position.set(10.65, 4.75, -1.5)
  scene.add(signBack)

  // Storage Dock partition wall at z = -8 (wide openings: x -16..-11 and x -3..+3)
  addWall(-19, h / 2, -8, 6.0, h, 0.55, brickPartMat, 'part-st-west')
  addWall(-7, h / 2, -8, 8.0, h, 0.55, brickPartMat, 'part-st-mid')
  addWall(12.5, h / 2, -8, 19.0, h, 0.55, brickPartMat, 'part-st-east')
  addWall(-13.5, h - 1.15, -8, 5.2, 2.3, 0.55, brickPartMat, 'part-st-hdr1')
  addWall(0, h - 1.15, -8, 6.2, 2.3, 0.55, brickPartMat, 'part-st-hdr2')

  const signStorage = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.65, 0.14),
    new THREE.MeshStandardMaterial({ map: storageSignTex, emissive: 0xffc87a, emissiveMap: storageSignTex, emissiveIntensity: 0.35, roughness: 0.4 }),
  )
  signStorage.position.set(0, 4.8, -7.65)
  scene.add(signStorage)

  // Structural brick pillars separating Main Hall and Merch/Bar Wing (open & airy!)
  for (const z of [-2.2, 6.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, h, 0.95), brickPartMat)
    pillar.position.set(-10.8, h / 2, z)
    addSolidBox(pillar, 0.95, h, 0.95, { label: `pillar-${z}` })
    // Wrap pillars in DIY posters
    addPoster(-10.31, 2.1, z, Math.PI / 2, z > 0 ? 0 : 1, 0.72, 0.98)
    addPoster(-11.29, 2.0, z, -Math.PI / 2, z > 0 ? 2 : 3, 0.72, 0.98)
  }

  // Directional venue stencil signs
  const barSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.44, 2.0),
    new THREE.MeshStandardMaterial({ map: createDirectionalSignTexture('← BAR & MERCH'), roughness: 0.6 }),
  )
  barSign.position.set(-10.28, 3.65, 6.2)
  scene.add(barSign)
  const stageDirSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.44, 2.0),
    new THREE.MeshStandardMaterial({ map: createDirectionalSignTexture('MAIN STAGE →'), roughness: 0.6 }),
  )
  stageDirSign.position.set(10.68, 3.55, 2.5)
  scene.add(stageDirSign)

  // Gig posters around the club walls
  addPoster(10.71, 2.2, 2.5, -Math.PI / 2, 0, 1.0, 1.38)
  addPoster(10.71, 2.2, 11.2, -Math.PI / 2, 2, 1.1, 1.5)
  addPoster(10.71, 2.4, 13.0, -Math.PI / 2, 1, 0.95, 1.3)
  addPoster(11.29, 2.2, 2.5, Math.PI / 2, 3, 1.0, 1.35)
  addPoster(21.95, 2.3, 4.5, -Math.PI / 2, 0, 1.25, 1.7)
  addPoster(21.95, 2.2, 6.4, -Math.PI / 2, 1, 1.05, 1.45)
  addPoster(-6.8, 2.3, -7.71, 0, 2, 1.15, 1.55)
  addPoster(-8.3, 2.1, -7.71, 0, 3, 0.95, 1.3)
  addPoster(6.5, 2.3, -7.71, 0, 0, 1.2, 1.65)
  addPoster(8.1, 2.1, -7.71, 0, 1, 1.0, 1.38)
  addPoster(-21.95, 2.2, 12.5, Math.PI / 2, 2, 1.1, 1.5)
  addPoster(-21.95, 2.3, 14.3, Math.PI / 2, 0, 1.15, 1.6)

  // =========================================================================
  // 3. MAIN STAGE (x: -8..+8, z: 10..19, deck y = 0.45)
  // =========================================================================
  const stageDeck = new THREE.Mesh(
    new THREE.BoxGeometry(S.maxX - S.minX, S.height, S.maxZ - S.minZ),
    new THREE.MeshStandardMaterial({
      map: stageWoodTex.map,
      bumpMap: stageWoodTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.72,
      metalness: 0.08,
    }),
  )
  stageDeck.position.set(0, S.height / 2, (S.minZ + S.maxZ) / 2)
  addSolidBox(stageDeck, S.maxX - S.minX, S.height, S.maxZ - S.minZ, {
    walkable: true,
    label: 'stage-deck',
  })

  // Warm brass lip along the front stage edge
  const stageLip = new THREE.Mesh(
    new THREE.BoxGeometry(S.maxX - S.minX, 0.06, 0.14),
    brassMat,
  )
  stageLip.position.set(0, S.height - 0.01, S.minZ + 0.07)
  scene.add(stageLip)

  // Front ramp / broad steps (x: -3..+3, z: 8.2..10.0)
  const rampLen = S.rampMaxZ - S.rampMinZ
  const rampMesh = new THREE.Mesh(
    new THREE.BoxGeometry(S.rampMaxX - S.rampMinX, S.height, rampLen),
    darkWoodMat,
  )
  // Tilted wedge look using thin visual steps
  rampMesh.visible = false
  for (let i = 0; i < 3; i++) {
    const stepH = S.height * ((i + 1) / 3)
    const stepD = rampLen / 3
    const step = new THREE.Mesh(new THREE.BoxGeometry(6, stepH, stepD), darkWoodMat)
    step.position.set(0, stepH / 2, S.rampMinZ + stepD * (i + 0.5))
    step.receiveShadow = true
    step.castShadow = true
    scene.add(step)
  }
  ramps.push({
    minX: S.rampMinX,
    maxX: S.rampMaxX,
    minZ: S.rampMinZ,
    maxZ: S.rampMaxZ,
    startY: 0,
    endY: S.height,
    axis: 'z',
  })

  // Heavy dark crimson stage curtains framing left/right
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const drape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.5, 6.6, 10),
        curtainMat,
      )
      drape.scale.set(1.0, 1, 0.45)
      drape.position.set(side * (7.8 - i * 0.55), 3.3, 18.2 - i * 0.08)
      scene.add(drape)
    }
    const wingCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.6, 10.2), curtainMat)
    wingCurtain.position.set(side * 8.15, 3.3, 14.9)
    addSolidBox(wingCurtain, 0.5, 6.6, 10.2, { walkable: false, label: `stage-wing-${side < 0 ? 'west' : 'east'}` })
  }

  // Stage backdrop banner
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(11.4, 4.2),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.92 }),
  )
  banner.position.set(0, 3.65, 19.65)
  banner.rotation.y = Math.PI
  scene.add(banner)

  // Marshall-style Amp stacks on left & right of stage
  function buildAmpStack(x, z, rotY) {
    const g = new THREE.Group()
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.55, 0.72), ampBoxMat)
    cab.position.y = 0.775
    cab.castShadow = true
    cab.receiveShadow = true
    g.add(cab)
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.38), ampGrilleMat)
    grille.position.set(0, 0.775, -0.365)
    grille.rotation.y = Math.PI
    g.add(grille)

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.46, 0.6), ampBoxMat)
    head.position.y = 1.78
    head.castShadow = true
    g.add(head)
    const face = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 0.04), brassMat)
    face.position.set(0, 1.74, -0.305)
    g.add(face)

    g.position.set(x, S.height, z)
    g.rotation.y = rotY
    scene.add(g)
    solidBoxes.push({
      minX: x - 0.85,
      maxX: x + 0.85,
      minY: S.height,
      maxY: S.height + 2.0,
      minZ: z - 0.55,
      maxZ: z + 0.55,
      walkable: false,
      label: 'amp-stack',
    })
  }
  buildAmpStack(-5.6, 15.8, 0.28)
  buildAmpStack(5.6, 15.8, -0.28)

  // Drum kit on a rear riser
  const drumRiser = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 2.8), trimWoodMat)
  drumRiser.position.set(0, S.height + 0.14, 16.5)
  addSolidBox(drumRiser, 4.2, 0.28, 2.8, { walkable: true, label: 'drum-riser' })

  const drumY = S.height + 0.28
  const drumShellMat = new THREE.MeshStandardMaterial({ color: 0x6b1f1a, roughness: 0.4, metalness: 0.35 })
  const drumHeadMat = new THREE.MeshStandardMaterial({ color: 0xe6d9bf, roughness: 0.78 })
  const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.62, 20), drumShellMat)
  kick.rotation.x = Math.PI / 2
  kick.position.set(0, drumY + 0.55, 16.1)
  kick.castShadow = true
  scene.add(kick)
  const kickFront = new THREE.Mesh(new THREE.CircleGeometry(0.51, 20), drumHeadMat)
  kickFront.position.set(0, drumY + 0.55, 15.78)
  kickFront.rotation.y = Math.PI
  scene.add(kickFront)
  const snare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16), brassMat)
  snare.position.set(-0.62, drumY + 0.72, 16.65)
  scene.add(snare)
  const floorTom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.48, 16), drumShellMat)
  floorTom.position.set(0.75, drumY + 0.54, 16.7)
  scene.add(floorTom)
  // Cymbal stands
  for (const [cx, cy, cz, cr] of [[-1.05, 1.48, 16.25, 0.38], [1.05, 1.56, 16.15, 0.42], [0.85, 1.25, 16.6, 0.28]]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, cy, 8), ironMat)
    stand.position.set(cx, drumY + cy / 2, cz)
    scene.add(stand)
    const cym = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr, 0.03, 18), brassMat)
    cym.position.set(cx, drumY + cy, cz)
    cym.rotation.x = 0.15
    scene.add(cym)
  }

  // Center vocal microphone stand
  const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 16), ironMat)
  micBase.position.set(0, S.height + 0.025, 11.9)
  scene.add(micBase)
  const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.55, 8), ironMat)
  micPole.position.set(0, S.height + 0.8, 11.9)
  scene.add(micPole)
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), brassMat)
  micHead.position.set(0, S.height + 1.6, 11.9)
  scene.add(micHead)

  // Wedge floor monitors
  for (const mx of [-2.4, 2.4]) {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.38, 0.55), ampBoxMat)
    mon.position.set(mx, S.height + 0.19, 10.9)
    mon.rotation.x = -0.35
    addSolidBox(mon, 0.85, 0.42, 0.6, { label: `monitor-${mx}` })
  }

  // Snaking rubber XLR / instrument cables across the stage deck & near FOH
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x161413, roughness: 0.75, metalness: 0.12 })
  const stageCablePaths = [
    [new THREE.Vector3(0, S.height + 0.025, 11.9), new THREE.Vector3(-0.7, S.height + 0.025, 13.0), new THREE.Vector3(-1.4, S.height + 0.025, 15.2)],
    [new THREE.Vector3(-2.4, S.height + 0.025, 11.0), new THREE.Vector3(-3.8, S.height + 0.025, 12.6), new THREE.Vector3(-5.2, S.height + 0.025, 15.4)],
    [new THREE.Vector3(2.4, S.height + 0.025, 11.0), new THREE.Vector3(3.6, S.height + 0.025, 13.0), new THREE.Vector3(5.1, S.height + 0.025, 15.4)],
  ]
  for (const pts of stageCablePaths) {
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.024, 6, false),
      cableMat,
    )
    scene.add(tube)
  }
  const fohCoil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 18), cableMat)
  fohCoil.rotation.x = Math.PI / 2
  fohCoil.position.set(-2.1, 0.035, -5.8)
  scene.add(fohCoil)

  // Overhead steel lighting truss + 5 warm par-cans
  const trussY = 6.2
  const trussBar = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.28, 0.28), ironMat)
  trussBar.position.set(0, trussY, 10.6)
  scene.add(trussBar)
  for (const sx of [-7.1, 7.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, trussY - S.height, 8), ironMat)
    post.position.set(sx, (trussY + S.height) / 2, 10.6)
    scene.add(post)
  }

  const parSpecs = [
    { x: -5.0, color: 0xff9b42, targetX: -3.0, targetZ: 14.5, intensity: 95 },
    { x: -2.4, color: 0xb83828, targetX: -0.8, targetZ: 15.2, intensity: 85 },
    { x: 0.0,  color: 0xffe4bd, targetX: 0.0,  targetZ: 12.6, intensity: 120 },
    { x: 2.4,  color: 0xb83828, targetX: 1.0,  targetZ: 15.2, intensity: 85 },
    { x: 5.0,  color: 0xff9b42, targetX: 3.0,  targetZ: 14.5, intensity: 95 },
  ]
  parSpecs.forEach((p, idx) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.34, 12), ironMat)
    can.position.set(p.x, trussY - 0.28, 10.6)
    can.rotation.x = 0.55
    scene.add(can)

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 12),
      new THREE.MeshBasicMaterial({ color: p.color }),
    )
    lens.position.set(p.x, trussY - 0.42, 10.72)
    lens.rotation.x = 0.55 + Math.PI / 2
    scene.add(lens)

    const spot = new THREE.SpotLight(p.color, p.intensity, 28, Math.PI / 5.2, 0.55, 1.4)
    spot.position.set(p.x, trussY - 0.32, 10.6)
    spot.target.position.set(p.targetX, S.height, p.targetZ)
    if (idx === 2) {
      spot.castShadow = preset.shadowsEnabled
      spot.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize)
      spot.shadow.bias = -0.0005
      shadowLights.push(spot)
    }
    scene.add(spot)
    scene.add(spot.target)
    stageSpots.push({ spot, baseIntensity: p.intensity, baseTargetX: p.targetX, phase: idx * 1.25 })

    // Dusty warm volumetric cone
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(2.35, 7.6, 18, 1, true),
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: p.color,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    )
    cone.position.set((p.x + p.targetX) / 2, (trussY - 0.32 + S.height) / 2, (10.6 + p.targetZ) / 2)
    cone.lookAt(p.targetX, S.height, p.targetZ)
    cone.rotateX(-Math.PI / 2)
    cone.visible = preset.volumetrics
    scene.add(cone)
    volumetricMeshes.push(cone)
  })

  // Front-of-stage steel crowd barrier (leaving a 6m center gate at x: -3..+3)
  function addBarrierSegment(x1, x2, z) {
    const len = x2 - x1
    const cx = (x1 + x2) / 2
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), ironMat)
    railTop.position.set(cx, 1.05, z)
    scene.add(railTop)
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), ironMat)
    railMid.position.set(cx, 0.55, z)
    scene.add(railMid)
    for (let px = x1; px <= x2 + 0.01; px += len / 3) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.08, 8), ironMat)
      post.position.set(px, 0.54, z)
      scene.add(post)
    }
    solidBoxes.push({
      minX: x1,
      maxX: x2,
      minY: 0,
      maxY: 3.2,
      minZ: z - 0.16,
      maxZ: z + 0.16,
      walkable: false,
      label: 'crowd-barrier',
    })
  }
  addBarrierSegment(-10.4, -3.0, 7.6)
  addBarrierSegment(3.0, 10.4, 7.6)

  // Side crowd-barrier rails sealing both stage flanks from front barrier to wing curtains
  function addSideBarrierSegment(x, z1, z2) {
    const len = z2 - z1
    const cz = (z1 + z2) / 2
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), ironMat)
    railTop.position.set(x, 1.05, cz)
    scene.add(railTop)
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), ironMat)
    railMid.position.set(x, 0.55, cz)
    scene.add(railMid)
    for (let pz = z1; pz <= z2 + 0.01; pz += len / 2) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.08, 8), ironMat)
      post.position.set(x, 0.54, pz)
      scene.add(post)
    }
    solidBoxes.push({
      minX: x - 0.18,
      maxX: x + 0.18,
      minY: 0,
      maxY: 4.0,
      minZ: z1,
      maxZ: z2,
      walkable: false,
      label: `stage-flank-barrier-${x < 0 ? 'west' : 'east'}`,
    })
  }
  addSideBarrierSegment(-8.15, 7.6, 10.2)
  addSideBarrierSegment(8.15, 7.6, 10.2)

  // Removable velvet stanchion rope guarding the stage gate (controlled by Jason)
  const stanchionL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.02, 10), brassMat)
  stanchionL.position.set(-2.75, 0.51, 7.6)
  scene.add(stanchionL)
  const stanchionR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.02, 10), brassMat)
  stanchionR.position.set(2.75, 0.51, 7.6)
  scene.add(stanchionR)

  const velvetRopeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.75, 0.9, 7.6),
    new THREE.Vector3(0, 0.62, 7.6),
    new THREE.Vector3(2.75, 0.9, 7.6),
  ])
  const velvetRope = new THREE.Mesh(
    new THREE.TubeGeometry(velvetRopeCurve, 20, 0.05, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x8f1d1d, roughness: 0.9 }),
  )
  velvetRope.castShadow = true
  scene.add(velvetRope)

  // =========================================================================
  // 4. MAIN HALL (pub tables, FOH sound desk, Edison string lights)
  // =========================================================================
  // High-top pub tables + stools + amber pint glasses & coasters
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xc87d2e,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.82,
  })
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xf2e4cc, roughness: 0.85 })
  const coasterMat = new THREE.MeshStandardMaterial({ color: 0x8b6a48, roughness: 0.92 })

  function addPubTable(x, z) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.08, 12), ironMat)
    base.position.set(x, 0.04, z)
    scene.add(base)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 8), ironMat)
    pole.position.set(x, 0.56, z)
    scene.add(pole)
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 16), darkWoodMat)
    top.position.set(x, 1.08, z)
    addSolidBox(top, 1.24, 1.12, 1.24, { label: 'pub-table' })
    top.position.y = 1.08
    // Keep collider bottom anchored at floor y=0
    solidBoxes[solidBoxes.length - 1].minY = 0
    solidBoxes[solidBoxes.length - 1].maxY = 1.15

    // 2 bar stools tucked neatly near the table
    for (const ang of [0.55, Math.PI + 0.55]) {
      const sx = x + Math.cos(ang) * 0.92
      const sz = z + Math.sin(ang) * 0.92
      const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.7, 8), ironMat)
      sLeg.position.set(sx, 0.35, sz)
      scene.add(sLeg)
      const sFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 10), ironMat)
      sFoot.position.set(sx, 0.02, sz)
      scene.add(sFoot)
      const sSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 12), leatherMat)
      sSeat.position.set(sx, 0.72, sz)
      sSeat.castShadow = true
      scene.add(sSeat)
    }

    // Coasters & amber pint glasses
    for (const [gx, gz] of [[-0.22, 0.14], [0.24, -0.16]]) {
      const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 12), coasterMat)
      coaster.position.set(x + gx, 1.12, z + gz)
      scene.add(coaster)
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.15, 10), glassMat)
      glass.position.set(x + gx, 1.2, z + gz)
      scene.add(glass)
      const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.051, 0.025, 10), foamMat)
      foam.position.set(x + gx, 1.28, z + gz)
      scene.add(foam)
    }
  }
  addPubTable(-6.2, 2.2)
  addPubTable(6.2, 2.2)
  addPubTable(-6.5, -3.5)
  addPubTable(6.5, -3.5)

  // FOH Sound Desk Booth at (0, 0, -5.5)
  const fohBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.45), trimWoodMat)
  fohBase.position.set(0, 0.5, -5.5)
  addSolidBox(fohBase, 3.4, 1.0, 1.45, { label: 'foh-desk' })

  const mixerBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.18, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: 0.5, metalness: 0.55 }),
  )
  mixerBoard.position.set(0, 1.08, -5.45)
  mixerBoard.rotation.x = 0.18
  scene.add(mixerBoard)
  // Tiny warm VU meters on console (amber/greenish-olive, NOT neon)
  for (let i = 0; i < 6; i++) {
    const fader = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.05, 0.06),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffae52 : 0xb84830 }),
    )
    fader.position.set(-0.9 + i * 0.36, 1.2, -5.65)
    scene.add(fader)
  }

  // Warm Edison string lights draped across Main Hall
  const stringHeights = [5.1, 5.25]
  for (let s = 0; s < 2; s++) {
    const zPos = s === 0 ? 4.2 : -1.2
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-10.8, stringHeights[s], zPos),
      new THREE.Vector3(-5.0, stringHeights[s] - 0.55, zPos),
      new THREE.Vector3(0, stringHeights[s] - 0.72, zPos),
      new THREE.Vector3(5.0, stringHeights[s] - 0.55, zPos),
      new THREE.Vector3(10.8, stringHeights[s], zPos),
    ])
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.015, 6, false), ironMat)
    scene.add(wire)
    for (let i = 1; i <= 7; i++) {
      const pt = curve.getPoint(i / 8)
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), bulbMat)
      b.position.copy(pt).add(new THREE.Vector3(0, -0.09, 0))
      scene.add(b)
      const hSprite = new THREE.Sprite(haloMat)
      hSprite.position.copy(b.position)
      hSprite.scale.set(0.5, 0.5, 1)
      scene.add(hSprite)
    }
  }
  addHangingLamp(0, 4.3, 2.0, { color: 0xffb35c, intensity: 30, distance: 24 })
  addHangingLamp(0, 4.2, -4.8, { color: 0xffaa4d, intensity: 26, distance: 20, flicker: true })

  // =========================================================================
  // 5. MERCH & DIVE BAR WING (West, x: -22..-11)
  // =========================================================================
  // Dive Bar counter along west wall
  const barCounter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.12, 9.6), darkWoodMat)
  barCounter.position.set(-19.2, 0.56, 0.5)
  addSolidBox(barCounter, 1.3, 1.12, 9.6, { label: 'bar-counter' })

  const barRail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 9.4, 8), brassMat)
  barRail.rotation.x = Math.PI / 2
  barRail.position.set(-18.42, 0.25, 0.5)
  scene.add(barRail)

  // Bar stools
  for (let z = -3.0; z <= 4.0; z += 2.3) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), ironMat)
    leg.position.set(-17.7, 0.36, z)
    scene.add(leg)
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), leatherMat)
    seat.position.set(-17.7, 0.74, z)
    scene.add(seat)
  }

  // Backlit liquor bottle shelf (warm amber strip)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 7.6), trimWoodMat)
  shelf.position.set(-21.65, 1.9, 0.5)
  scene.add(shelf)
  const bottleColors = [0x8c5620, 0x5c3a1a, 0x3b4d2e, 0xa86c28, 0x7a2a1e]
  for (let i = 0; i < 16; i++) {
    const bt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.34 + (i % 3) * 0.06, 8),
      new THREE.MeshStandardMaterial({
        color: bottleColors[i % bottleColors.length],
        roughness: 0.2,
        metalness: 0.1,
      }),
    )
    bt.position.set(-21.52, 1.52 + Math.floor(i / 8) * 0.75, -2.5 + (i % 8) * 0.85)
    scene.add(bt)
  }
  const chalkboard = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.85),
    new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.9 }),
  )
  chalkboard.position.set(-21.92, 4.15, 0.5)
  chalkboard.rotation.y = Math.PI / 2
  scene.add(chalkboard)
  addHangingLamp(-18.8, 3.85, 0.5, { color: 0xffa84c, intensity: 28, distance: 18, flicker: true })

  // Side table near north end of Bar (holds the Smartphone collectible nearby!)
  const barSideTable = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 1.1), darkWoodMat)
  barSideTable.position.set(-16.5, 0.39, -5.0)
  addSolidBox(barSideTable, 1.1, 0.78, 1.1, { label: 'bar-side-table' })

  // Emma's Merch Table at (-16.6, 0, 6.2)
  const merchTable = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.86, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x1e1917, roughness: 0.95 }),
  )
  merchTable.position.set(-16.6, 0.43, 6.4)
  addSolidBox(merchTable, 2.6, 0.86, 1.15, { label: 'merch-table' })
  // Folded band tee stacks & vinyl crate + clamp lamp + merch poster easel
  for (let i = 0; i < 3; i++) {
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.24, 0.42),
      new THREE.MeshStandardMaterial({ color: [0x24201e, 0x6b2820, 0x9b8c74][i], roughness: 0.95 }),
    )
    stack.position.set(-17.3 + i * 0.65, 0.98, 6.4)
    scene.add(stack)
  }
  // Brass clamp lamp on Merch Table
  const clampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 8), brassMat)
  clampStem.position.set(-15.5, 1.1, 6.6)
  clampStem.rotation.z = 0.22
  scene.add(clampStem)
  const clampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), bulbMat)
  clampBulb.position.set(-15.6, 1.32, 6.6)
  scene.add(clampBulb)
  const clampHalo = new THREE.Sprite(haloMat)
  clampHalo.position.copy(clampBulb.position)
  clampHalo.scale.set(0.45, 0.45, 1)
  scene.add(clampHalo)

  // Merch Poster Easel next to table
  const easelG = new THREE.Group()
  easelG.position.set(-14.6, 0, 6.4)
  easelG.rotation.y = -0.32
  for (const side of [-0.26, 0.26]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 0.06), darkWoodMat)
    leg.position.set(side, 0.82, 0)
    leg.rotation.x = -0.14
    easelG.add(leg)
  }
  const easelBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.62, 0.06), darkWoodMat)
  easelBack.position.set(0, 0.78, -0.38)
  easelBack.rotation.x = 0.3
  easelG.add(easelBack)
  const easelPoster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 1.14),
    new THREE.MeshStandardMaterial({ map: posterTextures[0], roughness: 0.88 }),
  )
  easelPoster.position.set(0, 1.1, 0.04)
  easelPoster.rotation.x = -0.14
  easelG.add(easelPoster)
  scene.add(easelG)
  addHangingLamp(-16.5, 3.6, 5.2, { color: 0xffbe6a, intensity: 26, distance: 16 })

  // =========================================================================
  // 6. GREEN ROOM / BACKSTAGE LOUNGE (East, x: 11..22)
  // Player spawns at (16, 0, -1) facing -X toward the doorway.
  // =========================================================================
  // Worn brown leather sofa
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 3.6), leatherMat)
  sofaBase.position.set(19.6, 0.24, 2.2)
  addSolidBox(sofaBase, 1.15, 0.95, 3.6, { label: 'greenroom-sofa' })
  solidBoxes[solidBoxes.length - 1].minY = 0
  solidBoxes[solidBoxes.length - 1].maxY = 0.95
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.88, 3.6), leatherMat)
  sofaBack.position.set(20.06, 0.68, 2.2)
  scene.add(sofaBack)
  for (const sz of [0.48, 3.92]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.22), leatherMat)
    arm.position.set(19.6, 0.45, sz)
    scene.add(arm)
  }

  // Coffee table + mugs & setlist paper
  const coffee = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.44, 1.9), darkWoodMat)
  coffee.position.set(17.1, 0.22, 2.2)
  addSolidBox(coffee, 1.05, 0.44, 1.9, { label: 'coffee-table' })

  const mugMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb4, roughness: 0.45 })
  for (const [mx, mz] of [[16.9, 1.75], [17.35, 2.55]]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.1, 10), mugMat)
    mug.position.set(mx, 0.49, mz)
    scene.add(mug)
  }
  const setlistSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xefe1c6, roughness: 0.9 }),
  )
  setlistSheet.rotation.x = -Math.PI / 2
  setlistSheet.rotation.z = 0.2
  setlistSheet.position.set(17.12, 0.446, 2.15)
  scene.add(setlistSheet)

  // Acoustic foam panels on Green Room east wall
  const foamPanelMat = new THREE.MeshStandardMaterial({ color: 0x22201e, roughness: 0.96, metalness: 0.02 })
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.85), foamPanelMat)
      panel.position.set(21.92, 2.2 + row * 1.0, 0.6 + col * 1.05)
      scene.add(panel)
    }
  }

  // Empty folded guitar stand in Green Room corner
  const standG = new THREE.Group()
  standG.position.set(20.6, 0, -4.6)
  standG.rotation.y = -0.6
  for (const sx of [-0.16, 0.16]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), ironMat)
    l.rotation.x = Math.PI / 2.2
    l.position.set(sx, 0.08, 0.1)
    standG.add(l)
  }
  const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), ironMat)
  upright.position.set(0, 0.36, -0.05)
  upright.rotation.x = 0.15
  standG.add(upright)
  scene.add(standG)

  // Backstage vanity dressing table + mirror framed with warm tungsten bulbs
  const vanityDesk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.68), darkWoodMat)
  vanityDesk.position.set(16.2, 0.74, 11.15)
  addSolidBox(vanityDesk, 1.75, 0.8, 0.68, { label: 'vanity-table' })
  solidBoxes[solidBoxes.length - 1].minY = 0
  solidBoxes[solidBoxes.length - 1].maxY = 2.65
  for (const [lx, lz] of [[-0.78, -0.26], [0.78, -0.26], [-0.78, 0.26], [0.78, 0.26]]) {
    const vLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), trimWoodMat)
    vLeg.position.set(16.2 + lx, 0.36, 11.15 + lz)
    vLeg.castShadow = true
    scene.add(vLeg)
  }
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.82, 0.12), trimWoodMat)
  mirrorFrame.position.set(16.2, 1.7, 11.42)
  mirrorFrame.castShadow = true
  scene.add(mirrorFrame)
  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 1.58),
    new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.14, metalness: 0.9 }),
  )
  mirrorGlass.position.set(16.2, 1.7, 11.35)
  mirrorGlass.rotation.y = Math.PI
  scene.add(mirrorGlass)
  for (let i = 0; i < 4; i++) {
    const vb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bulbMat)
    vb.position.set(15.65 + i * 0.37, 2.52, 11.35)
    scene.add(vb)
  }

  // Corner flight case & lighting in Green Room (Guitar spawns near (19.2, 0, 7.8))
  const grCase = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.9), flightMatB)
  grCase.position.set(19.4, 0.425, 9.8)
  addSolidBox(grCase, 1.2, 0.85, 0.9, { walkable: true, label: 'gr-case' })

  addHangingLamp(16.4, 4.1, 1.8, { color: 0xffba66, intensity: 34, distance: 20 })
  addHangingLamp(18.6, 3.8, 7.8, { color: 0xffb35c, intensity: 22, distance: 15 })

  // =========================================================================
  // 7. STORAGE / LOADING DOCK (South, z: -20..-8)
  // Climbable flight-case stack leads to Distortion Pedal at (-6.5, 1.3, -15.0)
  // =========================================================================
  // Closed corrugated metal roll-up garage door
  const rollDoor = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 4.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x3f403c, roughness: 0.65, metalness: 0.65 }),
  )
  rollDoor.position.set(10.5, 2.1, -19.9)
  scene.add(rollDoor)

  // Climbable flight-case staircase leading up to Pedal at (-6.5, 1.3, -15.0)
  const stepCrate1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 2.1), crateMat)
  stepCrate1.position.set(-4.35, 0.325, -15.0)
  addSolidBox(stepCrate1, 2.1, 0.65, 2.1, { walkable: true, label: 'step-crate-1' })

  const tallCase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 2.2), flightMatA)
  tallCase.position.set(-6.5, 0.65, -15.0)
  addSolidBox(tallCase, 2.2, 1.3, 2.2, { walkable: true, label: 'pedal-case-top' })

  // Extra atmospheric storage crates & flight-cases
  const storageClusters = [
    [-14.5, 0.55, -15.8, 1.6, 1.1, 1.4, flightMatB],
    [-12.6, 0.4, -16.4, 1.3, 0.8, 1.3, crateMat],
    [4.6, 0.45, -14.2, 1.5, 0.9, 1.5, flightMatA],
    [6.5, 0.7, -15.2, 1.8, 1.4, 1.5, crateMat],
    [16.2, 0.6, -14.5, 1.6, 1.2, 1.2, flightMatB],
  ]
  storageClusters.forEach(([x, y, z, sx, sy, sz, mat], idx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat)
    m.position.set(x, y, z)
    addSolidBox(m, sx, sy, sz, { walkable: sy <= 1.35, label: `storage-prop-${idx}` })
  })

  addHangingLamp(-6.2, 4.1, -14.6, { color: 0xffb35c, intensity: 30, distance: 18, cage: true })
  addHangingLamp(5.5, 4.2, -14.5, { color: 0xffa84c, intensity: 24, distance: 18, cage: true, flicker: true })
  addHangingLamp(-14.0, 4.2, -14.2, { color: 0xffb058, intensity: 22, distance: 16, cage: true })

  // =========================================================================
  // 8. BASE LIGHTING & FLOATING DUST MOTES
  // =========================================================================
  // Warm low-intensity hemisphere & ambient so dark corners stay readable
  const hemi = new THREE.HemisphereLight(0xc89a66, 0x261a12, 0.62)
  scene.add(hemi)
  const ambient = new THREE.AmbientLight(0xffe0bc, 0.34)
  scene.add(ambient)

  // Gentle warm overhead directional light for soft club grounding
  const dirLight = new THREE.DirectionalLight(0xffd2a0, 0.55)
  dirLight.position.set(6, 18, 4)
  dirLight.castShadow = preset.shadowsEnabled
  dirLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize)
  dirLight.shadow.camera.near = 1
  dirLight.shadow.camera.far = 50
  dirLight.shadow.camera.left = -26
  dirLight.shadow.camera.right = 26
  dirLight.shadow.camera.top = 24
  dirLight.shadow.camera.bottom = -24
  dirLight.shadow.bias = -0.0005
  scene.add(dirLight)
  shadowLights.push(dirLight)

  // Floating dust motes (warm amber specks drifting in club air)
  const maxDust = 420
  const dustGeo = new THREE.BufferGeometry()
  const dustPos = new Float32Array(maxDust * 3)
  const dustVel = new Float32Array(maxDust)
  for (let i = 0; i < maxDust; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 40
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 5.8
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 34
    dustVel[i] = 0.08 + Math.random() * 0.16
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setDrawRange(0, preset.dustCount)
  const dustMat = new THREE.PointsMaterial({
    map: dustSpriteTex,
    color: 0xffd79e,
    size: 0.16,
    transparent: true,
    opacity: 0.44,
    alphaTest: 0.01,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const dustPoints = new THREE.Points(dustGeo, dustMat)
  scene.add(dustPoints)

  // Celebratory tumbling vintage gig flyers (aged cream, ochre, crimson — zero neon)
  const FLYER_COUNT = 90
  const flyerGeo = new THREE.PlaneGeometry(0.24, 0.34)
  const flyerMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  const flyerMesh = new THREE.InstancedMesh(flyerGeo, flyerMat, FLYER_COUNT)
  flyerMesh.visible = false
  flyerMesh.frustumCulled = false

  const flyerColors = [
    new THREE.Color(0xefe0c2),
    new THREE.Color(0xd89b48),
    new THREE.Color(0xb33d2e),
  ]
  const flyerData = []
  const flyerDummy = new THREE.Object3D()
  for (let i = 0; i < FLYER_COUNT; i++) {
    flyerMesh.setColorAt(i, flyerColors[i % flyerColors.length])
    flyerData.push({
      x: 0,
      y: -10,
      z: 0,
      vy: 0.7 + Math.random() * 0.9,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      vrx: (Math.random() - 0.5) * 3.8,
      vry: (Math.random() - 0.5) * 3.2,
      swayPhase: Math.random() * Math.PI * 2,
    })
  }
  if (flyerMesh.instanceColor) flyerMesh.instanceColor.needsUpdate = true
  scene.add(flyerMesh)

  let flyersActive = false
  function resetFlyer(f, startHigh = true) {
    f.x = (Math.random() - 0.5) * 14
    f.y = startHigh ? 4.8 + Math.random() * 2.1 : 6.4 + Math.random() * 0.8
    f.z = 7.5 + Math.random() * 8.0
  }
  function triggerFlyers() {
    flyersActive = true
    flyerMesh.visible = true
    for (const f of flyerData) resetFlyer(f, true)
  }

  // Public helper to apply graphics quality live
  function applyQuality(key, renderer) {
    const p = CONFIG.qualityPresets[key] ?? CONFIG.qualityPresets.high
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, p.pixelRatio))
      renderer.shadowMap.enabled = p.shadowsEnabled
      renderer.shadowMap.needsUpdate = true
    }
    for (const l of shadowLights) {
      l.castShadow = p.shadowsEnabled
      l.shadow.mapSize.set(p.shadowMapSize, p.shadowMapSize)
      if (l.shadow.map) {
        l.shadow.map.dispose()
        l.shadow.map = null
      }
    }
    dustGeo.setDrawRange(0, p.dustCount)
    for (const c of volumetricMeshes) c.visible = p.volumetrics
  }

  // Velvet rope state control
  let ropeOpen = false
  function setGateOpen(open) {
    ropeOpen = open
  }

  function update(elapsed, dt, climaxFactor = 0) {
    // Subtle tungsten filament flicker
    for (const f of flickers) {
      const wave =
        Math.sin(elapsed * 13.7 + f.phase) * 0.04 +
        Math.sin(elapsed * 29.3 + f.phase * 2) * 0.02
      f.light.intensity = f.base * (1 + wave)
    }

    // Drift dust motes
    const arr = dustGeo.attributes.position.array
    for (let i = 0; i < dustGeo.drawRange.count; i++) {
      arr[i * 3 + 1] += dustVel[i] * dt
      arr[i * 3] += Math.sin(elapsed * 0.35 + i) * 0.04 * dt
      if (arr[i * 3 + 1] > 6.6) arr[i * 3 + 1] = 0.6
    }
    dustGeo.attributes.position.needsUpdate = true

    // Smoothly drop/fade velvet rope when gate opens
    if (ropeOpen) {
      velvetRope.position.y = THREE.MathUtils.lerp(velvetRope.position.y, -0.9, 1 - Math.exp(-4 * dt))
      velvetRope.visible = velvetRope.position.y > -0.75
    }

    // Stage spotlight sweep (gentle during gameplay, dramatic during climax!)
    stageSpots.forEach((s) => {
      const sweepAmp = 0.35 + climaxFactor * 3.8
      const sweepSpeed = 0.55 + climaxFactor * 2.4
      s.spot.target.position.x = s.baseTargetX + Math.sin(elapsed * sweepSpeed + s.phase) * sweepAmp
      s.spot.intensity = s.baseIntensity * (1 + climaxFactor * (0.65 + 0.35 * Math.sin(elapsed * 7 + s.phase)))
    })

    // Tumbling vintage gig flyers during climax celebration
    if (flyersActive) {
      for (let i = 0; i < FLYER_COUNT; i++) {
        const f = flyerData[i]
        f.y -= f.vy * dt
        f.x += Math.sin(elapsed * 1.9 + f.swayPhase) * 0.55 * dt
        f.z += Math.cos(elapsed * 1.3 + f.swayPhase) * 0.35 * dt
        f.rx += f.vrx * dt
        f.ry += f.vry * dt
        if (f.y < 0.15) {
          if (climaxFactor > 0.5) resetFlyer(f, false)
          else f.y = 0.15
        }
        flyerDummy.position.set(f.x, f.y, f.z)
        flyerDummy.rotation.set(f.rx, f.ry, f.rz)
        flyerDummy.updateMatrix()
        flyerMesh.setMatrixAt(i, flyerDummy.matrix)
      }
      flyerMesh.instanceMatrix.needsUpdate = true
    }
  }

  return {
    wallBoxes,
    solidBoxes,
    ramps,
    applyQuality,
    setGateOpen,
    triggerFlyers,
    update,
  }
}
