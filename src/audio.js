import * as THREE from 'three'
import { CONFIG } from './config.js'

// ---------------------------------------------------------------------------
// Real Recorded Audio Engine (CC0/PD assets — zero synth oscillators)
//   - 3D positional stage rock music anchored at the Main Stage speakers
//   - Subtle looping indoor club ambience
//   - Real wood footsteps, guitar chord strums, and crowd applause
//   - Persistent Music / Ambience / SFX volume sliders + custom local track loader
// ---------------------------------------------------------------------------
const STORAGE_KEY = 'the-lost-riffs-v2:audio'

function loadSettings() {
  const defs = CONFIG.audio.defaults
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY)
    if (!raw) return { ...defs }
    const p = JSON.parse(raw)
    return {
      music: typeof p.music === 'number' ? THREE.MathUtils.clamp(p.music, 0, 1) : defs.music,
      ambience: typeof p.ambience === 'number' ? THREE.MathUtils.clamp(p.ambience, 0, 1) : defs.ambience,
      sfx: typeof p.sfx === 'number' ? THREE.MathUtils.clamp(p.sfx, 0, 1) : defs.sfx,
      muted: Boolean(p.muted),
    }
  } catch {
    return { ...defs }
  }
}

function saveSettings(s) {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    // Ignore storage errors in private mode
  }
}

