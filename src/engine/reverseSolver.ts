import { estimateDuration } from './calculator'
import { BOUNDS } from './constants'
import { formatDuration, minutesUntilHardOut } from './timeUtils'
import {
  BO5_CUTOFFS,
  type Bo5Cutoff,
  type CalculatorInputs,
  type ReverseSolverInputs,
  type ReverseSolverResult,
  type SolverCell,
  type Top8StreamMode,
} from './types'

export const STREAM_MODES: readonly Top8StreamMode[] = ['parallel', 'single-stream']

function toCalcInputs(inputs: ReverseSolverInputs, cutoff: Bo5Cutoff, mode: Top8StreamMode, setups: number): Partial<CalculatorInputs> {
  return {
    players: inputs.players,
    setups,
    bo5Cutoff: cutoff,
    singleStreamTop8: mode === 'single-stream',
    includeReset: inputs.includeReset,
    bo3Min: inputs.bo3Min,
    bo5Min: inputs.bo5Min,
    efficiencyBuffer: inputs.efficiencyBuffer,
    preTop8BreakMin: inputs.preTop8BreakMin,
  }
}

function solveCell(inputs: ReverseSolverInputs, availableMin: number, maxSetups: number, cutoff: Bo5Cutoff, mode: Top8StreamMode): SolverCell {
  const floorMin = estimateDuration(toCalcInputs(inputs, cutoff, mode, maxSetups)).criticalPathFloorMin
  const base = { bo5Cutoff: cutoff, streamMode: mode, floorMin }

  if (floorMin > availableMin) {
    return { ...base, status: 'impossible-depth', minSetups: null, totalMin: null, reason: null }
  }
  // Total duration is non-increasing in setups, so the first hit is the minimum.
  for (let s = 1; s <= maxSetups; s++) {
    const { totalMin } = estimateDuration(toCalcInputs(inputs, cutoff, mode, s))
    if (totalMin <= availableMin) {
      return { ...base, status: 'feasible', minSetups: s, totalMin, reason: null }
    }
  }
  return {
    ...base,
    status: 'exceeds-max-setups',
    minSetups: null,
    totalMin: null,
    reason: `Fits in theory, but needs more than ${maxSetups} setups.`,
  }
}

function explainImpossible(cell: SolverCell, cells: SolverCell[], availableMin: number): string {
  const fixes: string[] = []
  const find = (c: Bo5Cutoff, m: Top8StreamMode) => cells.find((x) => x.bo5Cutoff === c && x.streamMode === m)

  if (cell.streamMode === 'single-stream' && find(cell.bo5Cutoff, 'parallel')?.status === 'feasible') {
    fixes.push('switch Top 8 to parallel')
  }
  const idx = BO5_CUTOFFS.indexOf(cell.bo5Cutoff)
  const lower = BO5_CUTOFFS.slice(0, idx)
    .filter((c) => find(c, cell.streamMode)?.status === 'feasible')
    .reverse()
    .slice(0, 2)
  if (lower.length > 0) fixes.push(`lower Bo5 cutoff to ${lower.join('/')}`)

  const head =
    `Adding more Switches won't help — the critical path alone takes ${formatDuration(cell.floorMin)}, ` +
    `but only ${formatDuration(availableMin)} is available.`
  return fixes.length > 0 ? `${head} Try: ${fixes.join(' or ')}.` : head
}

/**
 * Venue-first mode: for every (Bo5 cutoff × Top 8 stream mode) find the
 * minimum setups that finish within `availableMin`, or explain why not.
 */
export function solveVenueFirst(inputs: ReverseSolverInputs): ReverseSolverResult {
  const availableMin = Number.isFinite(inputs.availableMin) ? Math.max(0, inputs.availableMin) : 0
  const maxSetups = Math.max(
    1,
    Math.min(BOUNDS.setups.max, Math.floor(Number.isFinite(inputs.maxSetups) ? (inputs.maxSetups as number) : BOUNDS.setups.max)),
  )

  const cells: SolverCell[] = []
  for (const cutoff of BO5_CUTOFFS) {
    for (const mode of STREAM_MODES) cells.push(solveCell(inputs, availableMin, maxSetups, cutoff, mode))
  }
  for (const cell of cells) {
    if (cell.status === 'impossible-depth') cell.reason = explainImpossible(cell, cells, availableMin)
  }

  const anyFeasible = cells.some((c) => c.status === 'feasible')
  let advice: string | null = null
  if (!anyFeasible) {
    const best = Math.min(...cells.map((c) => c.floorMin))
    advice =
      `No configuration fits: even all-Bo3 with unlimited setups needs ${formatDuration(best)} ` +
      `(${formatDuration(availableMin)} available). Cap entrants, shorten set-time estimates, add a second day, or extend venue hours.`
  }
  return { availableMin, cells, anyFeasible, advice }
}

/** Convenience wrapper: derive available minutes from start + hard-out clocks. */
export function solveVenueFirstFromClock(
  inputs: Omit<ReverseSolverInputs, 'availableMin'> & { startTime: string; venueHardOut: string },
): ReverseSolverResult | null {
  const availableMin = minutesUntilHardOut(inputs.startTime, inputs.venueHardOut)
  if (availableMin === null) return null
  return solveVenueFirst({ ...inputs, availableMin })
}
