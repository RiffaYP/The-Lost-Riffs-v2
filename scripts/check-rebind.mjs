// Verifies the player rig, orientation convention, and retargetClipWorld()
// directly against male_character_rigged.fbx and all 4 Mixamo clips:
//   node scripts/check-rebind.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const models = join(here, '..', 'public', 'models')

globalThis.window = globalThis
globalThis.self = globalThis

let blobCount = 0
const createdBlobs = []
globalThis.URL = {
  ...globalThis.URL,
  createObjectURL: (blob) => {
    blobCount++
    createdBlobs.push(blob)
    return `blob:mock-${blobCount}`
  },
  revokeObjectURL: () => {},
}

class FakeImage {
  constructor() {
    this.style = {}
  }
  addEventListener(evt, cb) {
    if (evt === 'load') setTimeout(() => cb?.(), 0)
  }
  removeEventListener() {}
  set src(v) {
    this._src = v
  }
  get src() {
    return this._src
  }
}
globalThis.Image = FakeImage
globalThis.document = {
  createElementNS: () => new FakeImage(),
  createElement: () => new FakeImage(),
}

const origWarn = console.warn
const warnings = []
console.warn = (...args) => {
  const msg = args.join(' ')
  warnings.push(msg)
  if (!msg.includes('ShininessExponent')) origWarn(...args)
}

const THREE = await import('three')
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')
const {
  retargetClipWorld,
  collectBoneMap,
  findRestBone,
  createPlayerRoot,
  sanitizePlayerMesh,
} = await import('../src/player.js')

const assert = (cond, msg) => {
  if (!cond) {
    console.error('FAIL:', msg)
    process.exit(1)
  }
}

function parseFbx(name) {
  const buf = readFileSync(join(models, name))
  return new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '')
}

function boneDir(boneA, boneB, out) {
  const pa = new THREE.Vector3().setFromMatrixPosition(boneA.matrixWorld)
  const pb = new THREE.Vector3().setFromMatrixPosition(boneB.matrixWorld)
  return out.subVectors(pb, pa).normalize()
}

// Verify spawn orientation convention (default PI = -Z)
const testScene = new THREE.Scene()
const testRoot = createPlayerRoot(testScene)
assert(
  Math.abs(testRoot.rotation.y - Math.PI) < 1e-6,
  `player root should spawn facing -Z (PI), got ${testRoot.rotation.y}`,
)

const beforeBlobs = blobCount
const beforeWarns = warnings.length
const playerModel = parseFbx('male_character_rigged.fbx')
const newBlobs = createdBlobs.slice(beforeBlobs)
const webpBlobs = newBlobs.filter((b) => b.type === 'image/webp').length
const undefWarns = warnings.slice(beforeWarns).filter((w) => w.includes('Undefined filename'))
assert(undefWarns.length === 0, `player Undefined filename warning(s): ${undefWarns.join('; ')}`)
assert(webpBlobs >= 3, `expected >= 3 embedded image/webp textures on player, got ${webpBlobs}`)
console.log(`[player] blobs=${newBlobs.length} (webp=${webpBlobs}) undefWarns=${undefWarns.length}`)
playerModel.scale.setScalar(0.01)
playerModel.updateMatrixWorld(true)
const playerBones = collectBoneMap(playerModel)
assert(playerBones.size > 20, 'player FBX must expose a skeleton')
assert(playerBones.has('Hips'), 'player must expose a "Hips" bone')
assert(playerBones.has('Chest'), 'player must expose a "Chest" bone')

const CORE_BONES = [
  'Hips', 'Spine', 'Chest', 'Neck', 'Head',
  'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot',
  'RightUpLeg', 'RightLeg', 'RightFoot',
]
const ARM_PAIRS = [['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand']]
const LEG_PAIRS = [['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot']]
const CLIPS = [['idle', 'Idle.fbx'], ['walk', 'Walking_male.fbx'], ['run', 'Run.fbx'], ['jump', 'Jumping.fbx']]

const tgtHipsRest = playerBones.get('Hips').position.clone()

