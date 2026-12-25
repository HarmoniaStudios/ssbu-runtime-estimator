import { BOUNDS, CUTOFF_TABLE, TOP8_SETS, TOP8_WAVES } from './constants'
import type { CalculatorInputs, DurationModel, EstimateResult } from './types'
import { normalizeInputs } from './validation'

/** Strip IEEE-754 noise (e.g. 119.59999999999999 -> 119.6). */
export function snap(x: number): number {
  return Math.round(x * 1e9) / 1e9
}

/** R = ceil(log2(N)), safe against float noise for exact powers of two. */
export function bracketRounds(players: number): number {
  if (players <= 1) return 0
  return Math.ceil(Math.round(Math.log2(players) * 1e10) / 1e10)
}

function sweetSpot(workMin: number, efficiency: number, depthMin: number): number {
  if (depthMin <= 0) return 1
  return Math.max(1, Math.ceil(snap((workMin * efficiency) / depthMin)))
}

/**
 * v1 analytic two-phase double-elimination estimate.
 * Accepts untrusted/partial inputs; always returns finite numbers.
 */
export function estimateDuration(rawInputs: Partial<CalculatorInputs> = {}): EstimateResult {
  const inputs = normalizeInputs(rawInputs)
  const { players: N, setups: S, bo5Cutoff, singleStreamTop8, includeReset, bo3Min, bo5Min } = inputs
  const e = inputs.efficiencyBuffer
  const row = CUTOFF_TABLE[bo5Cutoff]

  const R = bracketRounds(N)
  const rstSet = includeReset ? 0 : 1
  const rstBo5 = includeReset || bo5Cutoff === 'None' ? 0 : 1
  const rstMin = includeReset ? 0 : bo5Cutoff === 'None' ? bo3Min : bo5Min
  const totalSets = 2 * N - 1 - rstSet
  const totalWaves = 2 * R + 1 - rstSet

  if (N < 8) {
    // Small bracket: no Top 8 split, no break.
    const allBo5 = row.threshold >= N
    const bo5Sets = allBo5 ? totalSets : Math.max(0, Math.min(totalSets, row.kTail - rstBo5))
    const d5All = allBo5 ? totalWaves : Math.max(0, Math.min(totalWaves, row.d5Tail - rstBo5))
    const bo3Sets = totalSets - bo5Sets
    const workMin = bo3Sets * bo3Min + bo5Sets * bo5Min
    const bulkSetupMin = (workMin / S) * e
    const bulkDepthMin = (totalWaves - d5All) * bo3Min + d5All * bo5Min
    const serial = S === 1
    const totalMin = serial ? workMin * e : Math.max(bulkSetupMin, bulkDepthMin)

    return {
      inputs,
      mode: serial ? 'single-setup' : 'small-bracket',
      rounds: R,
      totalSets,
      totalWaves,
      bo3Sets,
      bo5Sets,
      bulkSetupMin: snap(bulkSetupMin),
      bulkDepthMin: snap(bulkDepthMin),
      phase1Min: snap(totalMin),
      breakMin: 0,
      phase2Min: 0,
      totalMin: snap(totalMin),
      bottleneck: serial ? 'single-setup-serial' : bulkSetupMin > bulkDepthMin ? 'setup-bound' : 'depth-bound',
      sweetSpotSetups: sweetSpot(workMin, e, bulkDepthMin),
      criticalPathFloorMin: snap(bulkDepthMin),
    }
  }

  const bSets = Math.max(0, 2 * N - 12)
  const dBulk = Math.max(0, 2 * R - 5)
  const kBulk = Math.min(bSets, row.rawKBulk)
  const d5Bulk = Math.min(dBulk, row.rawD5Bulk)
  const tailBo5 = row.kTail - rstBo5
  const tailSets = TOP8_SETS - rstSet
  const bo5Sets = kBulk + tailBo5
  const bo3Sets = totalSets - bo5Sets

  const bulkWorkMin = (bSets - kBulk) * bo3Min + kBulk * bo5Min
  const bulkSetupMin = (bulkWorkMin / S) * e
  const bulkDepthMin = (dBulk - d5Bulk) * bo3Min + d5Bulk * bo5Min
  const breakMin = inputs.preTop8BreakMin

  const rawTailMin = singleStreamTop8
    ? (TOP8_SETS - row.kTail) * bo3Min + row.kTail * bo5Min
    : (TOP8_WAVES - row.d5Tail) * bo3Min + row.d5Tail * bo5Min
  const parallelPhase2Min = rawTailMin - rstMin

  let phase1Min: number
  let phase2Min: number
  if (S === 1) {
    // Everything runs serially on one console, buffer applies to every set.
    phase1Min = bulkWorkMin * e
    phase2Min = ((tailSets - tailBo5) * bo3Min + tailBo5 * bo5Min) * e
  } else {
    phase1Min = Math.max(bulkSetupMin, bulkDepthMin)
    phase2Min = parallelPhase2Min
  }
  const totalMin = phase1Min + breakMin + phase2Min

  return {
    inputs,
    mode: S === 1 ? 'single-setup' : 'standard',
    rounds: R,
    totalSets,
    totalWaves,
    bo3Sets,
    bo5Sets,
    bulkSetupMin: snap(bulkSetupMin),
    bulkDepthMin: snap(bulkDepthMin),
    phase1Min: snap(phase1Min),
    breakMin,
    phase2Min: snap(phase2Min),
    totalMin: snap(totalMin),
    bottleneck: S === 1 ? 'single-setup-serial' : bulkSetupMin > bulkDepthMin ? 'setup-bound' : 'depth-bound',
    sweetSpotSetups: sweetSpot(bulkWorkMin, e, bulkDepthMin),
    criticalPathFloorMin: snap(bulkDepthMin + breakMin + parallelPhase2Min),
  }
}

export interface ScalingPoint {
  setups: number
  totalMin: number
}

/** Total duration for setups = 1..maxSetups (for the scaling curve chart). */
export function setupScalingCurve(
  inputs: Partial<CalculatorInputs>,
  maxSetups: number = BOUNDS.setups.max,
): ScalingPoint[] {
  const upper = Math.max(1, Math.min(BOUNDS.setups.max, Math.floor(Number.isFinite(maxSetups) ? maxSetups : 1)))
  const points: ScalingPoint[] = []
  for (let s = 1; s <= upper; s++) {
    points.push({ setups: s, totalMin: estimateDuration({ ...inputs, setups: s }).totalMin })
  }
  return points
}

/** Totals with and without a Grand Finals reset, for the comparison subtitle. */
export function compareReset(inputs: Partial<CalculatorInputs>): { withReset: number; withoutReset: number; deltaMin: number } {
  const withReset = estimateDuration({ ...inputs, includeReset: true }).totalMin
  const withoutReset = estimateDuration({ ...inputs, includeReset: false }).totalMin
  return { withReset, withoutReset, deltaMin: snap(withReset - withoutReset) }
}

export const analyticModel: DurationModel = {
  id: 'analytic-v1',
  estimate: estimateDuration,
}
