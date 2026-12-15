import type { Role } from '../types';

export const PERMISSION_KEYS = [
  'funds',
  'residents',
  'notices',
  'events',
  'projects',
  'gallery',
  'eventRecords',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type CustomPermissionsMap = Partial<Record<PermissionKey, boolean>>;

export interface DynamicPermissionsConfig {
  roleOverrides: Partial<Record<Role, CustomPermissionsMap>>;
  memberOverrides: Record<string, CustomPermissionsMap>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PermissionDefinition {
  key: PermissionKey;
  labelEn: string;
  labelBn: string;
  shortEn: string;
  shortBn: string;
  descriptionEn: string;
  descriptionBn: string;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: 'funds',
    labelEn: 'Treasury & Money Entry',
    labelBn: 'তহবিল ও টাকা যোগ/হিসাব',
    shortEn: 'Funds / Money',
    shortBn: 'টাকা / তহবিল',
    descriptionEn: 'Add, edit, or delete cash inflows, donations, and expense vouchers.',
    descriptionBn: 'চাঁদা, অনুদান, আয়-ব্যয় ভাউচার যোগ, এডিট ও হিসাব পরিচালনা।',
  },
  {
    key: 'residents',
    labelEn: 'Village Census & Citizens',
    labelBn: 'গ্রামবাসী ও নাগরিক তথ্য',
    shortEn: 'Census Data',
    shortBn: 'নাগরিক তথ্য',
    descriptionEn: 'View, record, and update village household census and aid records.',
    descriptionBn: 'গ্রামবাসীর পরিবার জরিপ, তথ্য সংগ্রহ ও হালনাগাদ করা।',
  },
  {
    key: 'notices',
    labelEn: 'Notices & PDF Circulars',
    labelBn: 'নোটিশ ও PDF পরিপত্র',
    shortEn: 'Notices',
    shortBn: 'নোটিশ / PDF',
    descriptionEn: 'Publish, edit, and attach official PDF notices and community news.',
    descriptionBn: 'অফিসিয়াল নোটিশ, সংবাদ ও PDF পরিপত্র প্রকাশ ও সম্পাদনা।',
  },
  {
    key: 'events',
    labelEn: 'Events & Programs',
    labelBn: 'অনুষ্ঠান ও ইভেন্ট',
    shortEn: 'Events',
    shortBn: 'ইভেন্ট',
    descriptionEn: 'Create, schedule, and manage village meetings, sports, and programs.',
    descriptionBn: 'সভা, টুর্নামেন্ট ও সামাজিক অনুষ্ঠান তৈরি ও পরিচালনা।',
  },
  {
    key: 'projects',
    labelEn: 'Village Projects Tracker',
    labelBn: 'প্রকল্প ও উন্নয়ন কাজ',
    shortEn: 'Projects',
    shortBn: 'প্রকল্প',
    descriptionEn: 'Create projects, track volunteer targets, and update progress.',
    descriptionBn: 'নতুন প্রকল্প যুক্ত করা, স্বেচ্ছাসেবক ও অগ্রগতি হালনাগাদ।',
  },
  {
    key: 'gallery',
    labelEn: 'Photo Gallery Albums',
    labelBn: 'ফটো গ্যালারি',
    shortEn: 'Gallery',
    shortBn: 'গ্যালারি',
    descriptionEn: 'Upload, edit, and curate community event photos in the public gallery.',
    descriptionBn: 'কমিউনিটি গ্যালারিতে ছবি আপলোড, সম্পাদনা ও পরিচালনা।',
  },
  {
    key: 'eventRecords',
    labelEn: 'Event Records & Attendance',
    labelBn: 'ইভেন্ট রেকর্ড ও উপস্থিতি',
    shortEn: 'Event Records',
    shortBn: 'ইভেন্ট রেকর্ড',
    descriptionEn: 'View everyone’s attendance archive, record event attendance, and delete full event records.',
    descriptionBn: 'সবার উপস্থিতির তালিকা দেখা, ইভেন্ট রেকর্ড সংরক্ষণ ও সম্পূর্ণ ইভেন্ট রেকর্ড ডিলিট করা।',
  },
];

export const EMPTY_PERMISSIONS_CONFIG: DynamicPermissionsConfig = {
  roleOverrides: {},
  memberOverrides: {},
};

const VALID_ROLES = new Set<string>([
  'Admin',
  'President',
  'Vice President',
  'General Secretary',
  'Joint Secretary',
  'Cashier',
  'Assistant Cashier',
  'Organizing Secretary',
  'Data Collector',
  'Publicity Secretary',
  'Sports & Cultural Secretary',
  'Social Welfare Secretary',
  'Education & Library Secretary',
  'Youth Coordinator',
  'Executive Member',
  'Advisor',
  'Volunteer',
  'Member',
]);

const VALID_PERMISSION_SET = new Set<string>(PERMISSION_KEYS);

export function getDefaultRolePermission(role: Role | undefined, permission: PermissionKey): boolean {
  if (!role) return false;
  if (role === 'Admin') return true;
  if (role === 'President') return false;

  switch (permission) {
    case 'funds':
      return role === 'Cashier' || role === 'Assistant Cashier';
    case 'residents':
      return role === 'Data Collector';
    case 'notices':
      return (
        role === 'General Secretary' ||
        role === 'Joint Secretary' ||
        role === 'Publicity Secretary'
      );
    case 'events':
      return (
        role === 'Vice President' ||
        role === 'General Secretary' ||
        role === 'Joint Secretary' ||
        role === 'Organizing Secretary' ||
        role === 'Publicity Secretary' ||
        role === 'Sports & Cultural Secretary' ||
        role === 'Social Welfare Secretary'
      );
    case 'projects':
      return (
        role === 'Vice President' ||
        role === 'General Secretary' ||
        role === 'Organizing Secretary' ||
        role === 'Social Welfare Secretary' ||
        role === 'Education & Library Secretary' ||
        role === 'Youth Coordinator'
      );
    case 'gallery':
      return (
        role === 'General Secretary' ||
        role === 'Publicity Secretary' ||
        role === 'Sports & Cultural Secretary'
      );
    case 'eventRecords':
      return (
        role === 'Vice President' ||
        role === 'General Secretary' ||
        role === 'Organizing Secretary'
      );
    default:
      return false;
  }
}

export type PermissionResolutionSource =
  | 'admin'
  | 'member_override'
  | 'role_override'
  | 'role_default';

export interface PermissionResolutionResult {
  allowed: boolean;
  source: PermissionResolutionSource;
  roleEffective: boolean;
  roleDefault: boolean;
  memberOverride?: boolean;
  roleOverride?: boolean;
}

export function resolvePermissionDetail(options: {
  role?: Role;
  isAdmin?: boolean;
  memberId?: string | null;
  directCustomPermissions?: CustomPermissionsMap | null;
  config?: DynamicPermissionsConfig | null;
  permission: PermissionKey;
}): PermissionResolutionResult {
  const { role, isAdmin = false, memberId, directCustomPermissions, config, permission } = options;
  const roleDefault = getDefaultRolePermission(role, permission);

  if (isAdmin || role === 'Admin') {
    return {
      allowed: true,
      source: 'admin',
      roleEffective: true,
      roleDefault: true,
    };
  }

  const roleOverrideVal =
    role && config?.roleOverrides?.[role] && typeof config.roleOverrides[role]?.[permission] === 'boolean'
      ? config.roleOverrides[role]![permission]
      : undefined;

  const roleEffective = typeof roleOverrideVal === 'boolean' ? roleOverrideVal : roleDefault;

  const configMemberOverride =
    memberId && config?.memberOverrides?.[memberId] && typeof config.memberOverrides[memberId]?.[permission] === 'boolean'
      ? config.memberOverrides[memberId]![permission]
      : undefined;

  const directOverride =
    directCustomPermissions && typeof directCustomPermissions[permission] === 'boolean'
      ? directCustomPermissions[permission]
      : undefined;

  // Prefer live config entry when present (keeps Admin previews and instant optimistic updates consistent),
  // falling back to directCustomPermissions from roleGrants/{email}.
  const memberOverrideVal =
    typeof configMemberOverride === 'boolean' ? configMemberOverride : directOverride;

  if (typeof memberOverrideVal === 'boolean') {
    return {
      allowed: memberOverrideVal,
      source: 'member_override',
      roleEffective,
      roleDefault,
      memberOverride: memberOverrideVal,
      roleOverride: roleOverrideVal,
    };
  }

  if (typeof roleOverrideVal === 'boolean') {
    return {
      allowed: roleOverrideVal,
      source: 'role_override',
      roleEffective,
      roleDefault,
      roleOverride: roleOverrideVal,
    };
  }

  return {
    allowed: roleDefault,
    source: 'role_default',
    roleEffective,
    roleDefault,
  };
}

export function resolveEffectivePermission(options: {
  role?: Role;
  isAdmin?: boolean;
  memberId?: string | null;
  directCustomPermissions?: CustomPermissionsMap | null;
  config?: DynamicPermissionsConfig | null;
  permission: PermissionKey;
}): boolean {
  return resolvePermissionDetail(options).allowed;
}

export function sanitizeCustomPermissionsMap(raw: unknown): CustomPermissionsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: CustomPermissionsMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (VALID_PERMISSION_SET.has(k) && typeof v === 'boolean') {
      out[k as PermissionKey] = v;
    }
  }
  return out;
}

