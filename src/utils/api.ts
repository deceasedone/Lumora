// utils/api.ts

// ==================================
// TYPE DEFINITIONS
// ==================================
// These types should match the data structures your backend sends.

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export type Priority = 0 | 1 | 2 | 3;

export const PRIORITY_LABELS: Record<Priority, string> = {
  0: 'None',
  1: 'Low',
  2: 'Medium',
  3: 'High',
};

export interface Todo {
  id: string;
  task: string;
  completed: boolean;
  date: string;
  priority: Priority;
  tags: string[];
  position: number;
  notes: string | null;
  due_time: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
}

export interface TodoDraft {
  task: string;
  date: string;
  priority?: Priority;
  tags?: string[];
  notes?: string | null;
  dueTime?: string | null;
}

export type TodoPatch = Partial<{
  task: string;
  completed: boolean;
  date: string;
  priority: Priority;
  tags: string[];
  notes: string | null;
  dueTime: string | null;
  position: number;
}>;

export interface JournalEntry {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  userId: string;
}

// ==================================
// API HELPER
// ==================================
// A helper function to streamline fetch requests.

import {
  clearSession,
  getAccessToken,
  getAuthStatus,
  hadSessionBefore,
  markAnonymous,
  setSession,
  USER_DATA_KEY,
} from '@/utils/session';

export { USER_DATA_KEY };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const baseUrl = () => process.env.NEXT_PUBLIC_API_URL ?? '';

// A sleeping free-tier host can take most of a minute to answer its first
// request, so the calls a user waits on during sign-in get a long fuse.
const AUTH_TIMEOUT_MS = 60000;
const DEFAULT_TIMEOUT_MS = 20000;

let warmedUp = false;

// Fire-and-forget wake-up for the API host and database. Called when someone
// lands on a page that leads to sign-in, so they're awake by the time it's submitted.
export function warmUpApi() {
  if (warmedUp || typeof window === 'undefined') return;
  warmedUp = true;
  fetch(baseUrl() + '/health', { cache: 'no-store', keepalive: true }).catch(() => {
    warmedUp = false;
  });
}

let redirectingToAuth = false;

function handleSessionExpired() {
  if (typeof window === 'undefined' || redirectingToAuth) return;
  redirectingToAuth = true;
  clearSession();
  const next = window.location.pathname + window.location.search;
  const onAuthPage = window.location.pathname.startsWith('/auth');
  window.location.href = onAuthPage ? '/auth' : '/auth?expired=1&next=' + encodeURIComponent(next);
}

