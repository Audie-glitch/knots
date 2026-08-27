import type { PersistPayload } from './types'

const STORAGE_KEY = 'knots-v1'

export function loadSource(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistPayload
    if (typeof parsed.source === 'string') return parsed.source
    return null
  } catch {
    return null
  }
}

export function saveSource(source: string): void {
  const payload: PersistPayload = { source }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
}
