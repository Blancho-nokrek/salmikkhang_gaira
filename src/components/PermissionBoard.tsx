import React, { useMemo, useState } from 'react';
import { useCommunity } from '../context/CommunityContext';
import { ORGANIZATION_ROLES, getRoleDetail } from '../data/organizationRoles';
import {
  PERMISSION_DEFINITIONS,
  resolvePermissionDetail,
  summarizeOverrides,
  type PermissionKey,
} from '../lib/permissions';
import { safeLower } from '../lib/memberAccess';
import { MemberStatusBadge } from './MemberStatusBadge';
import type { Role } from '../types';
import {
  Coins,
  Home,
  FileText,
  Calendar,
  Layers,
  Image as ImageIcon,
  ShieldCheck,
  Search,
  RotateCcw,
  Users,
  Award,
  Lock,
  Sparkles,
  PowerOff,
  CheckCircle2,
  Eye,
  ClipboardCheck,
} from 'lucide-react';

interface PermissionBoardProps {
  readOnly?: boolean;
}

const PERMISSION_ICONS: Record<PermissionKey, React.ComponentType<{ className?: string }>> = {
  funds: Coins,
  residents: Home,
  notices: FileText,
  events: Calendar,
  projects: Layers,
  gallery: ImageIcon,
  eventRecords: ClipboardCheck,
};

interface PermissionToggleProps {
  checked: boolean;
  disabled?: boolean;
  locked?: boolean;
  isCustom?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}

