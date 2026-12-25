import { describe, expect, it } from 'vitest'
import {
  addDuration,
  formatClock,
  formatDuration,
  minutesUntilHardOut,
  parseClock,
  projectWallClock,
  venueStatus,
} from './timeUtils'

describe('timeUtils', () => {
  it('parses and rejects clock strings', () => {
    expect(parseClock('00:00')).toBe(0)
    expect(parseClock('9:30')).toBe(570)
    expect(parseClock('23:59')).toBe(1439)
    expect(parseClock('24:00')).toBeNull()
    expect(parseClock('12:60')).toBeNull()
    expect(parseClock('abc')).toBeNull()
    expect(parseClock('')).toBeNull()
    expect(parseClock(undefined)).toBeNull()
  })

  it('formats clocks and durations', () => {
    expect(formatClock(1515)).toBe('01:15')
    expect(formatClock(-60)).toBe('23:00')
    expect(formatDuration(275.6)).toBe('4h 36m')
    expect(formatDuration(59.6)).toBe('1h 0m')
    expect(formatDuration(NaN)).toBe('0h 0m')
  })

  it('rolls over midnight: 19:00 + 6h15m = 01:15 (+1d)', () => {
    expect(addDuration('19:00', 375)).toEqual({ endTime: '01:15', dayOffset: 1 })
    expect(projectWallClock(375, '19:00', undefined)?.endLabel).toBe('01:15 (+1d)')
    expect(projectWallClock(120, '13:00', undefined)?.endLabel).toBe('15:00')
  })

  it('treats a hard-out at/before start as the next day', () => {
    expect(minutesUntilHardOut('19:00', '01:00')).toBe(360)
    expect(minutesUntilHardOut('13:00', '20:00')).toBe(420)
    expect(minutesUntilHardOut('13:00', '13:00')).toBe(1440)
    expect(minutesUntilHardOut('bad', '20:00')).toBeNull()
  })

  it('classifies venue status', () => {
    expect(venueStatus(300, null)).toBe('unknown')
    expect(venueStatus(300, 420)).toBe('ok')
    expect(venueStatus(400, 420)).toBe('tight')
    expect(venueStatus(421, 420)).toBe('over')
  })

  it('projects end time vs. next-day hard-out', () => {
    const p = projectWallClock(375, '19:00', '01:00')
    expect(p).toMatchObject({ endTime: '01:15', dayOffset: 1, availableMin: 360, slackMin: -15, status: 'over' })
    expect(projectWallClock(100, '', '20:00')).toBeNull()
  })
})
