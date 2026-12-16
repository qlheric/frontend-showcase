import { describe, expect, it } from 'vitest';
import {
  isPermission,
  isRole,
  missingPermissions,
  PERMISSIONS,
  permissionsFor,
  ROLE_PERMISSIONS,
  ROLE_USERS,
  roleHasAll,
  roleHasPermission,
  ROLES,
} from './index';

describe('permission matrix', () => {
  it('lists roles and permissions exhaustively', () => {
    expect(ROLES).toEqual(['admin', 'operator', 'auditor']);
    expect(PERMISSIONS).toHaveLength(9);
  });

  it('grants admin every permission', () => {
    expect(ROLE_PERMISSIONS.admin).toEqual(PERMISSIONS);
    for (const permission of PERMISSIONS) {
      expect(roleHasPermission('admin', permission)).toBe(true);
    }
  });

  it('limits operator to orders and approving, without reject/override/settings', () => {
    const granted = permissionsFor('operator');
    expect(granted).toEqual([
      'dashboard.view',
      'orders.view',
      'orders.export',
      'orders.refund',
      'approvals.view',
      'approvals.approve',
    ]);
    expect(roleHasPermission('operator', 'approvals.approve')).toBe(true);
    expect(roleHasPermission('operator', 'approvals.reject')).toBe(false);
    expect(roleHasPermission('operator', 'approvals.override')).toBe(false);
    expect(roleHasPermission('operator', 'settings.manage')).toBe(false);
  });

  it('keeps auditor read-only', () => {
    expect(permissionsFor('auditor')).toEqual(['dashboard.view', 'orders.view', 'approvals.view']);
    for (const permission of [
      'orders.export',
      'orders.refund',
      'approvals.approve',
      'approvals.reject',
      'approvals.override',
      'settings.manage',
    ] as const) {
      expect(roleHasPermission('auditor', permission)).toBe(false);
    }
  });

  it('answers roleHasAll and missingPermissions from the same matrix', () => {
    expect(roleHasAll('admin', ['orders.export', 'approvals.override'])).toBe(true);
    expect(roleHasAll('operator', ['approvals.approve', 'approvals.reject'])).toBe(false);
    expect(missingPermissions('operator', ['approvals.approve', 'approvals.reject', 'settings.manage'])).toEqual([
      'approvals.reject',
      'settings.manage',
    ]);
    expect(missingPermissions('auditor', ['orders.view'])).toEqual([]);
  });

  it('narrows unknown roles and permissions', () => {
    expect(isRole('admin')).toBe(true);
    expect(isRole('operator')).toBe(true);
    expect(isRole('auditor')).toBe(true);
    expect(isRole('guest')).toBe(false);
    expect(isRole(null)).toBe(false);
    expect(isPermission('orders.export')).toBe(true);
    expect(isPermission('orders.delete')).toBe(false);
    expect(isPermission(42)).toBe(false);
  });

  it('maps every role to a user identity', () => {
    for (const role of ROLES) {
      const user = ROLE_USERS[role];
      expect(user.role).toBe(role);
      expect(user.name.length).toBeGreaterThan(0);
      expect(user.initials.length).toBeGreaterThan(0);
    }
  });
});
