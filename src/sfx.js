// ---------------------------------------------------------------------------
// Zero-asset Web Audio procedural SFX tailored for an underground rock club
// ---------------------------------------------------------------------------
export function createSfx(audioContext = null) {
  let ctx = audioContext
  let muted = false
  let noiseBuffer = null

  function ensureContext() {
    if (muted) return null
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ctx = new AC()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    if (!noiseBuffer) {
      const len = ctx.sampleRate * 0.4
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = noiseBuffer.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    }
    return ctx
  }

  function playPowerChord(freqs, duration = 0.7, gainPeak = 0.14) {
    const c = ensureContext()
    if (!c) return
    const now = c.currentTime
    const master = c.createGain()
    master.gain.setValueAtTime(0.001, now)
    master.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015)
    master.gain.exponentialRampToValueAtTime(0.001, now + duration)

    // Warm amp-style lowpass filter
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1450, now)
    filter.frequency.exponentialRampToValueAtTime(520, now + duration)

    master.connect(filter)
    filter.connect(c.destination)

    for (const f of freqs) {
      const osc = c.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(f, now)
      osc.connect(master)
      osc.start(now)
      osc.stop(now + duration + 0.04)
    }
  }

  return {
    setMuted(m) {
      muted = m
    },

    playFootstep(sprinting = false) {
      const c = ensureContext()
      if (!c) return
      const now = c.currentTime
      const osc = c.createOscillator()
      const g = c.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(sprinting ? 105 : 86, now)
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.07)
      g.gain.setValueAtTime(sprinting ? 0.08 : 0.045, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
      osc.connect(g)
      g.connect(c.destination)
      osc.start(now)
      osc.stop(now + 0.09)
    },

    playJump() {
      const c = ensureContext()
      if (!c) return
      const now = c.currentTime
      const osc = c.createOscillator()
      const g = c.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(120, now)
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.12)
      g.gain.setValueAtTime(0.08, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
      osc.connect(g)
      g.connect(c.destination)
      osc.start(now)
      osc.stop(now + 0.15)
    },

    playLand(intensity = 0.7) {
      const c = ensureContext()
      if (!c) return
      const now = c.currentTime
      const osc = c.createOscillator()
      const g = c.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(92, now)
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.12)
      g.gain.setValueAtTime(0.11 * Math.max(0.3, intensity), now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13)
      osc.connect(g)
      g.connect(c.destination)
      osc.start(now)
      osc.stop(now + 0.14)
    },

    playPickup(index = 0) {
      // Climbing rock riff progression across the 4 pickups (A minor power chords)
      const chords = [
        [220, 329.63],       // A5
        [261.63, 392.0],     // C5
        [293.66, 440.0],     // D5
        [329.63, 493.88, 659.25], // E5 big finish
      ]
      playPowerChord(chords[index % chords.length], index === 3 ? 1.1 : 0.65, 0.13)
    },

    playDialogue() {
      const c = ensureContext()
      if (!c) return
      const now = c.currentTime
      const osc = c.createOscillator()
      const g = c.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(330, now)
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.08)
      g.gain.setValueAtTime(0.07, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
      osc.connect(g)
      g.connect(c.destination)
      osc.start(now)
      osc.stop(now + 0.1)
    },

    playGateOpen() {
      const c = ensureContext()
      if (!c) return
      playPowerChord([146.83, 220], 0.55, 0.12) // Low D5 latch drop
    },

    playWinRiff() {
      const c = ensureContext()
      if (!c) return
      // Celebratory power chord
      playPowerChord([110, 164.81, 220, 329.63], 1.85, 0.18)

      // Warm filtered crowd cheer swell
      if (noiseBuffer) {
        const now = c.currentTime
        const src = c.createBufferSource()
        src.buffer = noiseBuffer
        src.loop = true
        const bp = c.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.setValueAtTime(920, now)
        bp.Q.setValueAtTime(0.65, now)
        const g = c.createGain()
        g.gain.setValueAtTime(0.001, now)
        g.gain.linearRampToValueAtTime(0.11, now + 0.55)
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.8)
        src.connect(bp)
        bp.connect(g)
        g.connect(c.destination)
        src.start(now)
        src.stop(now + 2.9)
      }
    },
  }
}
