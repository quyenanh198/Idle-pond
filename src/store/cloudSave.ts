import { create } from 'zustand';

/**
 * Where the pond is kept. Opened from Chat (chat.lazybutts.com/pond/) by someone signed in, it follows their Chat
 * account, with a copy in this browser for when the network is down. Otherwise it stays in this browser only.
 */
const GUEST_KEY = 'idle-pond-save-v1';
const LAST_USER_KEY = 'idle-pond-user';
const SEND_DELAY_MS = 15_000;
const OPEN_TIMEOUT_MS = 5_000;

const session = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
const accountKey = (userId: string) => `${GUEST_KEY}:${userId}`;
const apiUrl = (name: string) => `${import.meta.env.BASE_URL}api/${name}`;

interface AccountCopy {
  session: string;
  /** The server's revision this copy grew from. */
  rev: number;
  /** Holds changes the server has not confirmed. */
  dirty: boolean;
  state: unknown;
}

interface CloudStatus {
  /** guest: this browser only. account: saved to Chat's account. offline: an account's pond, server unreachable. */
  mode: 'guest' | 'account' | 'offline';
  name: string;
  /** Set once this page must stop saving. */
  stopped: 'opened_elsewhere' | 'account_changed' | null;
}

export const useCloudStatus = create<CloudStatus>(() => ({ mode: 'guest', name: '', stopped: null }));

let userId: string | null = null;
let copy: AccountCopy | null = null;
let timer: number | undefined;
let sending = false;
let adoptedGuest = false;

function read(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the pond still runs.
  }
}

function writeCopy(): void {
  if (userId && copy) write(accountKey(userId), copy);
}

function stop(reason: NonNullable<CloudStatus['stopped']>): void {
  window.clearTimeout(timer);
  timer = undefined;
  useCloudStatus.setState({ stopped: reason });
}

/** Finds out who is playing and which pond is theirs. Call once, before the pond store is created. */
export async function openSave(): Promise<void> {
  let answer: { user: { id: string; name: string } | null; rev: number; state: unknown } | null = null;
  try {
    const response = await fetch(apiUrl('open'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session }),
      signal: AbortSignal.timeout(OPEN_TIMEOUT_MS),
    });
    if (response.ok) answer = await response.json();
  } catch {
    // Unreachable, or served somewhere without an API.
  }

  if (answer && !answer.user) return;
  if (!answer) {
    const last = read(LAST_USER_KEY) as { id: string; name: string } | null;
    const saved = last && (read(accountKey(last.id)) as AccountCopy | null);
    if (!last || !saved) return;
    userId = last.id;
    copy = { ...saved, session };
    useCloudStatus.setState({ mode: 'offline', name: last.name });
  } else {
    const { user, rev, state } = answer;
    userId = user!.id;
    const saved = read(accountKey(userId)) as AccountCopy | null;
    const guest = state || saved ? null : read(GUEST_KEY);
    adoptedGuest = Boolean(guest);
    if (saved?.dirty && saved.rev === rev) copy = { ...saved, session };
    else copy = { session, rev, dirty: adoptedGuest, state: state ?? guest };
    write(LAST_USER_KEY, user);
    useCloudStatus.setState({ mode: 'account', name: user!.name });
    if (copy.dirty) schedule(0);
  }
  writeCopy();
  window.addEventListener('storage', (event) => {
    // Another tab of this browser opened the same pond.
    if (userId && event.key === accountKey(userId) && event.newValue && JSON.parse(event.newValue).session !== session) stop('opened_elsewhere');
  });
  window.addEventListener('pagehide', () => void send(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void send(true);
  });
}

export function loadSave(): unknown {
  return copy ? copy.state : read(GUEST_KEY);
}

export function storeSave(state: unknown): void {
  if (useCloudStatus.getState().stopped) return;
  if (!copy) {
    write(GUEST_KEY, state);
    return;
  }
  copy = { ...copy, dirty: true, state };
  writeCopy();
  schedule(SEND_DELAY_MS);
}

function schedule(delay: number): void {
  if (timer === undefined && useCloudStatus.getState().mode === 'account') timer = window.setTimeout(() => void send(), delay);
}

async function send(leaving = false): Promise<void> {
  const { mode, stopped } = useCloudStatus.getState();
  if (!copy?.dirty || mode !== 'account' || stopped || (sending && !leaving)) return;
  window.clearTimeout(timer);
  timer = undefined;
  sending = true;
  const { state } = copy;
  try {
    const response = await fetch(apiUrl('save'), {
      method: 'PUT',
      keepalive: leaving,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session, user: userId, state }),
    });
    const body = await response.json();
    if (response.status === 409) stop(body.error === 'account_changed' ? 'account_changed' : 'opened_elsewhere');
    else if (response.status === 401) stop('account_changed');
    else if (response.ok) {
      copy = { ...copy, rev: Math.max(copy.rev, body.rev), dirty: copy.state !== state };
      writeCopy();
      if (adoptedGuest) {
        // It belongs to this account now, so the next one to sign in here does not get a copy.
        window.localStorage.removeItem(GUEST_KEY);
        adoptedGuest = false;
      }
    }
  } catch {
    // Kept as dirty; sent again below.
  } finally {
    sending = false;
    if (copy.dirty && !useCloudStatus.getState().stopped) schedule(SEND_DELAY_MS);
  }
}
