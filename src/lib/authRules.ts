import type { AdminInvitation, Client, UserAccount } from '../types/domain';

export function normalizeEmail(email?: string | null): string {
  return String(email ?? '').trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export type AppResolvedRole =
  | 'demo_admin'
  | 'admin'
  | 'client'
  | 'pending'
  | 'deactivated'
  | 'unauthenticated';

export function getHomeRouteForRole(role: AppResolvedRole): string {
  if (role === 'admin' || role === 'demo_admin') return '/admin/dashboard';
  if (role === 'client') return '/client/dashboard';
  if (role === 'pending') return '/account-pending';
  if (role === 'deactivated') return '/access-denied';
  return '/login';
}

/**
 * Returns all unique client/channel IDs linked to a user account, keeping
 * single-channel `clientId` backwards-compatible with multi-channel `clientIds`.
 */
export function getLinkedClientIds(account?: Pick<UserAccount, 'clientId' | 'clientIds'> | null): string[] {
  if (!account) return [];
  const ids: string[] = [];
  if (Array.isArray(account.clientIds)) {
    for (const id of account.clientIds) {
      if (id && !ids.includes(id)) ids.push(id);
    }
  }
  if (account.clientId && !ids.includes(account.clientId)) {
    ids.unshift(account.clientId);
  }
  return ids;
}

/**
 * Adds a channel ID to a user's linked channels without duplicates.
 */
export function addLinkedClientId(
  account: Pick<UserAccount, 'clientId' | 'clientIds'> | null | undefined,
  newClientId: string,
): { clientId: string; clientIds: string[] } {
  const existing = getLinkedClientIds(account);
  const clientIds = existing.includes(newClientId) ? existing : [...existing, newClientId];
  return {
    clientId: clientIds[0] ?? newClientId,
    clientIds,
  };
}

/**
 * Removes one channel ID from a user's linked channels while keeping
 * any other channels active.
 */
export function removeLinkedClientId(
  account: Pick<UserAccount, 'clientId' | 'clientIds'> | null | undefined,
  targetClientId: string,
): { clientId: string; clientIds: string[] } {
  const remaining = getLinkedClientIds(account).filter((id) => id !== targetClientId);
  return {
    clientId: remaining[0] ?? '',
    clientIds: remaining,
  };
}

/**
 * Finds other client/channel records that share the same mapped email
 * (used to notify admins when linking a second channel to the same creator).
 */
export function findAllClientsWithMappedEmail(
  clients: Client[],
  email: string,
  excludeClientId?: string,
): Client[] {
  const target = normalizeEmail(email);
  if (!target) return [];
  return clients.filter(
    (c) =>
      c.id !== excludeClientId &&
      c.mappedEmail &&
      normalizeEmail(c.mappedEmail) === target,
  );
}

/**
 * Ensures one email address helper (returns first matching other client).
 */
export function findClientWithMappedEmail(
  clients: Client[],
  email: string,
  excludeClientId?: string,
): Client | undefined {
  return findAllClientsWithMappedEmail(clients, email, excludeClientId)[0];
}

/**
 * Scenario B helper: finds an existing registered user account with the
 * matching email so an admin mapping can link it immediately without
 * creating a duplicate client profile.
 */
export function findExistingUserByEmail(
  users: UserAccount[],
  email: string,
): UserAccount | undefined {
  const target = normalizeEmail(email);
  if (!target) return undefined;
  return users.find((u) => Boolean(u.email) && normalizeEmail(u.email) === target);
}

/**
 * Protects the primary admin account and prevents accidental self-lockout.
 */
export function canModifyAdminAccount(
  target: UserAccount,
  actorUid: string,
): { allowed: true } | { allowed: false; reason: string } {
  if (target.isPrimaryAdmin) {
    return {
      allowed: false,
      reason: 'The primary admin account is protected and cannot be deactivated or removed.',
    };
  }
  if (target.uid === actorUid) {
    return {
      allowed: false,
      reason: 'You cannot deactivate or remove your own admin access.',
    };
  }
  return { allowed: true };
}

export function isInvitationExpired(inv: AdminInvitation, nowMs: number = Date.now()): boolean {
  if (inv.status !== 'invited') return false;
  const exp = new Date(inv.expiresAt).getTime();
  return Number.isFinite(exp) && exp < nowMs;
}