for (const [key, file] of CLIPS) {
  const srcRoot = parseFbx(file)
  const srcClip = srcRoot.animations?.[0]
  assert(!!srcClip, `${file} must contain an animation clip`)

  let srcSkinned = null
  srcRoot.traverse((o) => {
    if (!srcSkinned && o.isSkinnedMesh) srcSkinned = o
  })
  const srcBones = collectBoneMap(srcRoot)

  const tgtRoot = parseFbx('male_character_rigged.fbx')
  tgtRoot.scale.setScalar(0.01)
  tgtRoot.updateMatrixWorld(true)
  const sanitizeStats = sanitizePlayerMesh(tgtRoot)
  assert(sanitizeStats.cutTriangles === 0, `[${key}] sanitizePlayerMesh must not cut triangles`)
  const tgtBones = collectBoneMap(tgtRoot)

  const retargeted = retargetClipWorld(
    srcClip,
    key,
    { root: srcRoot, bones: srcBones, skinned: srcSkinned },
    { root: tgtRoot, bones: tgtBones },
  )
  assert(!!retargeted, `retargetClipWorld returned null for ${key}`)

  for (const bName of CORE_BONES) {
    assert(!!retargeted.tracks.find((t) => t.name === `${bName}.quaternion`), `[${key}] missing track ${bName}`)
  }
  for (const track of retargeted.tracks) {
    for (let i = 0; i < track.values.length; i++) {
      assert(Number.isFinite(track.values[i]), `[${key}] non-finite in ${track.name}[${i}]`)
    }
  }

  const hipsPosTrack = retargeted.tracks.find((t) => t.name === 'Hips.position')
  assert(!!hipsPosTrack, `[${key}] missing Hips.position track`)
  let maxXZDrift = 0
  let maxYDelta = 0
  for (let i = 0; i < hipsPosTrack.values.length; i += 3) {
    maxXZDrift = Math.max(maxXZDrift, Math.abs(hipsPosTrack.values[i] - tgtHipsRest.x), Math.abs(hipsPosTrack.values[i + 2] - tgtHipsRest.z))
    maxYDelta = Math.max(maxYDelta, Math.abs(hipsPosTrack.values[i + 1] - tgtHipsRest.y))
  }
  assert(maxXZDrift < 1e-4, `[${key}] Hips XZ drift too large: ${maxXZDrift}`)
  if (key === 'jump') assert(maxYDelta < 1e-4, `[jump] Hips Y should be locked`)

  const srcMixer = new THREE.AnimationMixer(srcSkinned ?? srcRoot)
  const srcAction = srcMixer.clipAction(srcClip)
  srcAction.setLoop(THREE.LoopOnce, 1); srcAction.clampWhenFinished = true; srcAction.play()

  const tgtMixer = new THREE.AnimationMixer(tgtRoot)
  const tgtAction = tgtMixer.clipAction(retargeted)
  tgtAction.setLoop(THREE.LoopOnce, 1); tgtAction.clampWhenFinished = true; tgtAction.play()

  const vSrc = new THREE.Vector3()
  const vTgt = new THREE.Vector3()
  let maxArmErr = 0
  let maxLegErr = 0
  for (const frac of [0, 0.25, 0.5, 0.75]) {
    const t = srcClip.duration * frac
    srcMixer.setTime(t); srcRoot.updateMatrixWorld(true)
    tgtMixer.setTime(t); tgtRoot.updateMatrixWorld(true)
    for (const [a, b] of ARM_PAIRS) {
      boneDir(findRestBone(srcBones, a), findRestBone(srcBones, b), vSrc)
      boneDir(tgtBones.get(a), tgtBones.get(b), vTgt)
      maxArmErr = Math.max(maxArmErr, THREE.MathUtils.radToDeg(vSrc.angleTo(vTgt)))
    }
    for (const [a, b] of LEG_PAIRS) {
      boneDir(findRestBone(srcBones, a), findRestBone(srcBones, b), vSrc)
      boneDir(tgtBones.get(a), tgtBones.get(b), vTgt)
      maxLegErr = Math.max(maxLegErr, THREE.MathUtils.radToDeg(vSrc.angleTo(vTgt)))
    }
  }

  console.log(`[${key.padEnd(4)}] tracks=${retargeted.tracks.length} dur=${srcClip.duration.toFixed(2)}s maxArmErr=${maxArmErr.toFixed(1)}deg maxLegErr=${maxLegErr.toFixed(1)}deg hipsXZDrift=${maxXZDrift.toFixed(5)}`)
  assert(maxArmErr < 15, `[${key}] arm angular error too high: ${maxArmErr.toFixed(1)}deg`)
  assert(maxLegErr < 35, `[${key}] leg angular error too high: ${maxLegErr.toFixed(1)}deg`)
}

console.log('PASS: all 4 clips retargeted accurately onto male_character_rigged.fbx.')