export function createAudioSystem(camera, scene) {
  const cfg = CONFIG.audio
  const settings = loadSettings()

  const listener = new THREE.AudioListener()
  camera.add(listener)
  const ctx = listener.context

  // Dedicated gain node for one-shot recorded SFX
  const sfxGain = ctx.createGain()
  sfxGain.gain.value = settings.muted ? 0 : settings.sfx
  sfxGain.connect(listener.getInput())

  // 3D positional stage rock track
  const stageSpeakers = new THREE.Object3D()
  stageSpeakers.position.set(0, 2.2, 14.5)
  scene.add(stageSpeakers)

  const musicSound = new THREE.PositionalAudio(listener)
  musicSound.setRefDistance(cfg.stagePositional.refDistance)
  musicSound.setMaxDistance(cfg.stagePositional.maxDistance)
  musicSound.setRolloffFactor(cfg.stagePositional.rolloffFactor)
  musicSound.setDistanceModel('inverse')
  musicSound.setLoop(true)
  stageSpeakers.add(musicSound)

  // Non-positional subtle indoor club chatter ambience
  const ambienceSound = new THREE.Audio(listener)
  ambienceSound.setLoop(true)

  let climaxBoost = false
  let started = false
  let paused = false
  let lastStepIdx = -1

  function applyGains() {
    const mVol = settings.muted ? 0 : Math.min(1, settings.music * (climaxBoost ? 1.25 : 1))
    const aVol = settings.muted ? 0 : settings.ambience
    const sVol = settings.muted ? 0 : settings.sfx
    musicSound.setVolume(mVol)
    ambienceSound.setVolume(aVol)
    sfxGain.gain.setTargetAtTime(sVol, ctx.currentTime, 0.03)
  }
  applyGains()

  // Safe AudioLoader wrapper — never throws or blocks gameplay if a file fails (e.g. Safari .ogg)
  const loader = new THREE.AudioLoader()
  const loadBuf = (url) =>
    new Promise((resolve) => {
      loader.load(
        url,
        (buf) => resolve(buf),
        undefined,
        (err) => {
          console.warn(`[audio] skipped ${url}:`, err?.message ?? err)
          resolve(null)
        },
      )
    })

  let applauseBuf = null
  let guitarBuf = null
  let footstepBufs = []

  const preloadPromise = Promise.all([
    loadBuf(cfg.stageMusicUrl),
    loadBuf(cfg.ambienceUrl),
    loadBuf(cfg.applauseUrl),
    loadBuf(cfg.guitarChordUrl),
    ...cfg.footstepUrls.map(loadBuf),
  ]).then(([musicB, ambB, appB, guitarB, ...steps]) => {
    if (musicB && !musicSound.buffer) musicSound.setBuffer(musicB)
    if (ambB && !ambienceSound.buffer) ambienceSound.setBuffer(ambB)
    applauseBuf = appB
    guitarBuf = guitarB
    footstepBufs = steps.filter(Boolean)

    // Start immediately if unlock() was already clicked before downloads finished
    if (started && !paused) {
      if (musicSound.buffer && !musicSound.isPlaying) musicSound.play()
      if (ambienceSound.buffer && !ambienceSound.isPlaying) ambienceSound.play()
    }
  })

  function playOneShot(buffer, { gain = 1, rate = 1, maxDuration = 0 } = {}) {
    if (!buffer || settings.muted || settings.sfx <= 0.001) return
    if (ctx.state === 'suspended') return
    try {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.playbackRate.value = rate
      const g = ctx.createGain()
      g.gain.value = gain
      src.connect(g)
      g.connect(sfxGain)
      src.start(0)
      if (maxDuration > 0) {
        const playLen = buffer.duration / Math.max(0.1, rate)
        const dur = Math.min(maxDuration, playLen)
        if (dur > 0.06) {
          const now = ctx.currentTime
          g.gain.setValueAtTime(gain, now + Math.max(0.02, dur - 0.18))
          g.gain.linearRampToValueAtTime(0.001, now + dur)
          src.stop(now + dur + 0.02)
        }
      }
    } catch {
      // Ignore playback race errors
    }
  }

  return {
    whenReady: () => preloadPromise,

    async unlock() {
      try {
        if (ctx.state === 'suspended') await ctx.resume()
      } catch {
        return false
      }
      started = true
      applyGains()
      if (!paused) {
        if (musicSound.buffer && !musicSound.isPlaying) musicSound.play()
        if (ambienceSound.buffer && !ambienceSound.isPlaying) ambienceSound.play()
      }
      return true
    },

    setPaused(p) {
      paused = Boolean(p)
      if (!started) return
      if (paused) {
        if (musicSound.isPlaying) musicSound.pause()
        if (ambienceSound.isPlaying) ambienceSound.pause()
      } else {
        if (musicSound.buffer && !musicSound.isPlaying) musicSound.play()
        if (ambienceSound.buffer && !ambienceSound.isPlaying) ambienceSound.play()
      }
    },

    setClimaxMode(on) {
      climaxBoost = Boolean(on)
      applyGains()
    },

    getSettings: () => ({ ...settings }),

    setVolumes({ music, ambience, sfx }) {
      if (typeof music === 'number') settings.music = THREE.MathUtils.clamp(music, 0, 1)
      if (typeof ambience === 'number') settings.ambience = THREE.MathUtils.clamp(ambience, 0, 1)
      if (typeof sfx === 'number') settings.sfx = THREE.MathUtils.clamp(sfx, 0, 1)
      saveSettings(settings)
      applyGains()
    },

    setMuted(m) {
      settings.muted = Boolean(m)
      saveSettings(settings)
      applyGains()
    },

    toggleMute() {
      settings.muted = !settings.muted
      saveSettings(settings)
      applyGains()
      return settings.muted
    },

    playFootstep(sprinting = false) {
      if (footstepBufs.length === 0) return
      let idx = Math.floor(Math.random() * footstepBufs.length)
      if (footstepBufs.length > 1 && idx === lastStepIdx) idx = (idx + 1) % footstepBufs.length
      lastStepIdx = idx
      const rate = 0.94 + Math.random() * 0.14
      playOneShot(footstepBufs[idx], { gain: sprinting ? 0.58 : 0.34, rate })
    },

    playLand(intensity = 0.7) {
      if (footstepBufs.length === 0) return
      const gain = THREE.MathUtils.clamp(0.32 + intensity * 0.38, 0.25, 0.75)
      playOneShot(footstepBufs[0], { gain, rate: 0.82 })
    },

    playPickup(index = 0) {
      const ratios = [0.94, 1.0, 1.06, 1.12]
      playOneShot(guitarBuf, { gain: 0.72, rate: ratios[index % ratios.length], maxDuration: 1.8 })
    },

    playRiffHit(lane = 0, isPerfect = false) {
      const ratios = [0.89, 1.0, 1.12, 1.26]
      playOneShot(guitarBuf, {
        gain: isPerfect ? 0.9 : 0.68,
        rate: ratios[lane % ratios.length],
        maxDuration: 1.5,
      })
    },

    playApplause() {
      playOneShot(applauseBuf, { gain: 0.75, rate: 1.0, maxDuration: 6.5 })
    },

    async loadCustomTrack(file) {
      if (!file) return { ok: false, name: '' }
      try {
        if (ctx.state === 'suspended') await ctx.resume()
        const arr = await file.arrayBuffer()
        const decoded = await ctx.decodeAudioData(arr)
        if (musicSound.isPlaying || musicSound.source) {
          try {
            musicSound.stop()
          } catch {
            // Ignore if already stopped
          }
        }
        musicSound.offset = 0
        if (typeof musicSound._progress === 'number') musicSound._progress = 0
        musicSound.setBuffer(decoded)
        musicSound.setLoop(true)
        started = true
        applyGains()
        if (!paused) musicSound.play()
        return { ok: true, name: file.name }
      } catch (err) {
        console.warn('[audio] failed to decode custom track:', err)
        return { ok: false, name: file.name }
      }
    },
  }
}
