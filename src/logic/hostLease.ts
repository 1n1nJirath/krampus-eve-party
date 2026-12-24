import { Database, off, onDisconnect, onValue, ref, runTransaction, serverTimestamp } from 'firebase/database';

/** One live Host per room: the screen that holds this record is the only one that writes the game. */
export const HOST_LEASE_PATH = 'rooms/krampus_eve_room/hostLease';
export const HOST_LEASE_HEARTBEAT_MS = 20_000;
/** Browsers slow background tabs to about one timer a minute, so a live Host may go quiet that long. */
export const HOST_LEASE_STALE_MS = 90_000;

const HOST_ID_SESSION_KEY = 'krampus_host_id';

export interface HostLeaseRecord {
  hostId: string;
  ts: number;
}

/**
 * - `INACTIVE`: no cloud room, or the PIN has not been entered
 * - `CHECKING`: asking the room whether another Host is live
 * - `HELD`: this screen runs the game
 * - `BLOCKED`: another screen runs the game; this one must not write
 */
export type HostLeaseStatus = 'INACTIVE' | 'CHECKING' | 'HELD' | 'BLOCKED';

/** Survives a reload of the same tab, so refreshing /admin never locks the Host out. */
export function getHostInstanceId(): string {
  const fresh = `host-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    const stored = sessionStorage.getItem(HOST_ID_SESSION_KEY);
    if (stored) return stored;
    sessionStorage.setItem(HOST_ID_SESSION_KEY, fresh);
  } catch {
    // Storage blocked: a per-load id still works, only reloads need an explicit takeover
  }
  return fresh;
}

export function canClaimHostLease(
  current: Partial<HostLeaseRecord> | null | undefined,
  hostId: string,
  serverNow: number
): boolean {
  if (!current || typeof current.hostId !== 'string') return true;
  if (current.hostId === hostId) return true;
  return serverNow - Number(current.ts || 0) > HOST_LEASE_STALE_MS;
}

export interface HostLeaseController {
  /** Makes this screen the Host even though another one is live. */
  takeOver: () => void;
  dispose: () => void;
}

/**
 * Claims the room's Host lease and keeps it alive. If the database rules refuse the lease record,
 * the Host is let through as before, so an unexpected rule can never stop the show.
 */
export function createHostLease(
  db: Database,
  hostId: string,
  getServerNow: () => number,
  onStatus: (status: HostLeaseStatus) => void
): HostLeaseController {
  const leaseRef = ref(db, HOST_LEASE_PATH);
  const connectedRef = ref(db, '.info/connected');
  let disposed = false;
  let status: HostLeaseStatus = 'CHECKING';

  const setStatus = (next: HostLeaseStatus) => {
    if (disposed || next === status) return;
    status = next;
    onStatus(next);
  };

  const claim = (force: boolean) => {
    runTransaction(
      leaseRef,
      (current: HostLeaseRecord | null) =>
        force || canClaimHostLease(current, hostId, getServerNow())
          ? { hostId, ts: serverTimestamp() }
          : undefined,
      { applyLocally: false }
    )
      .then((res) => {
        if (disposed) return;
        if (!res.committed) {
          setStatus('BLOCKED');
          return;
        }
        onDisconnect(leaseRef).remove().catch(() => {});
        setStatus('HELD');
      })
      .catch(() => setStatus('HELD'));
  };

  // Runs on the first connection and after every reconnect. A blocked screen never claims by
  // itself: a Wi-Fi drop on the real Host must not hand the game to a stale copy.
  onValue(connectedRef, (snap) => {
    if (snap.val() === true && status !== 'BLOCKED') claim(false);
  });

  onValue(
    leaseRef,
    (snap) => {
      if (status !== 'HELD') return;
      const current = snap.val() as HostLeaseRecord | null;
      if (!current) {
        // Our own earlier connection timed out after a reload and removed the record
        claim(false);
      } else if (current.hostId !== hostId) {
        onDisconnect(leaseRef).cancel().catch(() => {});
        setStatus('BLOCKED');
      }
    },
    () => setStatus('HELD')
  );

  const heartbeat = setInterval(() => {
    if (status === 'HELD') claim(false);
  }, HOST_LEASE_HEARTBEAT_MS);

  return {
    takeOver: () => claim(true),
    dispose: () => {
      disposed = true;
      clearInterval(heartbeat);
      off(connectedRef);
      off(leaseRef);
    },
  };
}
