import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_PERMISSIONS_CONFIG,
  applyMemberPermissionToggle,
  applyRolePermissionToggle,
  clearMemberOverrides,
  clearRoleOverrides,
  getDefaultRolePermission,
  resolveEffectivePermission,
  resolvePermissionDetail,
  sanitizeCustomPermissionsMap,
  sanitizeDynamicPermissionsConfig,
  summarizeOverrides,
} from './permissions.ts';

test('getDefaultRolePermission reflects built-in role defaults accurately', () => {
  assert.equal(getDefaultRolePermission('Admin', 'funds'), true);
  assert.equal(getDefaultRolePermission('Cashier', 'funds'), true);
  assert.equal(getDefaultRolePermission('Assistant Cashier', 'funds'), true);
  assert.equal(getDefaultRolePermission('Data Collector', 'funds'), false);
  assert.equal(getDefaultRolePermission('Data Collector', 'residents'), true);
  assert.equal(getDefaultRolePermission('Member', 'funds'), false);
  assert.equal(getDefaultRolePermission('Member', 'notices'), false);
  assert.equal(getDefaultRolePermission('President', 'funds'), false);
});

test('role override grants Data Collector funds permission and removes cleanly when toggled off', () => {
  const granted = applyRolePermissionToggle(EMPTY_PERMISSIONS_CONFIG, 'Data Collector', 'funds', true);
  assert.equal(
    resolveEffectivePermission({
      role: 'Data Collector',
      config: granted,
      permission: 'funds',
    }),
    true
  );
  assert.equal(
    resolvePermissionDetail({
      role: 'Data Collector',
      config: granted,
      permission: 'funds',
    }).source,
    'role_override'
  );

  // Turning back off returns to default and cleans up the override map
  const reverted = applyRolePermissionToggle(granted, 'Data Collector', 'funds', false);
  assert.equal(
    resolveEffectivePermission({
      role: 'Data Collector',
      config: reverted,
      permission: 'funds',
    }),
    false
  );
  assert.deepEqual(reverted.roleOverrides, {});
});

test('individual member override grants a general Member temporary task and revokes cleanly', () => {
  const granted = applyMemberPermissionToggle(
    EMPTY_PERMISSIONS_CONFIG,
    'm-101',
    'Member',
    'funds',
    true
  );

  assert.equal(
    resolveEffectivePermission({
      role: 'Member',
      memberId: 'm-101',
      config: granted,
      permission: 'funds',
    }),
    true
  );
  // Another general Member stays unaffected
  assert.equal(
    resolveEffectivePermission({
      role: 'Member',
      memberId: 'm-102',
      config: granted,
      permission: 'funds',
    }),
    false
  );

  // Toggling OFF returns member to role default and removes override entry
  const revoked = applyMemberPermissionToggle(granted, 'm-101', 'Member', 'funds', false);
  assert.equal(
    resolveEffectivePermission({
      role: 'Member',
      memberId: 'm-101',
      config: revoked,
      permission: 'funds',
    }),
    false
  );
  assert.deepEqual(revoked.memberOverrides, {});
});

test('individual member override takes precedence over role default and role override', () => {
  // Revoke funds from a specific Cashier while keeping Cashier role default ON
  const config = applyMemberPermissionToggle(
    EMPTY_PERMISSIONS_CONFIG,
    'm-cashier-2',
    'Cashier',
    'funds',
    false
  );
  assert.equal(
    resolveEffectivePermission({
      role: 'Cashier',
      memberId: 'm-cashier-2',
      config,
      permission: 'funds',
    }),
    false
  );
  assert.equal(
    resolveEffectivePermission({
      role: 'Cashier',
      memberId: 'm-cashier-1',
      config,
      permission: 'funds',
    }),
    true
  );

  // Admin is always allowed regardless of overrides
  assert.equal(
    resolveEffectivePermission({
      role: 'Admin',
      isAdmin: true,
      memberId: 'm-admin',
      config,
      permission: 'funds',
    }),
    true
  );
});

test('directCustomPermissions from roleGrants works when config has not loaded memberOverrides yet', () => {
  assert.equal(
    resolveEffectivePermission({
      role: 'Member',
      memberId: 'm-55',
      directCustomPermissions: { residents: true },
      config: EMPTY_PERMISSIONS_CONFIG,
      permission: 'residents',
    }),
    true
  );
});

test('sanitizeDynamicPermissionsConfig drops invalid keys, Admin overrides, and non-boolean values', () => {
  const sanitized = sanitizeDynamicPermissionsConfig({
    roleOverrides: {
      Admin: { funds: false },
      'Data Collector': { funds: true, invalidPerm: true, notices: 'yes' },
      UnknownRole: { funds: true },
    },
    memberOverrides: {
      'm-01': { funds: true, badKey: false },
      'bad/id/with/slashes': { funds: true },
    },
    updatedBy: 'admin@example.com',
  });

  assert.deepEqual(sanitized.roleOverrides, {
    'Data Collector': { funds: true },
  });
  assert.deepEqual(sanitized.memberOverrides, {
    'm-01': { funds: true },
  });
  assert.deepEqual(sanitizeCustomPermissionsMap({ funds: true, ghost: 123 }), { funds: true });

  const summary = summarizeOverrides(sanitized);
  assert.deepEqual(summary, {
    roleOverrideCount: 1,
    memberOverrideCount: 1,
    membersWithOverridesCount: 1,
  });

  const clearedRole = clearRoleOverrides(sanitized, 'Data Collector');
  assert.deepEqual(clearedRole.roleOverrides, {});
  const clearedMember = clearMemberOverrides(clearedRole, 'm-01');
  assert.deepEqual(clearedMember.memberOverrides, {});
});

test('eventRecords permission defaults and dynamic toggles work for roles and individual members', () => {
  assert.equal(getDefaultRolePermission('Admin', 'eventRecords'), true);
  assert.equal(getDefaultRolePermission('General Secretary', 'eventRecords'), true);
  assert.equal(getDefaultRolePermission('Organizing Secretary', 'eventRecords'), true);
  assert.equal(getDefaultRolePermission('Member', 'eventRecords'), false);
  assert.equal(getDefaultRolePermission('Data Collector', 'eventRecords'), false);

  const grantedMember = applyMemberPermissionToggle(
    EMPTY_PERMISSIONS_CONFIG,
    'm-member-1',
    'Member',
    'eventRecords',
    true
  );
  assert.equal(
    resolveEffectivePermission({
      role: 'Member',
      memberId: 'm-member-1',
      config: grantedMember,
      permission: 'eventRecords',
    }),
    true
  );
  assert.equal(
    resolveEffectivePermission({
      role: 'Member',
      memberId: 'm-member-2',
      config: grantedMember,
      permission: 'eventRecords',
    }),
    false
  );
});

