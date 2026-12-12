// storage.ts: localStorage that never throws while the page starts. When the browser blocks storage
// (some private modes), reading `localStorage` itself throws, so it is looked up inside try.
export type Store = Pick<Storage, 'getItem' | 'setItem'>

export function browserStorage(): Store | null {
  try {
    const s = globalThis.localStorage
    return s ?? null
  } catch {
    return null
  }
}

// Forgets everything when the page closes. Used when the browser gives no storage.
export function memoryStorage(): Store {
  const map = new Map<string, string>()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
}

export const storage: Store = browserStorage() ?? memoryStorage()