export function sanitizeDynamicPermissionsConfig(raw: unknown): DynamicPermissionsConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { roleOverrides: {}, memberOverrides: {} };
  }
  const input = raw as Record<string, unknown>;
  const roleOverrides: Partial<Record<Role, CustomPermissionsMap>> = {};
  const memberOverrides: Record<string, CustomPermissionsMap> = {};

  if (input.roleOverrides && typeof input.roleOverrides === 'object' && !Array.isArray(input.roleOverrides)) {
    let roleCount = 0;
    for (const [roleKey, permsRaw] of Object.entries(input.roleOverrides as Record<string, unknown>)) {
      if (roleCount >= 30) break;
      if (!VALID_ROLES.has(roleKey) || roleKey === 'Admin') continue;
      const cleaned = sanitizeCustomPermissionsMap(permsRaw);
      if (Object.keys(cleaned).length > 0) {
        roleOverrides[roleKey as Role] = cleaned;
        roleCount += 1;
      }
    }
  }

  if (input.memberOverrides && typeof input.memberOverrides === 'object' && !Array.isArray(input.memberOverrides)) {
    let memberCount = 0;
    for (const [memberId, permsRaw] of Object.entries(input.memberOverrides as Record<string, unknown>)) {
      if (memberCount >= 500) break;
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(memberId)) continue;
      const cleaned = sanitizeCustomPermissionsMap(permsRaw);
      if (Object.keys(cleaned).length > 0) {
        memberOverrides[memberId] = cleaned;
        memberCount += 1;
      }
    }
  }

  const out: DynamicPermissionsConfig = {
    roleOverrides,
    memberOverrides,
  };
  if (typeof input.updatedAt === 'string' && input.updatedAt.trim()) {
    out.updatedAt = input.updatedAt.slice(0, 60);
  }
  if (typeof input.updatedBy === 'string' && input.updatedBy.trim()) {
    out.updatedBy = input.updatedBy.slice(0, 160);
  }
  return out;
}

