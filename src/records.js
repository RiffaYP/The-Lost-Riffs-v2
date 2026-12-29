import { formatTime } from './utils.js'

// ---------------------------------------------------------------------------
// Personal Best Records Persistence (safe localStorage wrapper)
// ---------------------------------------------------------------------------
const STORAGE_KEY = 'the-lost-riffs-v2:records'

const RATING_RANK = {
  'ENCORE READY!': 1,
  'SOLID GIG!': 2,
  'CROWD FAVORITE!': 3,
  'LEGENDARY SET!': 4,
}

function emptyRecords() {
  return {
    bestElapsedSec: null,
    bestRating: null,
    bestHits: null,
    clears: 0,
  }
}

export function loadRecords() {
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY)
    if (!raw) return emptyRecords()
    const parsed = JSON.parse(raw)
    return {
      bestElapsedSec: typeof parsed.bestElapsedSec === 'number' ? parsed.bestElapsedSec : null,
      bestRating: typeof parsed.bestRating === 'string' ? parsed.bestRating : null,
      bestHits: typeof parsed.bestHits === 'number' ? parsed.bestHits : null,
      clears: typeof parsed.clears === 'number' ? parsed.clears : 0,
    }
  } catch {
    return emptyRecords()
  }
}

export function saveRun({ elapsedSeconds, riffResult }) {
  const rec = loadRecords()
  const elapsed = Math.max(1, Math.round(elapsedSeconds))
  const rating = riffResult?.rating ?? 'ENCORE READY!'
  const hits = riffResult?.hits ?? 0

  const isNewBestTime = rec.bestElapsedSec === null || elapsed < rec.bestElapsedSec
  if (isNewBestTime) rec.bestElapsedSec = elapsed

  const prevRank = RATING_RANK[rec.bestRating] ?? 0
  const newRank = RATING_RANK[rating] ?? 0
  const isNewBestRating =
    rec.bestRating === null || newRank > prevRank || (newRank === prevRank && hits > (rec.bestHits ?? -1))
  if (isNewBestRating) {
    rec.bestRating = rating
    rec.bestHits = hits
  }

  rec.clears = (rec.clears ?? 0) + 1

  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(rec))
  } catch {
    // Ignore storage quota or private-mode restrictions
  }

  return {
    records: rec,
    isNewBestTime,
    isNewBestRating,
  }
}

export function buildShareText({ elapsedSeconds, remainingSeconds, riffResult, shuffled = false }) {
  const rating = riffResult?.rating ?? 'ENCORE READY!'
  const hits = riffResult?.hits ?? 0
  const total = riffResult?.total ?? 8
  const maxCombo = riffResult?.maxCombo ?? 0
  const tags = []
  if (riffResult?.difficulty === 'rockstar') tags.push('Rockstar')
  if (shuffled) tags.push('Shuffled')
  const modeSuffix = tags.length > 0 ? ` [${tags.join(' · ')}]` : ''
  return [
    `I cleared THE LOST RIFFS${modeSuffix} in ${formatTime(elapsedSeconds)}! (${formatTime(remainingSeconds)} left)`,
    `Final Riff: ${rating} · ${hits}/${total} notes · Max Combo ${maxCombo}`,
    `Play in your browser: https://riffayp.github.io/The-Lost-Riffs-v2/`,
  ].join('\n')
}
