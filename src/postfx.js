import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { CONFIG } from './config.js'

// ---------------------------------------------------------------------------
// Warm Subtle Tungsten Bloom Post-Processing
// High threshold (0.86) ensures only Edison bulbs, par-can lenses, warm signs,
// and bright rim highlights receive soft analog halation — zero neon wash.
// ---------------------------------------------------------------------------
export function createPostFX(renderer, scene, camera, qualityKey = 'high') {
  let preset = CONFIG.qualityPresets[qualityKey] ?? CONFIG.qualityPresets.high
  let enabled = Boolean(preset.bloom)
  let baseStrength = preset.bloomStrength ?? 0

  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(renderer.getPixelRatio())
  composer.setSize(window.innerWidth, window.innerHeight)

  const renderPass = new RenderPass(scene, camera)
  composer.addPass(renderPass)

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    baseStrength,
    0.45, // soft analog radius
    0.86, // only hot tungsten highlights bloom
  )
  composer.addPass(bloomPass)

  const outputPass = new OutputPass()
  composer.addPass(outputPass)

  function applyQuality(key) {
    preset = CONFIG.qualityPresets[key] ?? CONFIG.qualityPresets.high
    enabled = Boolean(preset.bloom)
    baseStrength = preset.bloomStrength ?? 0
    bloomPass.strength = baseStrength
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(window.innerWidth, window.innerHeight)
    bloomPass.resolution.set(window.innerWidth, window.innerHeight)
  }

  function resize(w, h) {
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(w, h)
    bloomPass.resolution.set(w, h)
  }

  function render(climaxFactor = 0) {
    if (!enabled || baseStrength <= 0) {
      renderer.render(scene, camera)
      return
    }
    bloomPass.strength = baseStrength + climaxFactor * 0.14
    composer.render()
  }

  return {
    composer,
    bloomPass,
    applyQuality,
    resize,
    render,
    isEnabled: () => enabled,
  }
}
