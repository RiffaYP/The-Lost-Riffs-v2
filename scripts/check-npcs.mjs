// Verifies compressed NPC FBX models (emma.fbx & jason.fbx) parse cleanly
// with embedded WebP textures, full Mixamo skeletons, realistic height, and
// working Idle/Walk AnimationMixer playback:
//   node scripts/check-npcs.mjs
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

// Track FBXLoader warnings
const origWarn = console.warn
const warnings = []
console.warn = (...args) => {
  const msg = args.join(' ')
  warnings.push(msg)
  if (!msg.includes('ShininessExponent')) origWarn(...args)
}

const THREE = await import('three')
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')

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

const idleClip = parseFbx('Idle.fbx').animations?.[0]
const walkClip = parseFbx('Walking_male.fbx').animations?.[0]
assert(!!idleClip, 'Idle.fbx missing animation clip')
assert(!!walkClip, 'Walking_male.fbx missing animation clip')

for (const name of ['emma.fbx', 'jason.fbx']) {
  const beforeBlobs = blobCount
  const beforeWarns = warnings.length
  const model = parseFbx(name)
  model.scale.setScalar(0.01)
  model.updateMatrixWorld(true)

  const newBlobs = createdBlobs.slice(beforeBlobs)
  const webpBlobs = newBlobs.filter((b) => b.type === 'image/webp').length
  const undefWarns = warnings.slice(beforeWarns).filter((w) => w.includes('Undefined filename'))
  assert(undefWarns.length === 0, `[${name}] Undefined filename warning(s): ${undefWarns.join('; ')}`)
  assert(webpBlobs > 0, `[${name}] expected embedded image/webp textures, got ${webpBlobs}`)

  const bones = []
  model.traverse((o) => {
    if (o.isBone) bones.push(o)
  })
  assert(bones.length >= 50, `[${name}] expected >= 50 bones, got ${bones.length}`)
  const hasHips = bones.some((b) => b.name.includes('Hips'))
  const hasHead = bones.some((b) => b.name.includes('Head'))
  assert(hasHips && hasHead, `[${name}] missing Hips or Head bone`)

  const box = new THREE.Box3().setFromObject(model)
  const height = box.max.y - box.min.y
  assert(height >= 1.4 && height <= 2.2, `[${name}] unrealistic height: ${height.toFixed(2)}m`)

  // Evaluate both clips at t=0.5s with AnimationMixer
  const mixer = new THREE.AnimationMixer(model)
  for (const [label, clip] of [['idle', idleClip], ['walk', walkClip]]) {
    const action = mixer.clipAction(clip)
    action.reset().play()
    mixer.setTime(0.5)
    model.updateMatrixWorld(true)
    for (const b of bones) {
      assert(Number.isFinite(b.quaternion.x) && Number.isFinite(b.position.y), `[${name}/${label}] NaN in ${b.name}`)
    }
    action.stop()
  }

  console.log(
    `[${name.padEnd(9)}] bones=${bones.length} height=${height.toFixed(2)}m blobs=${newBlobs.length} (webp=${webpBlobs}) undefWarns=${undefWarns.length}`,
  )
}

console.log('PASS: both compressed NPC models parsed with WebP textures and valid Mixamo clips.')
