import * as THREE from 'three'

// ---------------------------------------------------------------------------
// CONFIG — central tuning for The Lost Riffs v2 ("The Basement" livehouse)
// ---------------------------------------------------------------------------
export const CONFIG = {
  assets: {
    playerModel: 'models/male_character_rigged.fbx',
    animations: {
      idle: 'models/Idle.fbx',
      walk: 'models/Walking_male.fbx',
      run: 'models/Run.fbx',
      jump: 'models/Jumping.fbx',
    },
    npcModels: {
      emma: 'models/emma.fbx',
      jason: 'models/jason.fbx',
    },
  },

  character: {
    playerScale: 0.01, // FBX is authored in centimetres
    npcScale: 0.01,
    fadeDuration: 0.22,
    jumpStartOffset: 0.42,
    jumpTimeScale: 0.92,
  },

  player: {
    radius: 0.38,
    height: 1.75,
    // Spawn inside the Green Room facing -X through the wide doorway into Main Hall
    startPosition: new THREE.Vector3(16, 0, -1),
    startYaw: -Math.PI / 2,
  },

  movement: {
    walkSpeed: 5.0,
    sprintSpeed: 9.2,
    acceleration: 42,
    deceleration: 30,
    turnSpeed: 14,
    // Allows smooth walk-up onto the 0.45m stage ramp/steps
    stepHeight: 0.45,
  },

  jump: {
    jumpHeight: 1.65,
    gravity: -26,
    coyoteTime: 0.12,
    jumpBufferTime: 0.14,
  },

  camera: {
    distance: 5.0,
    minDistance: 1.3,
    lookAtHeight: 1.35,
    fov: 58,
    minPitch: -0.25,
    maxPitch: 0.95,
    initialPitch: 0.28,
    mouseSensitivity: 0.0024,
    keyboardYawSpeed: 2.2,
    yawSmoothing: 14,
    pitchSmoothing: 14,
    positionLerp: 10,
    lookLerp: 14,
    wallMargin: 0.28,
    ceilingLimit: 6.75,
  },

  world: {
    minX: -22,
    maxX: 22,
    minZ: -20,
    maxZ: 20,
    ceilingY: 7.5,
  },

  stage: {
    minX: -8,
    maxX: 8,
    minZ: 10,
    maxZ: 19,
    height: 0.45,
    rampMinX: -3,
    rampMaxX: 3,
    rampMinZ: 8.2,
    rampMaxZ: 10.0,
    center: new THREE.Vector3(0, 0.45, 14.5),
  },

  collectibles: {
    pickupRadius: 1.85,
    pickupHeightTolerance: 0.85,
    bobAmplitude: 0.09,
    bobSpeed: 2.3,
    spinSpeed: 1.05,
  },

  npc: {
    interactRadius: 3.1,
    dialogueRadius: 4.4,
    lookRadius: 6.5,
    colliderRadius: 0.6,
  },

  timer: {
    totalSeconds: 15 * 60,
  },

  audio: {
    stageMusicUrl: 'audio/stage-rock.mp3',
    ambienceUrl: 'audio/club-ambience.ogg',
    applauseUrl: 'audio/crowd-applause.mp3',
    guitarChordUrl: 'audio/guitar-pickup.mp3',
    footstepUrls: [
      'audio/step-wood-1.ogg',
      'audio/step-wood-2.ogg',
      'audio/step-wood-3.ogg',
    ],
    defaults: {
      music: 0.55,
      ambience: 0.22,
      sfx: 0.55,
      muted: false,
    },
    stagePositional: {
      refDistance: 7.5,
      maxDistance: 50,
      rolloffFactor: 1.9,
    },
  },

  qualityPresets: {
    low: {
      label: 'Low',
      pixelRatio: 1.0,
      shadowsEnabled: false,
      shadowMapSize: 512,
      dustCount: 90,
      volumetrics: false,
      bloom: false,
      bloomStrength: 0,
    },
    medium: {
      label: 'Medium',
      pixelRatio: 1.5,
      shadowsEnabled: true,
      shadowMapSize: 1024,
      dustCount: 220,
      volumetrics: true,
      bloom: true,
      bloomStrength: 0.28,
    },
    high: {
      label: 'High',
      pixelRatio: 2.0,
      shadowsEnabled: true,
      shadowMapSize: 2048,
      dustCount: 420,
      volumetrics: true,
      bloom: true,
      bloomStrength: 0.34,
    },
  },

  // Named indoor zones for HUD banner & minimap context
  zones: [
    { id: 'stage', label: 'MAIN STAGE', minX: -8, maxX: 8, minZ: 10, maxZ: 20 },
    { id: 'green_room', label: 'GREEN ROOM', minX: 11, maxX: 22, minZ: -8, maxZ: 20 },
    { id: 'merch_bar', label: 'MERCH & BAR', minX: -22, maxX: -11, minZ: -8, maxZ: 20 },
    { id: 'storage', label: 'STORAGE DOCK', minX: -22, maxX: 22, minZ: -20, maxZ: -8 },
    { id: 'main_hall', label: 'MAIN HALL', minX: -11, maxX: 11, minZ: -8, maxZ: 20 },
  ],
}

export function getZoneAt(x, z) {
  for (const zone of CONFIG.zones) {
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      return zone
    }
  }
  return CONFIG.zones[CONFIG.zones.length - 1]
}

export function isOnStageDeck(pos) {
  const s = CONFIG.stage
  return (
    pos.x >= s.minX + 0.3 &&
    pos.x <= s.maxX - 0.3 &&
    pos.z >= s.minZ + 0.25 &&
    pos.z <= s.maxZ - 0.3 &&
    pos.y >= s.height - 0.18
  )
}