// One in-flight refresh at a time; a burst of 401s must not fire a burst of
// rotations, which would invalidate each other.
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);
      const response = await fetch(baseUrl() + '/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!response.ok) {
        markAnonymous();
        return null;
      }
      const data = await response.json();
      setSession(data.token, data.user);
      return data.token as string;
    } catch {
      markAnonymous();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

// Called once on app boot to turn the refresh cookie back into a live session.
export async function restoreSession(): Promise<boolean> {
  // Nobody has signed in on this browser, so this is a guest. Asking the
  // server would only cost a round trip (or a cold-start wait) to learn that.
  if (!hadSessionBefore()) {
    markAnonymous();
    return false;
  }
  return (await refreshAccessToken()) !== null;
}

async function rawFetch(endpoint: string, options: RequestInit, token: string | null, timeoutMs: number) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = 'Bearer ' + token;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(baseUrl() + endpoint, {
      ...options,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function apiFetch<T = void>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const isAuthEntry =
    endpoint.startsWith('/auth/login') ||
    endpoint.startsWith('/auth/register') ||
    endpoint.startsWith('/auth/refresh');

  const timeoutMs = isAuthEntry ? AUTH_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;

  // Guests use browser storage; a stray account call must not bounce them to sign-in.
  if (!isAuthEntry && !getAccessToken() && getAuthStatus() === 'anon') {
    throw new ApiError('Sign in to use this.', 401);
  }

  let response: Response;
  try {
    response = await rawFetch(endpoint, options, getAccessToken(), timeoutMs);
  } catch (networkError) {
    if ((networkError as Error).name === 'AbortError') {
      throw new ApiError('The server took too long to respond. Please try again in a moment.', 0);
    }
    console.error('Network error:', networkError);
    throw new ApiError('Network error: Could not reach the server.', 0);
  }

  // An expired access token is normal; rotate once and replay the request.
  if (response.status === 401 && !isAuthEntry) {
    const fresh = await refreshAccessToken();
    if (fresh) {
      try {
        response = await rawFetch(endpoint, options, fresh, timeoutMs);
      } catch {
        throw new ApiError('Network error: Could not reach the server.', 0);
      }
    }
  }

  if (!response.ok) {
    let errorData;
    try {
      errorData = await response.json();
    } catch {
      errorData = { message: response.statusText || 'An unknown error occurred' };
    }

    // Only a 401 that survived the refresh above means the session is gone.
    // 403 is "not allowed", which must surface as an error, not a sign-out.
    if (response.status === 401 && !isAuthEntry) {
      handleSessionExpired();
      throw new ApiError('Your session expired. Please sign in again.', response.status);
    }

    // 4xx are expected user-facing outcomes (bad input, wrong password); only 5xx is a real fault.
    (response.status >= 500 ? console.error : console.warn)('API Error:', {
      endpoint,
      status: response.status,
      statusText: response.statusText,
      errorData,
    });
    throw new ApiError(
      errorData.message || 'API request failed: ' + response.status + ' ' + response.statusText,
      response.status
    );
  }

  if (response.status === 204) {
    return undefined as unknown as T;
  }

  return response.json();
}


// ==================================
// AUTH API
// ==================================
// Backend should return: { user: User, token: string }
export const login = async (email: string, password: string): Promise<{ user: User; token: string }> => {
  const result = await apiFetch<{ user: User; token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setSession(result.token, result.user);
  return result;
};

// Backend should return: { user: User, token: string }
export const register = async (name: string, email: string, password: string): Promise<{ user: User; token: string }> => {
  const result = await apiFetch<{ user: User; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  setSession(result.token, result.user);
  return result;
};

// Backend should return: User
export const getMe = (): Promise<User> => apiFetch('/auth/me');

export const logout = async (): Promise<void> => {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } catch {
    // The cookie may already be gone; clearing locally is what matters.
  }
  clearSession();
};

export const logoutEverywhere = async (): Promise<void> => {
  try {
    await apiFetch('/auth/logout-all', { method: 'POST' });
  } catch {
    // Best effort.
  }
  clearSession();
};

export const updateProfile = (name: string): Promise<User> =>
  apiFetch('/auth/me', { method: 'PUT', body: JSON.stringify({ name }) });

export const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
  const result = await apiFetch<{ token: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  setSession(result.token);
};


// ==================================
// TODOS API
// ==================================
// Backend should return: Todo[]
export const getTodos = (): Promise<Todo[]> => apiFetch('/todos');

export const createTodo = (draft: TodoDraft): Promise<Todo> => apiFetch('/todos', {
  method: 'POST',
  body: JSON.stringify(draft),
});

export const updateTodo = (id: string, updates: TodoPatch): Promise<Todo> => apiFetch('/todos/' + id, {
  method: 'PUT',
  body: JSON.stringify(updates),
});

export const reorderTodos = (order: { id: number; position: number }[]): Promise<{ updated: number }> =>
  apiFetch('/todos/reorder', { method: 'PUT', body: JSON.stringify({ order }) });

export const getRolloverCount = (before: string): Promise<{ count: number }> =>
  apiFetch('/todos/rollover?before=' + before);

export const rolloverTodos = (to: string): Promise<Todo[]> =>
  apiFetch('/todos/rollover', { method: 'POST', body: JSON.stringify({ to }) });

// Backend should return: 204 No Content
export const deleteTodo = (id: string): Promise<null> => apiFetch('/todos/' + id, {
  method: 'DELETE',
});


// ==================================
// JOURNAL API
// ==================================
// Backend should return: Omit<JournalEntry, 'content'>[] (a list without the full content)
export const getJournalEntries = (): Promise<Omit<JournalEntry, 'content'>[]> => apiFetch('/journal');

// Backend should return: JournalEntry (with full content)
export const getJournalEntry = (id: string): Promise<JournalEntry> => apiFetch(`/journal/${id}`);

// Backend should return: JournalEntry (the newly created one)
export const createJournalEntry = (title: string, content: string): Promise<JournalEntry> => apiFetch('/journal', {
  method: 'POST',
  body: JSON.stringify({ title, content }),
});

// Backend should return: JournalEntry (the updated one)
export const updateJournalEntry = (id: string, updates: Partial<Pick<JournalEntry, 'title' | 'content'>>): Promise<JournalEntry> => apiFetch(`/journal/${id}`, {
  method: 'PUT',
  body: JSON.stringify(updates),
});

// Backend should return: 204 No Content
export const deleteJournalEntry = (id: string): Promise<null> => apiFetch(`/journal/${id}`, {
  method: 'DELETE',
});

// ==================================
// SPECIAL DOWNLOAD API
// ==================================
// These are special and don't use apiFetch because they don't return JSON.

// Backend should return a file stream with 'Content-Disposition' header
export const downloadJournalEntryAsFile = async (id: string) => {
  const response = await fetch(baseUrl() + '/journal/download/' + id, {
    credentials: 'include',
    headers: { 'Authorization': 'Bearer ' + (getAccessToken() ?? '') }
  });

  if (!response.ok) throw new Error('Failed to download file.');

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  // The backend should ideally set the filename in the Content-Disposition header
  a.download = response.headers.get('x-filename') || 'entry.md';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

// Backend should return a file stream with 'Content-Disposition' header
export const downloadJournalAsBookFile = async () => {
  const response = await fetch(baseUrl() + '/journal/download/book', {
    credentials: 'include',
    headers: { 'Authorization': 'Bearer ' + (getAccessToken() ?? '') }
  });

  if (!response.ok) throw new Error('Failed to download file.');

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = response.headers.get('x-filename') || 'journal_book.md';
  document.body.appendChild(a);
a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};
// ==================================
// FOCUS SESSIONS API
// ==================================
export interface FocusSessionPayload {
  id: string;
  mode: 'stopwatch' | 'pomodoro' | 'countdown';
  date: string;
  startTime: number;
  endTime: number;
  actualFocusTime: number;
  totalPauseTime?: number;
  wasCompleted?: boolean;
  completedFocusSession?: number;
  completedBreaks?: number;
  label?: string | null;
}

export interface FocusSessionRow {
  id: string;
  mode: 'stopwatch' | 'pomodoro' | 'countdown';
  date: string;
  started_at: string;
  ended_at: string;
  actual_focus_ms: string | number;
  total_pause_ms: string | number;
  was_completed: boolean;
  completed_focus_sessions: number | null;
  completed_breaks: number | null;
  label: string | null;
}

export interface DailySummaryRow {
  date: string;
  focus_ms: string | number;
  sessions: number;
  pomodoros: number;
}

export const getSessions = (since?: string): Promise<FocusSessionRow[]> =>
  apiFetch(`/sessions${since ? `?since=${since}` : ''}`);

export const createSession = (session: FocusSessionPayload): Promise<FocusSessionRow> =>
  apiFetch('/sessions', { method: 'POST', body: JSON.stringify(session) });

export const getSessionSummary = (days = 30): Promise<DailySummaryRow[]> =>
  apiFetch(`/sessions/summary?days=${days}`);

// ==================================
// GUEST IMPORT API
// ==================================
export interface ImportPayload {
  todos: {
    task: string;
    date: string | null;
    completed: boolean;
    priority: Priority;
    tags: string[];
    notes: string | null;
    dueTime: string | null;
    position: number;
    completedAt: string | null;
    createdAt: string;
  }[];
  journal: { title: string; content: string; createdAt: string; updatedAt: string }[];
}

export const importGuestData = (payload: ImportPayload): Promise<{ todos: number; journal: number }> =>
  apiFetch('/import', { method: 'POST', body: JSON.stringify(payload) });

// ==================================
// SETTINGS API
// ==================================
export interface SyncedSettings {
  theme?: string;
  dailyGoalMs?: number;
  pomodoro?: { focus?: number; break?: number; longBreak?: number; cyclesUntilLongBreak?: number };
  notifications?: { sound?: boolean; desktop?: boolean };
  ambientMix?: { active?: string[]; volumes?: Record<string, number> };
  lastChannel?: string;
  playerVolume?: number;
  lastWallpaperId?: string;
  worldClockLocations?: { city: string; timezone: string; country: string; flag: string }[];
  playlist?: { id?: string; title: string; url: string; author?: string }[];
  stickyNotes?: StickyNoteData[];
}

export type NoteColor = 'yellow' | 'pink' | 'green' | 'blue' | 'lavender';

// Position is a fraction of the screen, so a note keeps its place on any monitor.
export interface StickyNoteData {
  id: string;
  text: string;
  x: number;
  y: number;
  color: NoteColor;
}

export const getSettings = (): Promise<{ data: SyncedSettings; updated_at: string | null }> =>
  apiFetch('/settings');

export const putSettings = (patch: SyncedSettings): Promise<{ data: SyncedSettings }> =>
  apiFetch('/settings', { method: 'PUT', body: JSON.stringify(patch) });
