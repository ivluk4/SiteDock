import { describe, expect, test } from 'bun:test'
import { ACCENT_RAMPS, DEFAULT_ACCENT, STRUCTURAL } from '@/lib/design-tokens'
import { accentRamp, accentVariables, normalizeAccent, structuralChannels } from '@/lib/accent'

describe('accent helpers', () => {
  test('falls back to the default accent for unknown values', () => {
    expect(normalizeAccent('system')).toBe(DEFAULT_ACCENT)
    expect(accentRamp('teal')).toEqual(ACCENT_RAMPS.teal)
  })

  test('resolves structural tokens from the stone palette', () => {
    expect(structuralChannels('canvas', 'light', 'teal')).toBe(STRUCTURAL.canvas[0])
    expect(structuralChannels('canvas', 'dark', 'teal')).toBe(STRUCTURAL.canvas[1])
    expect(accentVariables('teal', 'light')['--nori-canvas']).toBe(STRUCTURAL.canvas[0])
  })
})
