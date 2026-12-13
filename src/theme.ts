import { storage } from './storage.ts'
// theme.ts: light or dark theme. Starts from the device setting, and the
// student's own choice (saved in localStorage) wins after that.
// The top half is pure logic, tested in tests/theme.test.ts.

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'shape-shifter-theme'
type Store = Pick<Storage, 'getItem' | 'setItem'>

// The saved choice, or null if there is none (or it is broken, or storage is blocked).
export function savedTheme(store: Store): Theme | null {
  try {
    const value = store.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

// A saved choice wins. Without one, follow the device.
export function initialTheme(store: Store, deviceIsDark: boolean): Theme {
  return savedTheme(store) ?? (deviceIsDark ? 'dark' : 'light')
}

export function saveTheme(store: Store, theme: Theme): void {
  try {
    store.setItem(STORAGE_KEY, theme)
  } catch {
    // storage blocked (private mode): the toggle still works, it just is not remembered
  }
}

// ---------------------------------------------------------------------------
// The toggle button in the header.

// Simple line icons. aria-hidden, because the button's label says what it does.
const MOON = `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>`
const SUN = `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`

// Sets the theme on <html data-theme="..."> and wires up the button.
// `onChange` runs after every change, so main.ts can redraw the canvas.
export function setupThemeToggle(button: HTMLButtonElement, onChange: (theme: Theme) => void): void {
  const device = window.matchMedia('(prefers-color-scheme: dark)')
  let theme = initialTheme(storage, device.matches)

  function apply(): void {
    document.documentElement.dataset.theme = theme
    // aria-pressed="true" means dark mode is on. The label stays "Dark mode".
    button.setAttribute('aria-pressed', String(theme === 'dark'))
    button.innerHTML = theme === 'dark' ? SUN : MOON
    onChange(theme)
  }

  button.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark'
    saveTheme(storage, theme)
    apply()
  })

  // If the student never chose, follow the device when it switches (e.g. at sunset).
  device.addEventListener('change', (event) => {
    if (savedTheme(storage) !== null) return
    theme = event.matches ? 'dark' : 'light'
    apply()
  })

  apply()
}
