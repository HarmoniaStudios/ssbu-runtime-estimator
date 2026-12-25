/**
 * Pure domain types for the bracket duration engine.
 * No Vue / DOM imports allowed anywhere in src/engine/.
 */

export const BO5_CUTOFFS = [
  'None',
  'GF',
  'Top 3',
  'Top 4',
  'Top 6',
  'Top 8',
  'Top 12',
  'Top 16',
  'All',
] as const

export type Bo5Cutoff = (typeof BO5_CUTOFFS)[number]

/** "HH:mm" 24h wall-clock string. */
export type ClockTime = string

export interface CalculatorInputs {
  players: number
  setups: number
  bo5Cutoff: Bo5Cutoff
  singleStreamTop8: boolean
  includeReset: boolean
  bo3Min: number
  bo5Min: number
  efficiencyBuffer: number
  preTop8BreakMin: number
  /** Optional wall-clock start ("HH:mm"); empty string / undefined = not set. */
  startTime?: ClockTime
  /** Optional venue curfew ("HH:mm"); empty string / undefined = not set. */
  venueHardOut?: ClockTime
}

export type EstimateMode = 'standard' | 'small-bracket' | 'single-setup'

export type Bottleneck = 'setup-bound' | 'depth-bound' | 'single-setup-serial'

export interface EstimateResult {
  /** Sanitized inputs actually used for the computation. */
  inputs: CalculatorInputs
  mode: EstimateMode
  /** Winners-bracket rounds, R = ceil(log2(N)). */
  rounds: number
  totalSets: number
  totalWaves: number
  bo3Sets: number
  bo5Sets: number
  /** Phase 1 throughput bound: work / setups * efficiency. */
  bulkSetupMin: number
  /** Phase 1 critical-path bound: sequential losers waves. */
  bulkDepthMin: number
  phase1Min: number
  /** Break actually applied (0 for small brackets). */
  breakMin: number
  phase2Min: number
  totalMin: number
  bottleneck: Bottleneck
  /** Setups past this count no longer shorten Phase 1. */
  sweetSpotSetups: number
  /** Best achievable total with unlimited setups (same stream mode). */
  criticalPathFloorMin: number
}

/**
 * Pluggable duration model. The v1 analytic model implements this; a v2
 * discrete-event simulator (waves, doubles overlap, stream locks) can be
 * dropped in behind the same contract without touching the UI.
 */
export interface DurationModel {
  readonly id: string
  estimate(inputs: Partial<CalculatorInputs>): EstimateResult
}

export type VenueStatus = 'ok' | 'tight' | 'over' | 'unknown'

export interface WallClockProjection {
  /** Projected end "HH:mm". */
  endTime: ClockTime
  /** Whole days past the start day (0 = same day). */
  dayOffset: number
  /** Display label, e.g. "01:15 (+1d)". */
  endLabel: string
  /** Minutes available between start and hard-out, if both set. */
  availableMin: number | null
  /** availableMin - totalMin (negative = overrun). */
  slackMin: number | null
  status: VenueStatus
}

export type Top8StreamMode = 'parallel' | 'single-stream'

export type SolverCellStatus = 'feasible' | 'impossible-depth' | 'exceeds-max-setups'

export interface SolverCell {
  bo5Cutoff: Bo5Cutoff
  streamMode: Top8StreamMode
  status: SolverCellStatus
  /** Minimum setups meeting the deadline (feasible cells only). */
  minSetups: number | null
  /** Total minutes at minSetups (feasible cells only). */
  totalMin: number | null
  /** Unlimited-setup floor for this configuration. */
  floorMin: number
  reason: string | null
}

export interface ReverseSolverInputs {
  players: number
  availableMin: number
  includeReset: boolean
  bo3Min: number
  bo5Min: number
  efficiencyBuffer: number
  preTop8BreakMin: number
  /** Upper bound on setups to search (defaults to the input max). */
  maxSetups?: number
}

export interface ReverseSolverResult {
  availableMin: number
  cells: SolverCell[]
  anyFeasible: boolean
  /** Human-readable guidance when nothing (or not everything) fits. */
  advice: string | null
}
