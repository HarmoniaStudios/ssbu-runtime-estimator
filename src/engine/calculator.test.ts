import { describe, expect, it } from 'vitest'
import {
  BO5_CUTOFFS,
  bracketRounds,
  compareReset,
  DEFAULT_INPUTS,
  estimateDuration,
  normalizeInputs,
  setupScalingCurve,
  type CalculatorInputs,
} from './index'

const base: CalculatorInputs = {
  players: 32,
  setups: 8,
  bo5Cutoff: 'Top 8',
  singleStreamTop8: false,
  includeReset: true,
  bo3Min: 16,
  bo5Min: 26,
  efficiencyBuffer: 1.15,
  preTop8BreakMin: 0,
}

describe('reference vectors', () => {
  it('1. standard 32-player local', () => {
    const r = estimateDuration(base)
    expect(r.mode).toBe('standard')
    expect(r.phase1Min).toBe(119.6)
    expect(r.phase2Min).toBe(156)
    expect(r.totalMin).toBe(275.6)
    expect(r.bottleneck).toBe('setup-bound')
    expect(r.sweetSpotSetups).toBe(12)
    expect(r.bo3Sets).toBe(52)
    expect(r.bo5Sets).toBe(11)
    expect(r.totalSets).toBe(63)
  })

  it('2. single-stream Top 8, no reset', () => {
    const r = estimateDuration({ ...base, singleStreamTop8: true, includeReset: false })
    expect(r.phase1Min).toBe(119.6)
    expect(r.phase2Min).toBe(260)
    expect(r.totalMin).toBe(379.6)
    expect(r.bo3Sets).toBe(52)
    expect(r.bo5Sets).toBe(10)
  })

  it('3. depth-bound 32-player local', () => {
    const r = estimateDuration({ ...base, setups: 16 })
    expect(r.bulkSetupMin).toBe(59.8)
    expect(r.bulkDepthMin).toBe(80)
    expect(r.phase1Min).toBe(80)
    expect(r.totalMin).toBe(236)
    expect(r.bottleneck).toBe('depth-bound')
  })

  it('4. single setup, N=8', () => {
    const r = estimateDuration({ ...base, players: 8, setups: 1 })
    expect(r.totalSets).toBe(15)
    expect(r.bo3Sets).toBe(4)
    expect(r.bo5Sets).toBe(11)
    expect(r.totalMin).toBe(402.5)
    expect(r.bottleneck).toBe('single-setup-serial')
    expect(r.mode).toBe('single-setup')
  })

  it('5. small bracket with cutoff >= N is all Bo5', () => {
    const r = estimateDuration({ ...base, players: 6, setups: 2 })
    expect(r.mode).toBe('small-bracket')
    expect(r.totalSets).toBe(11)
    expect(r.totalWaves).toBe(7)
    expect(r.bo3Sets).toBe(0)
    expect(r.bo5Sets).toBe(11)
    expect(r.bulkSetupMin).toBe(164.45)
    expect(r.bulkDepthMin).toBe(182)
    expect(r.totalMin).toBe(182)
    expect(r.bottleneck).toBe('depth-bound')
    expect(r.phase2Min).toBe(0)
  })

  it('6. Top 16 cutoff clamps kBulk to bSets for N=10', () => {
    const r = estimateDuration({ ...base, players: 10, setups: 4, bo5Cutoff: 'Top 16' })
    // bSets = 8, all Bo5 in bulk; Top 8 adds 11 Bo5
    expect(r.bo5Sets).toBe(8 + 11)
    expect(r.bo3Sets).toBe(0)
    // bulk: 8 Bo5 / 4 setups * 1.15 = 59.8 ; depth: dBulk = 3, d5Bulk = 2 -> 16 + 52 = 68
    expect(r.bulkSetupMin).toBe(59.8)
    expect(r.bulkDepthMin).toBe(68)
  })

  it("7. bo5='None' without reset subtracts bo3Min, never negative Bo5", () => {
    const r = estimateDuration({ ...base, players: 16, setups: 4, bo5Cutoff: 'None', includeReset: false })
    expect(r.bo5Sets).toBe(0)
    expect(r.totalSets).toBe(30)
    expect(r.bo3Sets).toBe(30)
    expect(r.phase1Min).toBe(92)
    expect(r.phase2Min).toBe(6 * 16 - 16)
    expect(r.totalMin).toBe(172)
  })
})

