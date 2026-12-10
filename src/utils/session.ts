"use client"

// The access token lives in memory only. A page reload has no token until the
// httpOnly refresh cookie is exchanged, so callers must wait for `status`.
export type AuthStatus = "loading" | "authed" | "anon"

// Non-sensitive hint so guards can render the right thing before refresh
// resolves, instead of flashing a spinner at every returning visitor.
const HINT_KEY = "lumora.hasSession"
export const USER_DATA_KEY = "userData"

export type SessionUser = { id: string; name: string; email: string }

let accessToken: string | null = null
let status: AuthStatus = "loading"
let currentUser: SessionUser | null = null

const listeners = new Set<(s: AuthStatus) => void>()

// Resolves once the boot refresh has settled either way, so data hooks can
// wait instead of firing requests that are guaranteed to 401.
let resolveReady: () => void = () => {}
const readyPromise = new Promise<void>((resolve) => {
  resolveReady = resolve
})

export function whenAuthResolved(): Promise<void> {
  return readyPromise
}

function emit() {
  if (status !== "loading") resolveReady()
  listeners.forEach((fn) => fn(status))
}

export function subscribeToAuth(fn: (s: AuthStatus) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getAccessToken(): string | null {
  return accessToken
}

export function getAuthStatus(): AuthStatus {
  return status
}

export function getCurrentUser(): SessionUser | null {
  return currentUser
}

export function hadSessionBefore(): boolean {
  if (typeof window === "undefined") return false
  try {
    return localStorage.getItem(HINT_KEY) === "1"
  } catch {
    return false
  }
}

export function setSession(token: string, user?: { id: string | number; name: string; email: string }) {
  accessToken = token
  status = "authed"
  if (user) currentUser = { id: String(user.id), name: user.name, email: user.email }
  try {
    localStorage.setItem(HINT_KEY, "1")
    if (user) localStorage.setItem(USER_DATA_KEY, JSON.stringify(user))
  } catch {
    // Private mode: the session still works, we just lose the boot hint.
  }
  emit()
}

export function updateCurrentUser(patch: Partial<Omit<SessionUser, "id">>) {
  if (!currentUser) return
  currentUser = { ...currentUser, ...patch }
  try {
    localStorage.setItem(USER_DATA_KEY, JSON.stringify(currentUser))
  } catch {
    // Cache only; the server copy is authoritative.
  }
}

export function clearSession() {
  accessToken = null
  status = "anon"
  currentUser = null
  try {
    localStorage.removeItem(HINT_KEY)
    localStorage.removeItem(USER_DATA_KEY)
    // Legacy key from the localStorage-token era.
    localStorage.removeItem("authToken")
  } catch {
    // Nothing to clean up.
  }
  emit()
}

export function markAnonymous() {
  if (status === "authed") return
  status = "anon"
  emit()
}