/**
 * Produces an updated config after toggling a single permission for a Role.
 * If the new value equals the built-in default, the redundant override key is removed cleanly.
 */
export function applyRolePermissionToggle(
  config: DynamicPermissionsConfig,
  role: Role,
  permission: PermissionKey,
  enabled: boolean
): DynamicPermissionsConfig {
  if (role === 'Admin') return config;
  const nextRoleOverrides: Partial<Record<Role, CustomPermissionsMap>> = {
    ...config.roleOverrides,
  };
  const currentForRole: CustomPermissionsMap = { ...(nextRoleOverrides[role] || {}) };
  const defaultVal = getDefaultRolePermission(role, permission);

  if (enabled === defaultVal) {
    delete currentForRole[permission];
  } else {
    currentForRole[permission] = enabled;
  }

  if (Object.keys(currentForRole).length === 0) {
    delete nextRoleOverrides[role];
  } else {
    nextRoleOverrides[role] = currentForRole;
  }

  return {
    ...config,
    roleOverrides: nextRoleOverrides,
  };
}

/**
 * Produces an updated config after toggling a single permission for an individual Member.
 * If the new value matches the member's effective role permission, the member override key is removed cleanly.
 */
export function applyMemberPermissionToggle(
  config: DynamicPermissionsConfig,
  memberId: string,
  memberRole: Role,
  permission: PermissionKey,
  enabled: boolean
): DynamicPermissionsConfig {
  if (memberRole === 'Admin') return config;
  const nextMemberOverrides: Record<string, CustomPermissionsMap> = {
    ...config.memberOverrides,
  };
  const currentForMember: CustomPermissionsMap = { ...(nextMemberOverrides[memberId] || {}) };

  const roleEffective = resolvePermissionDetail({
    role: memberRole,
    config,
    permission,
  }).roleEffective;

  if (enabled === roleEffective) {
    delete currentForMember[permission];
  } else {
    currentForMember[permission] = enabled;
  }

  if (Object.keys(currentForMember).length === 0) {
    delete nextMemberOverrides[memberId];
  } else {
    nextMemberOverrides[memberId] = currentForMember;
  }

  return {
    ...config,
    memberOverrides: nextMemberOverrides,
  };
}

export function clearRoleOverrides(
  config: DynamicPermissionsConfig,
  role: Role
): DynamicPermissionsConfig {
  const nextRoleOverrides = { ...config.roleOverrides };
  delete nextRoleOverrides[role];
  return {
    ...config,
    roleOverrides: nextRoleOverrides,
  };
}

export function clearMemberOverrides(
  config: DynamicPermissionsConfig,
  memberId: string
): DynamicPermissionsConfig {
  const nextMemberOverrides = { ...config.memberOverrides };
  delete nextMemberOverrides[memberId];
  return {
    ...config,
    memberOverrides: nextMemberOverrides,
  };
}

export function summarizeOverrides(config: DynamicPermissionsConfig): {
  roleOverrideCount: number;
  memberOverrideCount: number;
  membersWithOverridesCount: number;
} {
  let roleOverrideCount = 0;
  for (const map of Object.values(config.roleOverrides || {})) {
    if (map) roleOverrideCount += Object.keys(map).length;
  }
  let memberOverrideCount = 0;
  let membersWithOverridesCount = 0;
  for (const map of Object.values(config.memberOverrides || {})) {
    const keys = map ? Object.keys(map).length : 0;
    if (keys > 0) {
      membersWithOverridesCount += 1;
      memberOverrideCount += keys;
    }
  }
  return { roleOverrideCount, memberOverrideCount, membersWithOverridesCount };
}
