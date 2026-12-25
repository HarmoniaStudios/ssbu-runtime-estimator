import { BOUNDS, DEFAULT_INPUTS, type NumericBounds } from './constants'
import { parseClock } from './timeUtils'
import { BO5_CUTOFFS, type Bo5Cutoff, type CalculatorInputs } from './types'

/**
 * Coerce an arbitrary value into a finite number within bounds.
 * Non-numeric / NaN / ±Infinity fall back to `fallback`.
 */
export function clampNumber(value: unknown, bounds: NumericBounds, fallback: number): number {
  let n: number
  if (typeof value === 'number') n = value
  else if (typeof value === 'string' && value.trim() !== '') n = Number(value.trim())
  else n = NaN
  if (!Number.isFinite(n)) n = fallback
  if (bounds.integer) n = Math.round(n)
  return Math.min(bounds.max, Math.max(bounds.min, n))
}

export function isBo5Cutoff(value: unknown): value is Bo5Cutoff {
  return typeof value === 'string' && (BO5_CUTOFFS as readonly string[]).includes(value)
}

export function sanitizeCutoff(value: unknown, fallback: Bo5Cutoff = DEFAULT_INPUTS.bo5Cutoff): Bo5Cutoff {
  return isBo5Cutoff(value) ? value : fallback
}

export function sanitizeBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    if (['1', 'true', 'yes', 'on'].includes(v)) return true
    if (['0', 'false', 'no', 'off'].includes(v)) return false
  }
  return fallback
}

/** Returns a normalized "HH:mm" string, or '' if invalid / empty. */
export function sanitizeClock(value: unknown): string {
  if (typeof value !== 'string') return ''
  const minutes = parseClock(value)
  if (minutes === null) return ''
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * Normalize partial/untrusted inputs into a complete, in-bounds input set.
 * Guarantees no NaN/Infinity reaches the calculator or the UI.
 */
export function normalizeInputs(raw: Partial<Record<keyof CalculatorInputs, unknown>> = {}): CalculatorInputs {
  const d = DEFAULT_INPUTS
  return {
    players: clampNumber(raw.players, BOUNDS.players, d.players),
    setups: clampNumber(raw.setups, BOUNDS.setups, d.setups),
    bo5Cutoff: sanitizeCutoff(raw.bo5Cutoff),
    singleStreamTop8: sanitizeBoolean(raw.singleStreamTop8, d.singleStreamTop8),
    includeReset: sanitizeBoolean(raw.includeReset, d.includeReset),
    bo3Min: clampNumber(raw.bo3Min, BOUNDS.bo3Min, d.bo3Min),
    bo5Min: clampNumber(raw.bo5Min, BOUNDS.bo5Min, d.bo5Min),
    efficiencyBuffer: clampNumber(raw.efficiencyBuffer, BOUNDS.efficiencyBuffer, d.efficiencyBuffer),
    preTop8BreakMin: clampNumber(raw.preTop8BreakMin, BOUNDS.preTop8BreakMin, d.preTop8BreakMin),
    startTime: raw.startTime === undefined ? d.startTime : sanitizeClock(raw.startTime),
    venueHardOut: raw.venueHardOut === undefined ? d.venueHardOut : sanitizeClock(raw.venueHardOut),
  }
}
