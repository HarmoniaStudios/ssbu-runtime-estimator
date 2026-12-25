import type { Bo5Cutoff, CalculatorInputs } from './types'

export const DEFAULT_INPUTS: Readonly<Required<CalculatorInputs>> = Object.freeze({
  players: 32,
  setups: 8,
  bo5Cutoff: 'Top 8',
  singleStreamTop8: false,
  includeReset: true,
  bo3Min: 16,
  bo5Min: 26,
  efficiencyBuffer: 1.15,
  preTop8BreakMin: 0,
  startTime: '13:00',
  venueHardOut: '20:00',
})

export interface NumericBounds {
  min: number
  max: number
  integer: boolean
}

export const BOUNDS = {
  players: { min: 2, max: 512, integer: true },
  setups: { min: 1, max: 128, integer: true },
  bo3Min: { min: 5, max: 35, integer: false },
  bo5Min: { min: 10, max: 50, integer: false },
  efficiencyBuffer: { min: 1, max: 1.5, integer: false },
  preTop8BreakMin: { min: 0, max: 60, integer: false },
} as const satisfies Record<string, NumericBounds>

export const PLAYER_PRESETS = [16, 32, 64, 128] as const

/** Top 8 is always 11 sets across 6 dependent waves. */
export const TOP8_SETS = 11
export const TOP8_WAVES = 6

export interface CutoffRow {
  /** Raw bulk Bo5 sets before clamping; Infinity = all bulk sets. */
  rawKBulk: number
  /** Raw bulk Bo5 waves before clamping; Infinity = all bulk waves. */
  rawD5Bulk: number
  kTail: number
  d5Tail: number
  /** Entrant threshold for small-bracket "cutoff >= N" detection. */
  threshold: number
}

export const CUTOFF_TABLE: Readonly<Record<Bo5Cutoff, CutoffRow>> = Object.freeze({
  None: { rawKBulk: 0, rawD5Bulk: 0, kTail: 0, d5Tail: 0, threshold: 0 },
  GF: { rawKBulk: 0, rawD5Bulk: 0, kTail: 2, d5Tail: 2, threshold: 2 },
  'Top 3': { rawKBulk: 0, rawD5Bulk: 0, kTail: 4, d5Tail: 4, threshold: 3 },
  'Top 4': { rawKBulk: 0, rawD5Bulk: 0, kTail: 5, d5Tail: 4, threshold: 4 },
  'Top 6': { rawKBulk: 0, rawD5Bulk: 0, kTail: 7, d5Tail: 5, threshold: 6 },
  'Top 8': { rawKBulk: 0, rawD5Bulk: 0, kTail: 11, d5Tail: 6, threshold: 8 },
  'Top 12': { rawKBulk: 4, rawD5Bulk: 1, kTail: 11, d5Tail: 6, threshold: 12 },
  'Top 16': { rawKBulk: 12, rawD5Bulk: 2, kTail: 11, d5Tail: 6, threshold: 16 },
  All: { rawKBulk: Infinity, rawD5Bulk: Infinity, kTail: 11, d5Tail: 6, threshold: Infinity },
})
