// Tests for the saved light/dark preference in src/theme.ts.
import { describe, it, expect } from 'vitest'
import { initialTheme, saveTheme, savedTheme } from '../src/theme.ts'

// A tiny stand-in for localStorage.
function fakeStore() {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

describe('theme preference', () => {
  it('follows the device when nothing is saved', () => {
    expect(initialTheme(fakeStore(), true)).toBe('dark')
    expect(initialTheme(fakeStore(), false)).toBe('light')
  })

  it('uses the saved choice over the device setting', () => {
    const store = fakeStore()
    saveTheme(store, 'light')
    expect(initialTheme(store, true)).toBe('light')
    saveTheme(store, 'dark')
    expect(initialTheme(store, false)).toBe('dark')
  })

  it('ignores a broken saved value', () => {
    const store = fakeStore()
    store.setItem('shape-shifter-theme', 'purple')
    expect(savedTheme(store)).toBeNull()
    expect(initialTheme(store, true)).toBe('dark')
  })

  it('keeps working when storage is blocked', () => {
    const blocked = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    }
    expect(() => saveTheme(blocked, 'dark')).not.toThrow()
    expect(initialTheme(blocked, false)).toBe('light')
  })
})
