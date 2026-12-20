import type { AdminInvitation, Client, UserAccount } from '../types/domain';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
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
 * Ensures one email address can NEVER be mapped to multiple client profiles.
 */
export function findClientWithMappedEmail(
  clients: Client[],
  email: string,
  excludeClientId?: string,
): Client | undefined {
  const target = normalizeEmail(email);
  if (!target) return undefined;
  return clients.find(
    (c) =>
      c.id !== excludeClientId &&
      c.mappedEmail &&
      normalizeEmail(c.mappedEmail) === target,
  );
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
  return users.find((u) => normalizeEmail(u.email) === target);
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
