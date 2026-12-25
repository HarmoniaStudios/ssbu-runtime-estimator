import { describe, expect, it } from 'vitest'
import { solveVenueFirst, solveVenueFirstFromClock, type ReverseSolverInputs } from './index'

const base: ReverseSolverInputs = {
  players: 32,
  availableMin: 240,
  includeReset: true,
  bo3Min: 16,
  bo5Min: 26,
  efficiencyBuffer: 1.15,
  preTop8BreakMin: 0,
}

const cell = (r: ReturnType<typeof solveVenueFirst>, cutoff: string, mode: string) =>
  r.cells.find((c) => c.bo5Cutoff === cutoff && c.streamMode === mode)!

describe('reverse solver', () => {
  it('finds the minimum setups for a feasible configuration', () => {
    const r = solveVenueFirst(base)
    const top8 = cell(r, 'Top 8', 'parallel')
    expect(top8.status).toBe('feasible')
    expect(top8.minSetups).toBe(12)
    expect(top8.totalMin).toBeLessThanOrEqual(240)
    expect(r.anyFeasible).toBe(true)
    expect(r.cells).toHaveLength(18)
  })

  it('flags depth-limited configs and suggests parallel Top 8', () => {
    const r = solveVenueFirst(base)
    const single = cell(r, 'Top 8', 'single-stream')
    expect(single.status).toBe('impossible-depth')
    expect(single.floorMin).toBe(80 + 286)
    expect(single.reason).toMatch(/Adding more Switches won't help/)
    expect(single.reason).toMatch(/switch Top 8 to parallel/)
  })

  it('suggests a lower Bo5 cutoff when the deeper one is impossible', () => {
    const r = solveVenueFirst(base)
    const top12 = cell(r, 'Top 12', 'parallel')
    expect(top12.status).toBe('impossible-depth')
    expect(top12.reason).toMatch(/lower Bo5 cutoff to Top 8\/Top 6/)
  })

  it('reports when needed setups exceed the search cap', () => {
    const r = solveVenueFirst({ ...base, maxSetups: 4 })
    expect(cell(r, 'None', 'parallel').status).toBe('exceeds-max-setups')
  })

  it('gives overall advice when nothing fits', () => {
    const r = solveVenueFirst({ ...base, players: 512, availableMin: 60 })
    expect(r.anyFeasible).toBe(false)
    expect(r.advice).toMatch(/No configuration fits/)
    expect(r.cells.every((c) => c.status === 'impossible-depth')).toBe(true)
  })

  it('sanitizes a non-finite available window', () => {
    const r = solveVenueFirst({ ...base, availableMin: NaN })
    expect(r.availableMin).toBe(0)
    expect(r.anyFeasible).toBe(false)
  })

  it('derives the window from clocks across midnight', () => {
    const r = solveVenueFirstFromClock({ ...base, startTime: '20:00', venueHardOut: '00:00' })
    expect(r?.availableMin).toBe(240)
    expect(solveVenueFirstFromClock({ ...base, startTime: 'x', venueHardOut: '00:00' })).toBeNull()
  })
})
