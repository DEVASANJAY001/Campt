import { describe, expect, it } from 'vitest';
import {
  addLinkedClientId,
  canModifyAdminAccount,
  findAllClientsWithMappedEmail,
  findClientWithMappedEmail,
  findExistingUserByEmail,
  getHomeRouteForRole,
  getLinkedClientIds,
  isInvitationExpired,
  isValidEmail,
  normalizeEmail,
  removeLinkedClientId,
} from './authRules';
import type { Client, UserAccount } from '../types/domain';

describe('authRules (role routing, email mapping uniqueness & admin protection)', () => {
  it('routes every role to its exact destination path', () => {
    expect(getHomeRouteForRole('admin')).toBe('/admin/dashboard');
    expect(getHomeRouteForRole('demo_admin')).toBe('/admin/dashboard');
    expect(getHomeRouteForRole('client')).toBe('/client/dashboard');
    expect(getHomeRouteForRole('pending')).toBe('/account-pending');
    expect(getHomeRouteForRole('deactivated')).toBe('/access-denied');
    expect(getHomeRouteForRole('unauthenticated')).toBe('/login');
  });

  it('normalizes and validates email addresses', () => {
    expect(normalizeEmail('  Creator@YouTube.IN ')).toBe('creator@youtube.in');
    expect(isValidEmail('creator@youtube.in')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
  });

  it('prevents one email from being mapped to multiple clients', () => {
    const clients = [
      { id: 'c1', mappedEmail: 'alpha@channel.in' },
      { id: 'c2', mappedEmail: '' },
    ] as Client[];
    expect(findClientWithMappedEmail(clients, 'ALPHA@channel.in', 'c2')?.id).toBe('c1');
    expect(findClientWithMappedEmail(clients, 'alpha@channel.in', 'c1')).toBeUndefined();
    expect(findClientWithMappedEmail(clients, 'beta@channel.in', 'c2')).toBeUndefined();
  });

  it('detects existing registered users for Scenario B auto-linking', () => {
    const users = [
      { uid: 'u0', role: 'admin', displayName: 'Manual Admin', createdAt: '', updatedAt: '' } as unknown as UserAccount,
      { uid: 'u1', email: 'Pending.Client@gmail.com', role: 'pending', displayName: 'Test', createdAt: '', updatedAt: '' },
    ] as UserAccount[];
    expect(findExistingUserByEmail(users, 'pending.client@gmail.com')?.uid).toBe('u1');
    expect(findExistingUserByEmail(users, 'missing@gmail.com')).toBeUndefined();
    expect(normalizeEmail(undefined)).toBe('');
  });

  it('protects primary admin and blocks self-revocation', () => {
    const primary: UserAccount = { uid: 'adm-1', email: 'owner@studio.in', displayName: 'Owner', role: 'admin', isPrimaryAdmin: true, createdAt: '', updatedAt: '' };
    const second: UserAccount = { uid: 'adm-2', email: 'ops@studio.in', displayName: 'Ops', role: 'admin', isPrimaryAdmin: false, createdAt: '', updatedAt: '' };

    expect(canModifyAdminAccount(primary, 'adm-2').allowed).toBe(false);
    expect(canModifyAdminAccount(second, 'adm-2').allowed).toBe(false);
    expect(canModifyAdminAccount(second, 'adm-1').allowed).toBe(true);
  });

  it('identifies expired admin invitations accurately', () => {
    const past = { id: 'i1', name: 'A', email: 'a@b.com', status: 'invited' as const, invitedByUid: 'u', invitedByEmail: 'x@y.com', createdAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-08T00:00:00Z' };
    const future = { ...past, expiresAt: '2099-01-08T00:00:00Z' };
    expect(isInvitationExpired(past, new Date('2026-02-01T00:00:00Z').getTime())).toBe(true);
    expect(isInvitationExpired(future, new Date('2026-02-01T00:00:00Z').getTime())).toBe(false);
  });

  it('supports multi-channel clientIds add/remove without losing other channels', () => {
    const single = { clientId: 'cli-1' };
    expect(getLinkedClientIds(single)).toEqual(['cli-1']);

    const added = addLinkedClientId(single, 'cli-2');
    expect(added.clientId).toBe('cli-1');
    expect(added.clientIds).toEqual(['cli-1', 'cli-2']);

    // Adding duplicate stays idempotent
    expect(addLinkedClientId(added, 'cli-2').clientIds).toEqual(['cli-1', 'cli-2']);

    // Unlinking primary promotes secondary cleanly
    const removed = removeLinkedClientId(added, 'cli-1');
    expect(removed.clientId).toBe('cli-2');
    expect(removed.clientIds).toEqual(['cli-2']);

    // Unlinking last channel clears both
    expect(removeLinkedClientId(removed, 'cli-2')).toEqual({ clientId: '', clientIds: [] });

    // Multi-channel lookup finds all sibling channels
    const clients = [
      { id: 'c1', mappedEmail: 'creator@yt.in' },
      { id: 'c2', mappedEmail: 'creator@yt.in' },
      { id: 'c3', mappedEmail: 'other@yt.in' },
    ] as Client[];
    expect(findAllClientsWithMappedEmail(clients, 'CREATOR@yt.in', 'c2').map((c) => c.id)).toEqual(['c1']);
  });
});