describe('corner cases', () => {
  it('single setup includes the break for N >= 8 and splits phases', () => {
    const r = estimateDuration({ ...base, players: 8, setups: 1, preTop8BreakMin: 30 })
    expect(r.totalMin).toBe(432.5)
    expect(r.phase1Min + r.breakMin + r.phase2Min).toBeCloseTo(r.totalMin, 9)
  })

  it('single setup serial for small brackets ignores the break', () => {
    const r = estimateDuration({ ...base, players: 4, setups: 1, preTop8BreakMin: 30 })
    expect(r.totalSets).toBe(7)
    expect(r.bo5Sets).toBe(7)
    expect(r.totalMin).toBe(209.3)
    expect(r.breakMin).toBe(0)
  })

  it('small brackets ignore preTop8BreakMin and have no phase 2', () => {
    const r = estimateDuration({ ...base, players: 5, setups: 2, preTop8BreakMin: 45 })
    expect(r.breakMin).toBe(0)
    expect(r.phase2Min).toBe(0)
    expect(r.totalMin).toBe(r.phase1Min)
  })

  it.each([2, 3, 4, 5, 6, 7])('small bracket N=%i uses 2N-1 sets / 2R+1 waves (and minus one without reset)', (n) => {
    const R = bracketRounds(n)
    const withReset = estimateDuration({ ...base, players: n, setups: 2 })
    const noReset = estimateDuration({ ...base, players: n, setups: 2, includeReset: false })
    expect(withReset.totalSets).toBe(2 * n - 1)
    expect(withReset.totalWaves).toBe(2 * R + 1)
    expect(noReset.totalSets).toBe(2 * n - 2)
    expect(noReset.totalWaves).toBe(2 * R)
  })

  it('small bracket below the cutoff threshold caps Bo5 at kTail/d5Tail', () => {
    // N=6, GF cutoff (threshold 2 < 6): 2 Bo5 sets, 2 Bo5 waves
    const r = estimateDuration({ ...base, players: 6, setups: 2, bo5Cutoff: 'GF' })
    expect(r.bo5Sets).toBe(2)
    expect(r.bulkDepthMin).toBe(5 * 16 + 2 * 26)
    // Without reset the GF reset Bo5 is removed
    const nr = estimateDuration({ ...base, players: 6, setups: 2, bo5Cutoff: 'GF', includeReset: false })
    expect(nr.bo5Sets).toBe(1)
    expect(nr.bulkDepthMin).toBe(5 * 16 + 1 * 26)
  })

  it("small bracket 'None' without reset never goes negative", () => {
    const r = estimateDuration({ ...base, players: 3, setups: 2, bo5Cutoff: 'None', includeReset: false })
    expect(r.bo5Sets).toBe(0)
    expect(r.bo3Sets).toBe(r.totalSets)
  })

  it('mid-sized brackets with deep cutoffs never produce negative Bo3 counts', () => {
    for (let n = 8; n <= 15; n++) {
      for (const bo5Cutoff of ['Top 12', 'Top 16', 'All'] as const) {
        for (const includeReset of [true, false]) {
          const r = estimateDuration({ ...base, players: n, setups: 4, bo5Cutoff, includeReset })
          expect(r.bo3Sets).toBeGreaterThanOrEqual(0)
          expect(r.bo5Sets).toBeLessThanOrEqual(r.totalSets)
          expect(r.bulkDepthMin).toBeGreaterThan(0)
          expect(Number.isFinite(r.totalMin)).toBe(true)
        }
      }
    }
  })

  it('handles IEEE-754 edge cases for log2', () => {
    expect(bracketRounds(2)).toBe(1)
    expect(bracketRounds(3)).toBe(2)
    expect(bracketRounds(8)).toBe(3)
    expect(bracketRounds(9)).toBe(4)
    expect(bracketRounds(64)).toBe(6)
    expect(bracketRounds(65)).toBe(7)
    expect(bracketRounds(128)).toBe(7)
    expect(bracketRounds(512)).toBe(9)
  })

  it('non-power-of-two entrants use ceil(log2 N)', () => {
    const r = estimateDuration({ ...base, players: 24, setups: 64 })
    expect(r.rounds).toBe(5)
    expect(r.bulkDepthMin).toBe(5 * 16)
  })

  it('sweet-spot setups make phase 1 depth-bound', () => {
    const r = estimateDuration(base)
    const atSweet = estimateDuration({ ...base, setups: r.sweetSpotSetups })
    const below = estimateDuration({ ...base, setups: r.sweetSpotSetups - 1 })
    expect(atSweet.bottleneck).toBe('depth-bound')
    expect(below.bottleneck).toBe('setup-bound')
  })

  it('critical-path floor equals depth + break + phase 2', () => {
    const r = estimateDuration({ ...base, preTop8BreakMin: 20 })
    expect(r.criticalPathFloorMin).toBe(80 + 20 + 156)
  })

  it('sanitizes corrupt inputs and never returns NaN / Infinity', () => {
    const r = estimateDuration({
      players: 'abc',
      setups: -5,
      bo5Cutoff: 'invalid',
      efficiencyBuffer: 99,
      bo3Min: NaN,
      bo5Min: Infinity,
      preTop8BreakMin: -10,
    } as unknown as Partial<CalculatorInputs>)
    expect(r.inputs.players).toBe(DEFAULT_INPUTS.players)
    expect(r.inputs.setups).toBe(1)
    expect(r.inputs.bo5Cutoff).toBe(DEFAULT_INPUTS.bo5Cutoff)
    expect(r.inputs.efficiencyBuffer).toBe(1.5)
    expect(r.inputs.bo3Min).toBe(DEFAULT_INPUTS.bo3Min)
    expect(r.inputs.bo5Min).toBe(DEFAULT_INPUTS.bo5Min)
    expect(r.inputs.preTop8BreakMin).toBe(0)
    for (const v of Object.values(r)) {
      if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true)
    }
  })

  it('every input combination at bounds yields finite, positive totals', () => {
    for (const players of [2, 7, 8, 9, 15, 16, 100, 512]) {
      for (const setups of [1, 2, 128]) {
        for (const bo5Cutoff of BO5_CUTOFFS) {
          for (const includeReset of [true, false]) {
            for (const singleStreamTop8 of [true, false]) {
              const r = estimateDuration({ ...base, players, setups, bo5Cutoff, includeReset, singleStreamTop8 })
              expect(Number.isFinite(r.totalMin)).toBe(true)
              expect(r.totalMin).toBeGreaterThan(0)
              expect(r.bo3Sets).toBeGreaterThanOrEqual(0)
              expect(r.bo5Sets).toBeGreaterThanOrEqual(0)
              expect(r.bo3Sets + r.bo5Sets).toBe(r.totalSets)
              expect(r.phase2Min).toBeGreaterThanOrEqual(0)
            }
          }
        }
      }
    }
  })
})

describe('helpers', () => {
  it('setup scaling curve is non-increasing', () => {
    for (const players of [6, 32, 128]) {
      const pts = setupScalingCurve({ ...base, players }, 64)
      expect(pts).toHaveLength(64)
      for (let i = 1; i < pts.length; i++) expect(pts[i]!.totalMin).toBeLessThanOrEqual(pts[i - 1]!.totalMin)
    }
  })

  it('compareReset reports the reset cost', () => {
    expect(compareReset(base)).toEqual({ withReset: 275.6, withoutReset: 249.6, deltaMin: 26 })
  })

  it('normalizeInputs parses string query values', () => {
    const n = normalizeInputs({ players: '64', setups: '12.6', includeReset: '0', singleStreamTop8: 'true', startTime: '9:05' })
    expect(n.players).toBe(64)
    expect(n.setups).toBe(13)
    expect(n.includeReset).toBe(false)
    expect(n.singleStreamTop8).toBe(true)
    expect(n.startTime).toBe('09:05')
  })

  it('normalizeInputs blanks invalid clock values', () => {
    expect(normalizeInputs({ startTime: '25:99', venueHardOut: 'soon' })).toMatchObject({ startTime: '', venueHardOut: '' })
  })
})
