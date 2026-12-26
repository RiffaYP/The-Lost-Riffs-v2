import * as THREE from 'three'

/** Frame-rate independent shortest-arc angle damping. */
export function dampAngle(current, target, speed, dt) {
  let diff = (target - current) % (Math.PI * 2)
  if (diff > Math.PI) diff -= Math.PI * 2
  if (diff < -Math.PI) diff += Math.PI * 2
  const blend = 1 - Math.exp(-speed * dt)
  return current + diff * blend
}

/** Smoothstep clamped to [0, 1]. */
export function smoothstep(edge0, edge1, x) {
  if (edge1 === edge0) return x >= edge0 ? 1 : 0
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Format seconds into MM:SS. */
export function formatTime(seconds) {
  const secs = Math.max(0, Math.ceil(seconds))
  const m = String(Math.floor(secs / 60)).padStart(2, '0')
  const s = String(secs % 60).padStart(2, '0')
  return `${m}:${s}`
}
