import type { VenueStatus, WallClockProjection } from './types'

export const MINUTES_PER_DAY = 1440

/** Slack (minutes) below which a finish is flagged "tight" instead of "ok". */
export const DEFAULT_TIGHT_THRESHOLD_MIN = 30

/** Parse "H:mm" / "HH:mm" (00:00–23:59) into minutes after midnight, else null. */
export function parseClock(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h > 23 || m > 59) return null
  return h * 60 + m
}

/** Format minutes after midnight (any integer, wraps) as "HH:mm". */
export function formatClock(minutesAfterMidnight: number): string {
  const wrapped = ((Math.round(minutesAfterMidnight) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const h = Math.floor(wrapped / 60)
  const m = wrapped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Format a duration as "Xh Ym" (rounded to the nearest minute). */
export function formatDuration(totalMin: number): string {
  if (!Number.isFinite(totalMin) || totalMin <= 0) return '0h 0m'
  const rounded = Math.round(totalMin)
  return `${Math.floor(rounded / 60)}h ${rounded % 60}m`
}

/** Add a duration to a start clock; returns end clock + day rollover. */
export function addDuration(startTime: string, durationMin: number): { endTime: string; dayOffset: number } | null {
  const start = parseClock(startTime)
  if (start === null || !Number.isFinite(durationMin)) return null
  const end = start + Math.round(durationMin)
  return { endTime: formatClock(end), dayOffset: Math.floor(end / MINUTES_PER_DAY) }
}

/**
 * Minutes from start until hard-out. A hard-out at or before the start
 * clock is interpreted as the following day (e.g. 19:00 -> 01:00 = 360).
 */
export function minutesUntilHardOut(startTime: string, venueHardOut: string): number | null {
  const start = parseClock(startTime)
  const end = parseClock(venueHardOut)
  if (start === null || end === null) return null
  const diff = end - start
  return diff > 0 ? diff : diff + MINUTES_PER_DAY
}

export function venueStatus(
  totalMin: number,
  availableMin: number | null,
  tightThresholdMin = DEFAULT_TIGHT_THRESHOLD_MIN,
): VenueStatus {
  if (availableMin === null || !Number.isFinite(totalMin)) return 'unknown'
  const slack = availableMin - totalMin
  if (slack < 0) return 'over'
  if (slack < tightThresholdMin) return 'tight'
  return 'ok'
}

export function projectWallClock(
  totalMin: number,
  startTime: string | undefined,
  venueHardOut: string | undefined,
  tightThresholdMin = DEFAULT_TIGHT_THRESHOLD_MIN,
): WallClockProjection | null {
  if (!startTime) return null
  const end = addDuration(startTime, totalMin)
  if (!end) return null
  const availableMin = venueHardOut ? minutesUntilHardOut(startTime, venueHardOut) : null
  return {
    endTime: end.endTime,
    dayOffset: end.dayOffset,
    endLabel: end.dayOffset > 0 ? `${end.endTime} (+${end.dayOffset}d)` : end.endTime,
    availableMin,
    slackMin: availableMin === null ? null : Math.round(availableMin - totalMin),
    status: venueStatus(totalMin, availableMin, tightThresholdMin),
  }
}
