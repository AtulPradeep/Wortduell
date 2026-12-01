import { create } from 'zustand'

export interface Toast {
  id: number
  title: string
  body?: string
  tone?: 'default' | 'success' | 'error' | 'xp'
}

interface UiState {
  theme: 'system' | 'light' | 'dark'
  toasts: Toast[]
  setTheme: (t: 'system' | 'light' | 'dark') => void
  toast: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: number) => void
}

function applyTheme(t: 'system' | 'light' | 'dark') {
  const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  try {
    localStorage.setItem('wd-theme', t)
  } catch {
    /* storage unavailable */
  }
}

function initialTheme(): 'system' | 'light' | 'dark' {
  try {
    const t = localStorage.getItem('wd-theme')
    if (t === 'light' || t === 'dark' || t === 'system') return t
  } catch {
    /* storage unavailable */
  }
  return 'system'
}

let nextId = 1

export const useUi = create<UiState>((set, get) => ({
  theme: initialTheme(),
  toasts: [],
  setTheme: (theme) => {
    applyTheme(theme)
    set({ theme })
  },
  toast: (t) => {
    const id = nextId++
    set({ toasts: [...get().toasts.slice(-2), { ...t, id }] })
    setTimeout(() => get().dismiss(id), t.tone === 'error' ? 5000 : 3200)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),
}))

if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useUi.getState().theme === 'system') applyTheme('system')
  })
}

export const toast = (t: Omit<Toast, 'id'>) => useUi.getState().toast(t)
