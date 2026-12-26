import * as THREE from 'three'
import { CONFIG } from './config.js'

// ---------------------------------------------------------------------------
// Positional stage audio (listener on camera, speaker anchored on stage)
// ---------------------------------------------------------------------------
export function createStageAudio(camera, scene) {
  const cfg = CONFIG.audio

  const listener = new THREE.AudioListener()
  camera.add(listener)

  const sound = new THREE.PositionalAudio(listener)
  sound.setRefDistance(cfg.refDistance)
  sound.setMaxDistance(cfg.maxDistance)
  sound.setRolloffFactor(cfg.rolloffFactor)
  sound.setDistanceModel('inverse')
  sound.setVolume(cfg.volume)
  sound.setLoop(cfg.loop)

  const speakers = new THREE.Object3D()
  speakers.position.set(0, 2.2, 14.5)
  scene.add(speakers)
  speakers.add(sound)

  const loader = new THREE.AudioLoader()
  let started = false
  let muted = false

  const loadPromise = new Promise((resolve) => {
    loader.load(
      cfg.trackUrl,
      (buf) => resolve(buf),
      undefined,
      (err) => {
        console.warn(`[audio] failed to load ${cfg.trackUrl}`, err)
        resolve(null)
      },
    )
  })

  return {
    listener,
    sound,
    whenReady: () => loadPromise,

    async unlock() {
      if (listener.context.state === 'suspended') {
        await listener.context.resume()
      }
      const buf = await loadPromise
      if (!buf) return false
      if (!started) {
        sound.setBuffer(buf)
        sound.setVolume(muted ? 0 : cfg.volume)
        sound.play()
        started = true
      }
      return true
    },

    setPaused(paused) {
      if (!started) return
      if (paused) {
        if (sound.isPlaying) sound.pause()
      } else if (sound.buffer && !sound.isPlaying) {
        sound.play()
      }
    },

    setMuted(m) {
      muted = m
      sound.setVolume(muted ? 0 : cfg.volume)
    },

    isMuted: () => muted,

    setClimaxVolume() {
      if (!muted) sound.setVolume(Math.min(1.0, cfg.volume * 1.15))
    },

    isStarted: () => started,
  }
}
