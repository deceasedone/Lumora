"use client"

// Which account the browser's local data (IndexedDB) belongs to: a user id,
// "guest" for someone who hasn't signed up yet, or nothing at all.
const OWNER_KEY = "lumora.localOwner"

export function getLocalOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY)
  } catch {
    return null
  }
}

export function setLocalOwner(owner: string) {
  try {
    localStorage.setItem(OWNER_KEY, owner)
  } catch {
    // Private mode: ownership just isn't remembered across reloads.
  }
}

export function clearLocalOwner() {
  try {
    localStorage.removeItem(OWNER_KEY)
  } catch {
    // Nothing to remove.
  }
}

export function markGuestOwner() {
  if (!getLocalOwner()) setLocalOwner("guest")
}