const PermissionToggle: React.FC<PermissionToggleProps> = ({
  checked,
  disabled = false,
  locked = false,
  isCustom = false,
  label,
  onChange,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled || locked}
      onClick={() => {
        if (!disabled && !locked) onChange(!checked);
      }}
      title={label}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${
        checked
          ? 'bg-[#c988d6] shadow-inner shadow-purple-900/20'
          : 'bg-slate-300 dark:bg-slate-700'
      } ${
        disabled || locked
          ? 'opacity-55 cursor-not-allowed'
          : 'cursor-pointer hover:brightness-105 active:scale-95'
      } ${isCustom ? 'ring-2 ring-purple-400/70 dark:ring-purple-300/60' : ''}`}
    >
      <span
        className={`inline-flex h-4.5 w-4.5 transform items-center justify-center rounded-full transition-transform duration-200 shadow-sm ${
          checked
            ? 'translate-x-[22px] bg-[#0b0b0e]'
            : 'translate-x-[3px] bg-white dark:bg-slate-950'
        }`}
      >
        {locked && <Lock className="w-2.5 h-2.5 text-purple-200" />}
      </span>
    </button>
  );
};

export const PermissionBoard: React.FC<PermissionBoardProps> = ({ readOnly = false }) => {
  const {
    t,
    members,
    permissionsConfig,
    toggleRolePermission,
    toggleMemberPermission,
    resetRolePermissions,
    resetMemberPermissions,
    resetAllPermissions,
  } = useCommunity();

  const [boardTab, setBoardTab] = useState<'roles' | 'members'>('roles');
  const [roleSearch, setRoleSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'general' | 'custom'>('all');
  const [selectedQuickMemberId, setSelectedQuickMemberId] = useState<string>('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const summary = useMemo(() => summarizeOverrides(permissionsConfig), [permissionsConfig]);
  const totalCustomCount = summary.roleOverrideCount + summary.memberOverrideCount;

  const memberCountByRole = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of members) {
      counts[m.role] = (counts[m.role] || 0) + 1;
    }
    return counts;
  }, [members]);

  const filteredRoles = useMemo(() => {
    const q = safeLower(roleSearch).trim();
    if (!q) return ORGANIZATION_ROLES;
    return ORGANIZATION_ROLES.filter(r =>
      safeLower(r.role).includes(q) ||
      safeLower(r.titleEn).includes(q) ||
      safeLower(r.titleBn).includes(q) ||
      safeLower(r.departmentEn).includes(q) ||
      safeLower(r.departmentBn).includes(q)
    );
  }, [roleSearch]);

  const nonAdminMembers = useMemo(
    () => members.filter(m => m.role !== 'Admin'),
    [members]
  );

  const quickSelectedMember = useMemo(
    () => nonAdminMembers.find(m => m.id === selectedQuickMemberId) || null,
    [nonAdminMembers, selectedQuickMemberId]
  );

  const filteredMembers = useMemo(() => {
    const q = safeLower(memberSearch).trim();
    return nonAdminMembers.filter(m => {
      const hasCustom =
        Boolean(permissionsConfig.memberOverrides[m.id]) &&
        Object.keys(permissionsConfig.memberOverrides[m.id] || {}).length > 0;

      if (memberFilter === 'general' && m.role !== 'Member' && m.role !== 'Volunteer') {
        return false;
      }
      if (memberFilter === 'custom' && !hasCustom) {
        return false;
      }

      if (!q) return true;
      return (
        safeLower(m.name).includes(q) ||
        safeLower(m.memberNo).includes(q) ||
        safeLower(m.role).includes(q) ||
        safeLower(m.email || m.ownerEmail).includes(q) ||
        safeLower(m.village).includes(q)
      );
    });
  }, [nonAdminMembers, memberSearch, memberFilter, permissionsConfig.memberOverrides]);

  const handleRoleToggle = async (role: Role, perm: PermissionKey, next: boolean) => {
    const key = `role:${role}:${perm}`;
    setBusyKey(key);
    try {
      await toggleRolePermission(role, perm, next);
    } finally {
      setBusyKey(null);
    }
  };

  const handleMemberToggle = async (memberId: string, perm: PermissionKey, next: boolean) => {
    const key = `member:${memberId}:${perm}`;
    setBusyKey(key);
    try {
      await toggleMemberPermission(memberId, perm, next);
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetRole = async (role: Role) => {
    setBusyKey(`reset-role:${role}`);
    try {
      await resetRolePermissions(role);
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetMember = async (memberId: string) => {
    setBusyKey(`reset-member:${memberId}`);
    try {
      await resetMemberPermissions(memberId);
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetAll = async () => {
    setBusyKey('reset-all');
    try {
      await resetAllPermissions();
      setConfirmResetAll(false);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 bg-gradient-to-br from-slate-900 via-purple-950/90 to-emerald-950 text-white rounded-3xl border border-purple-500/30 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-500/20 border border-purple-300/30 rounded-full text-purple-200 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#d79ae4]" />
              <span>{t('ONE-CLICK ACCESS CONTROL', 'এক-ক্লিক পারমিশন কন্ট্রোল')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {t('Permission Board (Roles & Individual Members)', 'পারমিশন বোর্ড (পদবি ও নির্দিষ্ট সদস্য)')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              {t(
                'Turn any permission ON or OFF in one click. Grant extra tasks to any role (e.g. allow Data Collector to add treasury funds) or pick any General Member for a temporary assignment and switch it off anytime.',
                'এক ক্লিকেই যেকোনো রোল বা সাধারণ সদস্যকে যেকোনো কাজের অনুমতি চালু (ON) বা বন্ধ (OFF) করুন। যেমন: তথ্য সংগ্রাহককে টাকা যোগ করার অনুমতি দিন অথবা যেকোনো সাধারণ সদস্যকে নির্দিষ্ট কাজ দিয়ে কাজ শেষে আবার বন্ধ করে দিন।'
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 shrink-0">
            <div className="px-3.5 py-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-200">
                {t('Role Overrides', 'রোল পরিবর্তন')}
              </div>
              <div className="text-2xl font-black text-white mt-0.5">{summary.roleOverrideCount}</div>
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                {t('Member Tasks', 'সদস্যের বিশেষ কাজ')}
              </div>
              <div className="text-2xl font-black text-white mt-0.5">{summary.membersWithOverridesCount}</div>
            </div>
          </div>
        </div>

        {/* Mode Switcher + Reset All */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/15">
          <div className="inline-flex p-1 rounded-2xl bg-black/35 border border-white/15 self-start">
            <button
              type="button"
              onClick={() => setBoardTab('roles')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                boardTab === 'roles'
                  ? 'bg-[#c988d6] text-slate-950 shadow-md'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{t('By Role (All Roles)', 'রোল অনুযায়ী')}</span>
              {summary.roleOverrideCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-950/80 text-purple-200">
                  {summary.roleOverrideCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setBoardTab('members')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                boardTab === 'members'
                  ? 'bg-[#c988d6] text-slate-950 shadow-md'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{t('Individual Members', 'নির্দিষ্ট সদস্য')}</span>
              {summary.membersWithOverridesCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-slate-950/80 text-purple-200">
                  {summary.membersWithOverridesCount}
                </span>
              )}
            </button>
          </div>

          {!readOnly && totalCustomCount > 0 && (
            <div className="flex items-center gap-2">
              {confirmResetAll ? (
                <>
                  <button
                    type="button"
                    disabled={busyKey === 'reset-all'}
                    onClick={() => void handleResetAll()}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors"
                  >
                    {t('Confirm Reset All', 'নিশ্চিত করুন')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
                  >
                    {t('Cancel', 'বাতিল')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-purple-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('Reset All to Default', 'সব ডিফল্ট করুন')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {readOnly && (
        <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-950 dark:text-amber-200">
          <Eye className="w-4 h-4 shrink-0" />
          <span>
            {t(
              'View-only mode: You can inspect all live permissions, while only Admin can toggle switches.',
              'শুধুমাত্র দেখার মোড: আপনি সব পারমিশন দেখতে পারবেন, তবে সুইচ অন/অফ করার ক্ষমতা শুধু অ্যাডমিনের।'
            )}
          </span>
        </div>
      )}

      {/* Legend Strip */}
      <div className="glass-card px-4 py-3 rounded-2xl border border-white/40 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-3 h-3 rounded-full bg-[#c988d6] inline-block" />
            <span>{t('ON = Allowed immediately', 'ON = তাৎক্ষণিক অনুমতি চালু')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-3 h-3 rounded-full bg-slate-400 dark:bg-slate-600 inline-block" />
            <span>{t('OFF = Restricted', 'OFF = অনুমতি বন্ধ')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-purple-800 dark:text-purple-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('Purple ring = Custom override', 'বেগুনি রিং = কাস্টম পরিবর্তন')}</span>
          </span>
        </div>
        <span className="text-[11px] text-slate-600 dark:text-slate-400">
          {t('Priority: Individual Member → Role Override → Role Default', 'অগ্রাধিকার: নির্দিষ্ট সদস্য → রোল ওভাররাইড → ডিফল্ট')}
        </span>
      </div>

      {/* TAB 1: BY ROLE MATRIX */}
      {boardTab === 'roles' && (
        <div className="glass-card rounded-3xl border border-white/40 dark:border-white/10 shadow-xl overflow-hidden backdrop-blur-2xl">
          <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-950 dark:text-slate-100">
                {t('Role Permission Switches', 'পদবি অনুযায়ী পারমিশন সুইচ')}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(
                  'Toggle any module ON or OFF for an entire role. Example: flip "Funds / Money" ON for Data Collector.',
                  'যেকোনো পদবির জন্য যেকোনো কাজ এক ক্লিকেই চালু বা বন্ধ করুন। যেমন: Data Collector-এর জন্য "টাকা / তহবিল" ON করুন।'
                )}
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={roleSearch}
                onChange={e => setRoleSearch(e.target.value)}
                placeholder={t('Search role (e.g. Data Collector)...', 'পদবি খুঁজুন (যেমন: তথ্য সংগ্রাহক)...')}
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-950 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>
          </div>

          {/* Desktop Matrix Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider text-[11px] min-w-[220px]">
                    {t('Role / Position', 'পদবি')}
                  </th>
                  {PERMISSION_DEFINITIONS.map(def => {
                    const Icon = PERMISSION_ICONS[def.key];
                    return (
                      <th key={def.key} className="py-3.5 px-2.5 text-center font-bold min-w-[100px]">
                        <div className="flex flex-col items-center gap-1">
                          <Icon className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                          <span className="text-[11px] leading-tight">{t(def.shortEn, def.shortBn)}</span>
                        </div>
                      </th>
                    );
                  })}
                  <th className="py-3.5 px-3 text-right font-bold text-[11px] uppercase tracking-wider">
                    {t('Reset', 'রিসেট')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                {filteredRoles.map(roleItem => {
                  const isAdminRole = roleItem.role === 'Admin';
                  const roleOverrideMap = permissionsConfig.roleOverrides[roleItem.role];
                  const hasRoleOverride =
                    Boolean(roleOverrideMap) && Object.keys(roleOverrideMap || {}).length > 0;
                  const holdersCount = memberCountByRole[roleItem.role] || 0;

                  return (
                    <tr
                      key={roleItem.role}
                      className={`transition-colors ${
                        hasRoleOverride
                          ? 'bg-purple-50/60 dark:bg-purple-950/20'
                          : 'hover:bg-white/50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-950 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                              <span>{roleItem.titleEn}</span>
                              {hasRoleOverride && (
                                <span className="px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[9px] font-bold">
                                  {t('Custom', 'কাস্টম')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">
                              {roleItem.titleBn} · {holdersCount} {t('member(s)', 'জন')}
                            </div>
                          </div>
                        </div>
                      </td>

                      {PERMISSION_DEFINITIONS.map(def => {
                        const detail = resolvePermissionDetail({
                          role: roleItem.role,
                          config: permissionsConfig,
                          permission: def.key,
                        });
                        const toggleKey = `role:${roleItem.role}:${def.key}`;
                        return (
                          <td key={def.key} className="py-3 px-2.5 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <PermissionToggle
                                checked={detail.allowed}
                                locked={isAdminRole}
                                disabled={readOnly || busyKey === toggleKey}
                                isCustom={detail.source === 'role_override'}
                                label={`${roleItem.role} - ${def.labelEn}`}
                                onChange={next => void handleRoleToggle(roleItem.role, def.key, next)}
                              />
                              {detail.source === 'role_override' && (
                                <span className="text-[9px] font-bold text-purple-700 dark:text-purple-300">
                                  {detail.allowed ? t('Custom ON', 'চালু') : t('Custom OFF', 'বন্ধ')}
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      <td className="py-3 px-3 text-right">
                        {isAdminRole ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-400">
                            <Lock className="w-3 h-3" />
                            <span>{t('Always Full', 'পূর্ণ ক্ষমতা')}</span>
                          </span>
                        ) : hasRoleOverride && !readOnly ? (
                          <button
                            type="button"
                            disabled={busyKey === `reset-role:${roleItem.role}`}
                            onClick={() => void handleResetRole(roleItem.role)}
                            className="px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-purple-100 dark:hover:bg-purple-950/60 text-slate-800 dark:text-slate-200 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t('Default', 'ডিফল্ট')}</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">{t('Default', 'ডিফল্ট')}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden p-3 sm:p-4 space-y-3">
            {filteredRoles.map(roleItem => {
              const isAdminRole = roleItem.role === 'Admin';
              const roleOverrideMap = permissionsConfig.roleOverrides[roleItem.role];
              const hasRoleOverride =
                Boolean(roleOverrideMap) && Object.keys(roleOverrideMap || {}).length > 0;
              const holdersCount = memberCountByRole[roleItem.role] || 0;

              return (
                <div
                  key={roleItem.role}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    hasRoleOverride
                      ? 'bg-purple-50/70 dark:bg-purple-950/25 border-purple-300 dark:border-purple-800/70'
                      : 'bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-slate-950 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                        <span>{roleItem.titleEn}</span>
                        {hasRoleOverride && (
                          <span className="px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[9px] font-bold">
                            {t('Custom', 'কাস্টম')}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        {roleItem.titleBn} · {holdersCount} {t('member(s)', 'জন')}
                      </div>
                    </div>
                    {hasRoleOverride && !readOnly && !isAdminRole && (
                      <button
                        type="button"
                        onClick={() => void handleResetRole(roleItem.role)}
                        className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1 shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{t('Reset', 'ডিফল্ট')}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PERMISSION_DEFINITIONS.map(def => {
                      const Icon = PERMISSION_ICONS[def.key];
                      const detail = resolvePermissionDetail({
                        role: roleItem.role,
                        config: permissionsConfig,
                        permission: def.key,
                      });
                      const toggleKey = `role:${roleItem.role}:${def.key}`;
                      return (
                        <div
                          key={def.key}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Icon className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {t(def.shortEn, def.shortBn)}
                            </span>
                          </div>
                          <PermissionToggle
                            checked={detail.allowed}
                            locked={isAdminRole}
                            disabled={readOnly || busyKey === toggleKey}
                            isCustom={detail.source === 'role_override'}
                            label={`${roleItem.role} - ${def.labelEn}`}
                            onChange={next => void handleRoleToggle(roleItem.role, def.key, next)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: INDIVIDUAL MEMBER TASK ASSIGNMENT */}
      {boardTab === 'members' && (
        <div className="space-y-5">
          {/* Quick Pick Any Member Panel */}
          <div className="glass-card p-4 sm:p-5 rounded-3xl border border-purple-300/60 dark:border-purple-800/60 shadow-lg space-y-4 backdrop-blur-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-sm sm:text-base text-slate-950 dark:text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>{t('Quick Assign Task to Any Member', 'যেকোনো সদস্যকে দ্রুত কাজ/পারমিশন দিন')}</span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {t(
                    'Select any member (including a General Member) to turn specific permissions ON for temporary work, and turn them OFF once finished.',
                    'সাধারণ সদস্যসহ যেকোনো সদস্যকে নির্বাচন করে সাময়িক কাজের জন্য যেকোনো পারমিশন ON করুন, এবং কাজ শেষে এক ক্লিকে আবার OFF করে দিন।'
                  )}
                </p>
              </div>
              <select
                value={selectedQuickMemberId}
                onChange={e => setSelectedQuickMemberId(e.target.value)}
                aria-label={t('Select member for quick permissions', 'দ্রুত পারমিশনের জন্য সদস্য নির্বাচন করুন')}
                className="w-full sm:w-72 px-3.5 py-2.5 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-950 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
              >
                <option value="">
                  {t('-- Choose a member to assign tasks --', '-- কাজ দেওয়ার জন্য সদস্য বাছাই করুন --')}
                </option>
                {nonAdminMembers.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role}) · {m.memberNo}
                  </option>
                ))}
              </select>
            </div>

            {quickSelectedMember && (
              <div className="p-4 rounded-2xl bg-slate-950/[0.04] dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {quickSelectedMember.avatar ? (
                      <img
                        src={quickSelectedMember.avatar}
                        alt={quickSelectedMember.name}
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-purple-400/50"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-900 dark:text-purple-200 font-black flex items-center justify-center text-sm">
                        {(quickSelectedMember.name || 'M')[0]}
                      </div>
                    )}
                    <div>
                      <div className="font-extrabold text-sm text-slate-950 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                        <span>{quickSelectedMember.name}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getRoleDetail(quickSelectedMember.role).badgeColor}`}>
                          {quickSelectedMember.role}
                        </span>
                        <MemberStatusBadge status={quickSelectedMember.status} t={t} size="sm" />
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        {quickSelectedMember.memberNo} · {quickSelectedMember.email || quickSelectedMember.ownerEmail || '-'}
                      </div>
                    </div>
                  </div>

                  {!readOnly &&
                    permissionsConfig.memberOverrides[quickSelectedMember.id] &&
                    Object.keys(permissionsConfig.memberOverrides[quickSelectedMember.id] || {}).length > 0 && (
                      <button
                        type="button"
                        disabled={busyKey === `reset-member:${quickSelectedMember.id}`}
                        onClick={() => void handleResetMember(quickSelectedMember.id)}
                        className="px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 hover:bg-rose-200 dark:hover:bg-rose-900/60 text-rose-800 dark:text-rose-300 font-bold text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <PowerOff className="w-3.5 h-3.5" />
                        <span>{t('Turn Off All Custom Tasks', 'সব বিশেষ কাজ বন্ধ করুন')}</span>
                      </button>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PERMISSION_DEFINITIONS.map(def => {
                    const Icon = PERMISSION_ICONS[def.key];
                    const detail = resolvePermissionDetail({
                      role: quickSelectedMember.role,
                      memberId: quickSelectedMember.id,
                      config: permissionsConfig,
                      permission: def.key,
                    });
                    const toggleKey = `member:${quickSelectedMember.id}:${def.key}`;
                    return (
                      <div
                        key={def.key}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors ${
                          detail.allowed
                            ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-300 dark:border-purple-800/70'
                            : 'bg-white/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-bold text-xs text-slate-950 dark:text-slate-100">
                            <Icon className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                            <span className="truncate">{t(def.labelEn, def.labelBn)}</span>
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-0.5">
                            {detail.source === 'member_override'
                              ? detail.allowed
                                ? t('Custom ON for this member', 'ব্যক্তিগতভাবে চালু করা হয়েছে')
                                : t('Custom OFF for this member', 'ব্যক্তিগতভাবে বন্ধ করা হয়েছে')
                              : detail.allowed
                              ? t('Active via Role', 'পদবি থেকে চালু')
                              : t('Off by default', 'ডিফল্ট বন্ধ')}
                          </div>
                        </div>
                        <PermissionToggle
                          checked={detail.allowed}
                          disabled={readOnly || busyKey === toggleKey}
                          isCustom={detail.source === 'member_override'}
                          label={`${quickSelectedMember.name} - ${def.labelEn}`}
                          onChange={next => void handleMemberToggle(quickSelectedMember.id, def.key, next)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Full Member Permission List */}
          <div className="glass-card rounded-3xl border border-white/40 dark:border-white/10 shadow-xl overflow-hidden backdrop-blur-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', labelEn: `All Members (${nonAdminMembers.length})`, labelBn: `সব সদস্য (${nonAdminMembers.length})` },
                  {
                    id: 'general',
                    labelEn: 'General Members & Volunteers',
                    labelBn: 'সাধারণ সদস্য ও স্বেচ্ছাসেবক',
                  },
                  {
                    id: 'custom',
                    labelEn: `Special Access Active (${summary.membersWithOverridesCount})`,
                    labelBn: `বিশেষ পারমিশন চালু (${summary.membersWithOverridesCount})`,
                  },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMemberFilter(tab.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      memberFilter === tab.id
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {t(tab.labelEn, tab.labelBn)}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-64">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={e => setMemberSearch(e.target.value)}
                  placeholder={t('Search member name, ID or role...', 'সদস্যের নাম, আইডি বা পদবি খুঁজুন...')}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-950 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {memberFilter === 'custom'
                    ? t('No members currently have custom task overrides active.', 'এই মুহূর্তে কোনো সদস্যের আলাদা কাস্টম পারমিশন চালু নেই।')
                    : t('No members match your search.', 'আপনার খোঁজা অনুযায়ী কোনো সদস্য পাওয়া যায়নি।')}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider text-[11px] min-w-[230px]">
                          {t('Member & Role', 'সদস্য ও পদবি')}
                        </th>
                        {PERMISSION_DEFINITIONS.map(def => {
                          const Icon = PERMISSION_ICONS[def.key];
                          return (
                            <th key={def.key} className="py-3.5 px-2.5 text-center font-bold min-w-[96px]">
                              <div className="flex flex-col items-center gap-1">
                                <Icon className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                                <span className="text-[11px] leading-tight">{t(def.shortEn, def.shortBn)}</span>
                              </div>
                            </th>
                          );
                        })}
                        <th className="py-3.5 px-3 text-right font-bold text-[11px] uppercase tracking-wider">
                          {t('Clear', 'বন্ধ')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                      {filteredMembers.map(member => {
                        const overrideMap = permissionsConfig.memberOverrides[member.id];
                        const customCount = overrideMap ? Object.keys(overrideMap).length : 0;
                        return (
                          <tr
                            key={member.id}
                            className={`transition-colors ${
                              customCount > 0
                                ? 'bg-purple-50/60 dark:bg-purple-950/20'
                                : 'hover:bg-white/50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                {member.avatar ? (
                                  <img
                                    src={member.avatar}
                                    alt={member.name}
                                    className="w-8 h-8 rounded-full object-cover shrink-0"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 font-bold flex items-center justify-center text-xs shrink-0">
                                    {(member.name || 'M')[0]}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-extrabold text-slate-950 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                                    <span className="truncate">{member.name}</span>
                                    {customCount > 0 && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[9px] font-bold">
                                        {customCount} {t('Custom', 'কাস্টম')}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                    {member.role} · <span className="font-mono">{member.memberNo}</span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {PERMISSION_DEFINITIONS.map(def => {
                              const detail = resolvePermissionDetail({
                                role: member.role,
                                memberId: member.id,
                                config: permissionsConfig,
                                permission: def.key,
                              });
                              const toggleKey = `member:${member.id}:${def.key}`;
                              return (
                                <td key={def.key} className="py-3 px-2.5 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <PermissionToggle
                                      checked={detail.allowed}
                                      disabled={readOnly || busyKey === toggleKey}
                                      isCustom={detail.source === 'member_override'}
                                      label={`${member.name} - ${def.labelEn}`}
                                      onChange={next => void handleMemberToggle(member.id, def.key, next)}
                                    />
                                    {detail.source === 'member_override' && (
                                      <span className="text-[9px] font-bold text-purple-700 dark:text-purple-300">
                                        {detail.allowed ? t('Assigned', 'চালু') : t('Muted', 'বন্ধ')}
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}

                            <td className="py-3 px-3 text-right">
                              {customCount > 0 && !readOnly ? (
                                <button
                                  type="button"
                                  disabled={busyKey === `reset-member:${member.id}`}
                                  onClick={() => void handleResetMember(member.id)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 hover:bg-rose-200 dark:hover:bg-rose-900/60 text-rose-800 dark:text-rose-300 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
                                  title={t('Turn off all custom tasks for this member', 'এই সদস্যের সব বিশেষ কাজ বন্ধ করুন')}
                                >
                                  <PowerOff className="w-3 h-3" />
                                  <span>{t('Off', 'অফ')}</span>
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">{t('Role', 'রোল')}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile & Tablet Cards */}
                <div className="lg:hidden p-3 sm:p-4 space-y-3">
                  {filteredMembers.map(member => {
                    const overrideMap = permissionsConfig.memberOverrides[member.id];
                    const customCount = overrideMap ? Object.keys(overrideMap).length : 0;
                    return (
                      <div
                        key={member.id}
                        className={`p-4 rounded-2xl border space-y-3 ${
                          customCount > 0
                            ? 'bg-purple-50/70 dark:bg-purple-950/25 border-purple-300 dark:border-purple-800/70'
                            : 'bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {member.avatar ? (
                              <img
                                src={member.avatar}
                                alt={member.name}
                                className="w-9 h-9 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 font-bold flex items-center justify-center text-xs shrink-0">
                                {(member.name || 'M')[0]}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-extrabold text-sm text-slate-950 dark:text-slate-100 truncate">
                                {member.name}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                {member.role} · <span className="font-mono">{member.memberNo}</span>
                              </div>
                            </div>
                          </div>

                          {customCount > 0 && !readOnly && (
                            <button
                              type="button"
                              onClick={() => void handleResetMember(member.id)}
                              className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 text-[10px] font-bold flex items-center gap-1 shrink-0"
                            >
                              <PowerOff className="w-3 h-3" />
                              <span>{t('Clear', 'বন্ধ')}</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {PERMISSION_DEFINITIONS.map(def => {
                            const Icon = PERMISSION_ICONS[def.key];
                            const detail = resolvePermissionDetail({
                              role: member.role,
                              memberId: member.id,
                              config: permissionsConfig,
                              permission: def.key,
                            });
                            const toggleKey = `member:${member.id}:${def.key}`;
                            return (
                              <div
                                key={def.key}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Icon className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {t(def.shortEn, def.shortBn)}
                                  </span>
                                </div>
                                <PermissionToggle
                                  checked={detail.allowed}
                                  disabled={readOnly || busyKey === toggleKey}
                                  isCustom={detail.source === 'member_override'}
                                  label={`${member.name} - ${def.labelEn}`}
                                  onChange={next => void handleMemberToggle(member.id, def.key, next)}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
