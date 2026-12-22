import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCommunity } from '../context/CommunityContext';
import { VillageResidentsManager } from './VillageResidentsManager';
import { TreasuryFundsManager } from './TreasuryFundsManager';
import { OrganizationStructure } from './OrganizationStructure';
import { DiscussionForum } from './DiscussionForum';
import { EventRecordsManager } from './EventRecordsManager';
import { NoticePrintModal } from './NoticePrintModal';
import { MemberStatusBadge } from './MemberStatusBadge';
import { compressImage, readPdfAsDataUrl, formatFileUploadError } from '../lib/imageUpload';
import {
  filterMembersDirectory,
  getMemberStatusMeta,
  MEMBER_STATUS_OPTIONS,
  summarizeMemberStatuses,
} from '../lib/memberStatus';
import { safeLower } from '../lib/memberAccess';
import { MemberStatus, NewsItem } from '../types';
import { EVENT_CATEGORIES, getEventCategoryBn, isPresetEventCategory } from '../data/eventCategories';
import { NEWS_CATEGORIES, getNewsCategoryBn, isPresetNewsCategory } from '../data/newsCategories';
import { GALLERY_CATEGORIES, getGalleryCategoryBn } from '../data/galleryCategories';
import logoImg from '../assets/images/logo.png';
import {
  Shield,
  MapPin,
  Droplet,
  Phone,
  Mail,
  Calendar,
  MessageSquare,
  Search,
  Users,
  Award,
  Edit3,
  Check,
  CheckCheck,
  DollarSign,
  LogOut,
  FileText,
  Bell,
  Download,
  ExternalLink,
  Home,
  X,
  Plus,
  Edit2,
  Upload,
  Camera,
  Loader2,
  AlertTriangle,
  Clock,
  Layers,
  Image as ImageIcon,
  Trash2,
  ClipboardCheck,
  Printer,
} from 'lucide-react';

export const MemberPortal: React.FC = () => {
  const {
    t,
    currentMember,
    members,
    events,
    eventRecords,
    news,
    notifications,
    markNotificationAsRead,
    clearAllNotifications,
    discussions,
    funds,
    projects,
    gallery,
    villageResidents,
    settings,
    setCurrentView,
    logoutMember,
    openModal,
    updateMember,
    toggleEventRsvp,
    firebaseUser,
    authLoading,
    authPopupPending,
    authPopupBlockedInFrame,
    authError,
    clearAuthError,
    memberAccessNotice,
    clearMemberAccessNotice,
    loginAsMember,
    verifyExistingGoogleSession,
    isMemberSessionUnlocked,
    isAdminLoggedIn,
    previewMemberId,
    resetPreviewMember,
    canCollectDataPermission,
    canManageNoticesPermission,
    canManageEventsPermission,
    canManageProjectsPermission,
    canManageGalleryPermission,
    canManageEventRecordsPermission,
    addNewsItem,
    updateNewsItem,
    addEvent,
    updateEvent,
    addProject,
    updateProject,
    deleteProject,
    addGalleryItem,
    updateGalleryItem,
    deleteGalleryItem,
    deviceAlertsEnabled,
    deviceNotificationPermission,
    enableDeviceAlerts,
    disableDeviceAlerts,
    showToast
  } = useCommunity();

  // Active tab inside member portal
  const [activeTab, setActiveTab] = useState<'wall' | 'residents' | 'fund' | 'roles' | 'directory' | 'notices' | 'events' | 'eventRecords' | 'projects' | 'gallery'>('wall');
  const [printingNotice, setPrintingNotice] = useState<NewsItem | null>(null);

  // Notification center popup state
  const [notificationOpen, setNotificationOpen] = useState(false);

  // Directory search, blood group, village & status filters
  const [directorySearch, setDirectorySearch] = useState('');
  const [bloodFilter, setBloodFilter] = useState('All');
  const [villageFilter, setVillageFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | MemberStatus>('All');

  // Notices search & audience filter
  const [noticeSearch, setNoticeSearch] = useState('');
  const [noticeAudienceFilter, setNoticeAudienceFilter] = useState<'All' | 'members_only' | 'public'>('All');

  // Edit profile state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [editPhone, setEditPhone] = useState(currentMember?.phone || '');
  const [editVillage, setEditVillage] = useState(currentMember?.village || '');
  const [editBlood, setEditBlood] = useState(currentMember?.bloodGroup || '');
  const [editBio, setEditBio] = useState(currentMember?.bio || '');
  const [editAvatar, setEditAvatar] = useState(currentMember?.avatar || '');

  // Notice, Event, Project & Gallery Upload / Edit Modal state (for authorized officers & delegated members)
  const [portalModalMode, setPortalModalMode] = useState<'create' | 'edit' | null>(null);
  const [portalModalTarget, setPortalModalTarget] = useState<'news' | 'event' | 'project' | 'gallery' | null>(null);
  const [portalEditingId, setPortalEditingId] = useState<string | null>(null);
  const [portalForm, setPortalForm] = useState<any>({});

  const unreadNotifsCount = notifications.filter(n => !n.read).length;
  const canAccessDataCollectorTab =
    (isAdminLoggedIn && !previewMemberId) ||
    currentMember?.role === 'President' ||
    canCollectDataPermission();
  const canManageNotices = canManageNoticesPermission();
  const canManageEvents = canManageEventsPermission();
  const canManageProjects = canManageProjectsPermission();
  const canManageGallery = canManageGalleryPermission();
  const canManageEventRecords = canManageEventRecordsPermission();
  const canAuditEventRecords =
    (isAdminLoggedIn && !previewMemberId) ||
    currentMember?.role === 'President' ||
    canManageEventRecords;
  const visibleEventRecordsCount = canAuditEventRecords
    ? eventRecords.length
    : currentMember?.id
    ? eventRecords.filter(
        (rec) =>
          (Array.isArray(rec.attendeeMemberIds) && rec.attendeeMemberIds.includes(currentMember.id)) ||
          (Array.isArray(rec.attendees) &&
            rec.attendees.some((a) => a.memberId === currentMember.id && a.status === 'Present'))
      ).length
    : 0;

  useEffect(() => {
    if (!notificationOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotificationOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [notificationOpen]);

  useEffect(() => {
    if (activeTab === 'residents' && !canAccessDataCollectorTab) {
      setActiveTab('wall');
    } else if (activeTab === 'projects' && !canManageProjects) {
      setActiveTab('wall');
    } else if (activeTab === 'gallery' && !canManageGallery) {
      setActiveTab('wall');
    }
  }, [activeTab, canAccessDataCollectorTab, canManageProjects, canManageGallery]);

  useEffect(() => {
    if (isEditingProfile) return;
    setEditPhone(currentMember?.phone || '');
    setEditVillage(currentMember?.village || '');
    setEditBlood(currentMember?.bloodGroup || '');
    setEditBio(currentMember?.bio || '');
    setEditAvatar(currentMember?.avatar || '');
  }, [
    isEditingProfile,
    currentMember?.id,
    currentMember?.phone,
    currentMember?.village,
    currentMember?.bloodGroup,
    currentMember?.bio,
    currentMember?.avatar,
  ]);

  // 1. MEMBER LOGIN GATEWAY (Explicit Continue with Google + Admin-verified Membership)
  if (!currentMember || (!isMemberSessionUnlocked && !previewMemberId)) {
    return (
      <div className="portal-permission-theme max-w-xl mx-auto py-8 sm:py-16 px-4 transition-colors">
        <div className="glass-card p-5 sm:p-10 rounded-3xl border border-purple-400/30 dark:border-purple-500/30 shadow-2xl space-y-5 sm:space-y-6">
          <div className="text-center space-y-2">
            <img
              src={logoImg}
              alt="Salmikkhang Logo"
              className="w-18 h-18 sm:w-20 sm:h-20 rounded-full object-contain mx-auto shadow-lg ring-2 ring-white/40"
            />
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-950 dark:text-slate-100 tracking-tight">
              {t('Member Portal Login', 'সদস্য পোর্টালে লগইন')}
            </h2>
            <p className="text-slate-800 dark:text-slate-400 text-xs sm:text-sm max-w-sm mx-auto">
              {t(
                'Continue with your registered Google account to unlock notices, village records, treasury, and discussions.',
                'নোটিশ, গ্রামের তথ্য ভাণ্ডার, তহবিল ও ফোরামে প্রবেশ করতে আপনার নিবন্ধিত Google অ্যাকাউন্ট দিয়ে এগিয়ে যান।'
              )}
            </p>
          </div>

          {authLoading ? (
            <div className="py-6 text-center text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {t('Checking Google session...', 'Google সেশন যাচাই করা হচ্ছে...')}
            </div>
          ) : memberAccessNotice ? (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border text-xs space-y-2.5 ${
                memberAccessNotice.status === 'declined' || memberAccessNotice.status === 'inactive'
                  ? 'bg-rose-50/90 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800'
                  : 'bg-amber-50/90 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800'
              }`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-extrabold text-sm text-rose-950 dark:text-rose-100">
                    {memberAccessNotice.status === 'declined' || memberAccessNotice.status === 'inactive' ? (
                      <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                    ) : (
                      <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                    <span>
                      {memberAccessNotice.status === 'declined'
                        ? t('Access Declined — Account Not Registered', 'অ্যাক্সেস বাতিল — অ্যাকাউন্ট নিবন্ধিত নয়')
                        : memberAccessNotice.status === 'failed'
                        ? t('Database Connection Unavailable', 'ডেটাবেসের সাথে সংযোগ পাওয়া যায়নি')
                        : t('Access Declined — Account Inactive', 'অ্যাক্সেস বাতিল — সদস্যপদ নিষ্ক্রিয়')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearMemberAccessNotice();
                      clearAuthError();
                    }}
                    className="p-0.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 shrink-0"
                    aria-label="Dismiss notice"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  {memberAccessNotice.status === 'declined'
                    ? t(
                        `Your Google account (${memberAccessNotice.email}) is not registered in the Salmikkhang database, so access has been declined. No request was sent to Admin. If you wish to join the community, please submit a Membership Application first.`,
                        `আপনার Google অ্যাকাউন্ট (${memberAccessNotice.email}) সালমিকখাং ডেটাবেসে নিবন্ধিত নয়, তাই প্রবেশাধিকার বাতিল (Access Declined) করা হয়েছে। অ্যাডমিনের কাছে কোনো রিকোয়েস্ট পাঠানো হয়নি। আপনি যদি কমিউনিটিতে যোগ দিতে চান, তবে প্রথমে সদস্যপদের আবেদন ফর্ম পূরণ করে জমা দিন।`
                      )
                    : memberAccessNotice.status === 'failed'
                    ? t(
                        `Signed in as ${memberAccessNotice.email}, but the cloud database could not be reached right now (offline or daily quota reached). Please try again shortly.`,
                        `${memberAccessNotice.email} দিয়ে সাইন-ইন হয়েছে, কিন্তু এই মুহূর্তে ক্লাউড ডেটাবেসে সংযোগ পাওয়া যাচ্ছে না (অফলাইন বা দৈনিক কোটা পূর্ণ)। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।`
                      )
                    : t(
                        `Your email (${memberAccessNotice.email}) is currently marked Inactive in the database, so access is declined. Contact Council Admin to reactivate your membership.`,
                        `আপনার ইমেইল (${memberAccessNotice.email}) ডেটাবেসে বর্তমানে নিষ্ক্রিয় (Inactive) রয়েছে, তাই প্রবেশাধিকার বাতিল করা হয়েছে। সক্রিয় করতে অ্যাডমিনের সাথে যোগাযোগ করুন।`
                      )}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => openModal('join', { prefillEmail: memberAccessNotice.email })}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-md"
                >
                  {t('Apply for Membership →', 'সদস্যপদের আবেদন করুন →')}
                </button>
                <button
                  type="button"
                  onClick={() => void loginAsMember()}
                  className="py-3 px-4 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
                >
                  {t('Try Another Google Account', 'অন্য Google অ্যাকাউন্ট দিন')}
                </button>
              </div>
            </div>
          ) : isMemberSessionUnlocked && firebaseUser && !currentMember ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-xs space-y-2">
                <div className="font-bold text-amber-950 dark:text-amber-200">
                  {t('Membership Pending / Not Registered Yet', 'আপনার ইমেইল এখনো সদস্য হিসেবে নিবন্ধিত নয়')}
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t(
                    `You are signed in as ${firebaseUser.email}, which is not yet linked to an approved Salmikkhang member profile. Please submit an application or contact Council Admin to add your Gmail.`,
                    `আপনি ${firebaseUser.email} দিয়ে লগইন করেছেন, কিন্তু এই Gmail এখনো সদস্য তালিকায় যুক্ত হয়নি। আবেদন পাঠান অথবা অ্যাডমিনের সাথে যোগাযোগ করুন।`
                  )}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => openModal('join', { prefillEmail: firebaseUser.email || '' })}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-md"
                >
                  {t('Submit Membership Application →', 'সদস্যপদের আবেদন পাঠান →')}
                </button>
                <button
                  type="button"
                  onClick={() => void loginAsMember()}
                  className="py-3 px-4 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
                >
                  {t('Continue with Another Google Account', 'অন্য Google অ্যাকাউন্ট দিন')}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {authError && (
                <div className="p-3.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-xs text-rose-950 dark:text-rose-200 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="leading-relaxed break-words">{authError}</span>
                    <button
                      type="button"
                      onClick={clearAuthError}
                      className="p-0.5 text-rose-600 dark:text-rose-300 hover:text-rose-900 shrink-0"
                      aria-label="Dismiss error"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {authPopupBlockedInFrame && typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t('Open App in New Tab to Sign In', 'নতুন ট্যাবে খুলে Google লগইন করুন')}</span>
                    </a>
                  )}
                </div>
              )}

              {firebaseUser?.emailVerified && firebaseUser?.email ? (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-950 dark:text-emerald-200 leading-relaxed text-center">
                    {t(
                      `Google account connected: ${firebaseUser.email}`,
                      `সংযুক্ত Google অ্যাকাউন্ট: ${firebaseUser.email}`
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={authPopupPending}
                    onClick={() => void verifyExistingGoogleSession('member')}
                    className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-0 border border-white/20 flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4" />
                    <span className="truncate">
                      {t(`Continue & Link as ${firebaseUser.email} →`, `${firebaseUser.email} দিয়ে প্রবেশ ও লিংক করুন →`)}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={authPopupPending}
                    onClick={() => void loginAsMember()}
                    className="w-full py-2.5 px-4 bg-slate-900/90 dark:bg-slate-800 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-xl border border-white/10 transition-colors"
                  >
                    {authPopupPending
                      ? t('Waiting for Google Sign-In...', 'Google লগইন অপেক্ষমাণ...')
                      : t('Use Another Google Account', 'অন্য Google অ্যাকাউন্ট দিয়ে এগিয়ে যান')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authPopupPending}
                  onClick={() => void loginAsMember()}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-0 border border-white/20 flex items-center justify-center gap-2"
                >
                  <Shield className="w-4 h-4" />
                  <span>
                    {authPopupPending
                      ? t('Waiting for Google Sign-In...', 'Google লগইন অপেক্ষমাণ...')
                      : t('Continue with Google →', 'Google দিয়ে এগিয়ে যান →')}
                  </span>
                </button>
              )}

              <p className="text-[11px] text-center text-slate-600 dark:text-slate-400">
                {t(
                  'Only emails registered in the database can unlock the Member Portal.',
                  'শুধুমাত্র ডেটাবেসে থাকা অনুমোদিত Gmail দিয়েই সদস্য পোর্টাল আনলক হবে।'
                )}
              </p>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <button
              onClick={() => openModal('join')}
              className="text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 font-bold underline"
            >
              {t('Want to become a member? Submit application to Admin →', 'সদস্য হতে চান? অ্যাডমিনের কাছে আবেদন জমা দিন →')}
            </button>
            <button
              onClick={() => setCurrentView('website')}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
            >
              ← {t('Back to Public Website', 'ওয়েবসাইটে ফিরে যান')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleProfileAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file || !currentMember) return;
    setAvatarUploading(true);
    try {
      const compressed = await compressImage(file, 480, 220_000);
      setEditAvatar(compressed);
      updateMember(currentMember.id, { avatar: compressed });
    } catch (err) {
      showToast(
        formatFileUploadError(err, t, 'Could not process this profile photo.', 'প্রোফাইল ছবিটি প্রসেস করা যায়নি।'),
        'warning'
      );
    } finally {
      setAvatarUploading(false);
      inputEl.value = '';
    }
  };

  const handleRemoveAvatar = () => {
    if (!currentMember) return;
    setEditAvatar('');
    updateMember(currentMember.id, { avatar: '' });
  };

  const handleSaveProfile = () => {
    updateMember(currentMember.id, {
      phone: editPhone.trim(),
      village: editVillage.trim() || currentMember.village || 'Gaira',
      bloodGroup: editBlood.trim() || currentMember.bloodGroup || 'O+',
      bio: editBio,
      avatar: editAvatar,
    });
    setIsEditingProfile(false);
  };

  const openPortalCreate = (target: 'news' | 'event' | 'project' | 'gallery') => {
    if (target === 'news' && !canManageNotices) return;
    if (target === 'event' && !canManageEvents) return;
    if (target === 'project' && !canManageProjects) return;
    if (target === 'gallery' && !canManageGallery) return;
    setPortalModalTarget(target);
    setPortalModalMode('create');
    setPortalEditingId(null);
    if (target === 'news') {
      setPortalForm({
        title: '',
        titleBn: '',
        category: 'Notice',
        categoryBn: 'নোটিশ',
        date: new Date().toISOString().split('T')[0],
        summary: '',
        summaryBn: '',
        content: '',
        contentBn: '',
        image: '',
        tagColor: 'green',
        status: 'Published',
        visibility: 'public',
        pdfAttachment: undefined
      });
    } else if (target === 'event') {
      setPortalForm({
        title: '',
        titleBn: '',
        date: new Date().toISOString().split('T')[0],
        time: '3:00 PM - 5:00 PM',
        timeBn: 'বিকাল ৩:০০ - ৫:০০',
        location: 'Gaira Village Ground',
        locationBn: 'গাইরা গ্রাম মাঠ',
        category: 'Meeting',
        categoryBn: 'মতবিনিময়',
        description: '',
        descriptionBn: '',
        image: '',
        status: 'Upcoming',
        visibility: 'public'
      });
    } else if (target === 'project') {
      setPortalForm({
        title: '',
        titleBn: '',
        category: 'Environment',
        categoryBn: 'পরিবেশ',
        status: 'Ongoing',
        statusBn: 'চলমান',
        progress: 25,
        description: '',
        descriptionBn: '',
        image: '',
        volunteersNeeded: 10,
        volunteersEnrolled: 0,
      });
    } else {
      setPortalForm({
        title: '',
        titleBn: '',
        category: 'Community',
        categoryBn: getGalleryCategoryBn('Community'),
        image: '',
        date: new Date().toISOString().split('T')[0],
        visibility: 'public',
      });
    }
  };

  const openPortalEdit = (target: 'news' | 'event' | 'project' | 'gallery', item: any) => {
    if (target === 'news' && !canManageNotices) return;
    if (target === 'event' && !canManageEvents) return;
    if (target === 'project' && !canManageProjects) return;
    if (target === 'gallery' && !canManageGallery) return;
    setPortalModalTarget(target);
    setPortalModalMode('edit');
    setPortalEditingId(item.id);
    setPortalForm({
      ...item,
      visibility: item.visibility || 'public'
    });
  };

  const handlePortalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 1280, 350_000);
      setPortalForm((prev: any) => ({ ...prev, image: compressed }));
    } catch (err) {
      showToast(
        formatFileUploadError(err, t, 'Could not process this image file.', 'ছবিটি প্রসেস করা যায়নি।'),
        'warning'
      );
    } finally {
      inputEl.value = '';
    }
  };

  const handlePortalPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const pdfAttachment = await readPdfAsDataUrl(file);
      setPortalForm((prev: any) => ({ ...prev, pdfAttachment }));
    } catch (err) {
      showToast(
        formatFileUploadError(
          err,
          t,
          'PDF must be 500 KB or smaller for cloud storage.',
          'ক্লাউড স্টোরেজের জন্য PDF ফাইল ৫০০ KB বা তার কম হতে হবে।'
        ),
        'warning'
      );
    } finally {
      inputEl.value = '';
    }
  };

  const handlePortalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (portalModalTarget === 'news') {
      if (!canManageNotices) return;
      if (portalModalMode === 'create') {
        addNewsItem(portalForm);
      } else if (portalEditingId) {
        updateNewsItem(portalEditingId, portalForm);
      }
    } else if (portalModalTarget === 'event') {
      if (!canManageEvents) return;
      if (portalModalMode === 'create') {
        addEvent(portalForm);
      } else if (portalEditingId) {
        updateEvent(portalEditingId, portalForm);
      }
    } else if (portalModalTarget === 'project') {
      if (!canManageProjects) return;
      if (portalModalMode === 'create') {
        addProject(portalForm);
      } else if (portalEditingId) {
        updateProject(portalEditingId, portalForm);
      }
    } else if (portalModalTarget === 'gallery') {
      if (!canManageGallery) return;
      if (!portalForm.image) {
        showToast(t('Please upload a photo first.', 'অনুগ্রহ করে আগে একটি ছবি আপলোড করুন।'), 'warning');
        return;
      }
      if (portalModalMode === 'create') {
        addGalleryItem(portalForm);
      } else if (portalEditingId) {
        updateGalleryItem(portalEditingId, portalForm);
      }
    }
    setPortalModalMode(null);
    setPortalModalTarget(null);
    setPortalEditingId(null);
  };

  // Filter directory & compute status counts
  const filteredMembers = filterMembersDirectory(members, {
    search: directorySearch,
    bloodGroup: bloodFilter,
    village: villageFilter,
    status: statusFilter,
  });
  const memberStatusSummary = summarizeMemberStatuses(members);

  // Filter notices (null-safe bilingual search + audience)
  const noticeQ = safeLower(noticeSearch).trim();
  const filteredNotices = news.filter(n => {
    const matchesSearch =
      !noticeQ ||
      safeLower(n.title).includes(noticeQ) ||
      safeLower(n.titleBn).includes(noticeQ) ||
      safeLower(n.summary).includes(noticeQ) ||
      safeLower(n.summaryBn).includes(noticeQ) ||
      safeLower(n.content).includes(noticeQ) ||
      safeLower(n.contentBn).includes(noticeQ) ||
      safeLower(n.category).includes(noticeQ) ||
      safeLower(n.categoryBn).includes(noticeQ);

    const matchesAudience =
      noticeAudienceFilter === 'All' ||
      (noticeAudienceFilter === 'members_only' && n.visibility === 'members_only') ||
      (noticeAudienceFilter === 'public' && n.visibility !== 'members_only');

    return matchesSearch && matchesAudience;
  });

  return (
    <div className="portal-permission-theme max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8 transition-colors">
      
      {/* 1. Top Bar with Welcome & Member Notification Center (Permission Panel Theme) */}
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        
        {/* Welcome message & member info */}
        <div className="lg:col-span-7 p-5 sm:p-6 bg-gradient-to-br from-slate-900 via-purple-950/90 to-emerald-950 text-white rounded-3xl border border-purple-500/30 shadow-xl space-y-3.5 min-w-0 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 bg-purple-500/20 border border-purple-300/30 rounded-full text-[11px] font-bold text-purple-200 uppercase tracking-wider">
                <img src={logoImg} alt="Salmikkhang Logo" className="w-5 h-5 rounded-full object-contain shrink-0" />
                <span>{t('SALMIKKHANG MEMBER PORTAL', 'সালমিকখাং সদস্য প্যানেল')}</span>
              </span>
              <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
                {/* Phone Background Alerts Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    if (deviceAlertsEnabled && deviceNotificationPermission === 'granted') {
                      disableDeviceAlerts();
                    } else {
                      void enableDeviceAlerts();
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    deviceAlertsEnabled && deviceNotificationPermission === 'granted'
                      ? 'bg-[#c988d6] border-purple-300/60 text-slate-950'
                      : 'bg-white/10 border-white/20 text-purple-100 hover:bg-white/20'
                  }`}
                >
                  {deviceAlertsEnabled && deviceNotificationPermission === 'granted'
                    ? t('Phone Alerts On', 'অ্যালার্ট চালু')
                    : t('Enable Phone Alerts', 'ফোন অ্যালার্ট')}
                </button>

                {/* Notification Bell Button */}
                <button
                  type="button"
                  onClick={() => setNotificationOpen(prev => !prev)}
                  className={`relative p-2 rounded-xl border transition-colors ${
                    notificationOpen
                      ? 'bg-[#c988d6] border-purple-200 text-slate-950'
                      : 'bg-white/10 border-white/20 text-purple-100 hover:bg-white/20'
                  }`}
                  title={t('Member Notifications & PDF Circulars', 'সদস্য নোটিফিকেশন ও পরিপত্র')}
                  aria-label="Member Notifications"
                  aria-expanded={notificationOpen}
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifsCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-sm ring-2 ring-slate-950">
                      {unreadNotifsCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentView('website')}
                  className="text-xs font-semibold text-purple-200 hover:text-white underline whitespace-nowrap"
                >
                  ← {t('Public Website', 'মূল ওয়েবসাইট')}
                </button>
                <button
                  type="button"
                  onClick={logoutMember}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-xs font-bold text-rose-200 whitespace-nowrap transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('Logout', 'লগআউট')}</span>
                </button>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {t('Welcome back,', 'স্বাগতম,')} <span className="text-[#d79ae4]">{currentMember.name}</span>
            </h1>

            <p className="text-slate-200/90 text-xs sm:text-sm leading-relaxed">
              {t(
                'Stay connected with Gaira & Jolchotro youth activities, read official PDF circulars, RSVP for drives, and engage in discussions.',
                'গাইরা ও জলছত্রের তরুণদের সাথে যুক্ত থাকুন, অফিসিয়াল PDF পরিপত্র পড়ুন, অনুষ্ঠানে অংশ নিন এবং মতবিনিময়ে যুক্ত থাকুন।'
              )}
            </p>
          </div>

          {previewMemberId && (
            <div className="inline-flex items-center gap-2 p-2.5 bg-white/10 rounded-2xl border border-purple-300/30 text-xs self-start">
              <button
                type="button"
                onClick={resetPreviewMember}
                className="px-3 py-1 rounded-lg font-bold bg-[#c988d6] text-slate-950 hover:brightness-105 transition-all"
              >
                {t('Exit Preview', 'প্রিভিউ বন্ধ')}
              </button>
            </div>
          )}
        </div>

        {/* Digital Membership ID Card (Permission Panel Theme + Direct 1-Click Photo Upload) */}
        <div className="lg:col-span-5">
          <div className="h-full bg-gradient-to-br from-slate-900 via-purple-950/95 to-emerald-950 text-white rounded-3xl p-6 shadow-xl border border-purple-500/35 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute right-[-20px] bottom-[-20px] opacity-10 pointer-events-none text-purple-200">
              <Shield className="w-56 h-56" />
            </div>

            <div>
              <div className="flex items-center justify-between pb-4 border-b border-white/15">
                <div className="flex items-center gap-2">
                  <img
                    src={logoImg}
                    alt="Salmikkhang Logo"
                    className="w-8 h-8 rounded-full object-contain ring-1 ring-purple-300/40 shrink-0"
                  />
                  <div className="font-extrabold text-xs tracking-wider uppercase text-purple-200">
                    Salmikkhang Youth Council
                  </div>
                </div>
                <span className="text-[10px] font-mono uppercase bg-purple-500/25 border border-purple-300/30 px-2.5 py-0.5 rounded-lg text-purple-100">
                  {currentMember.memberNo}
                </span>
              </div>

              <div className="pt-4 flex items-center gap-4">
                <label
                  className="relative w-16 h-16 rounded-2xl bg-white/10 border border-purple-300/35 flex items-center justify-center text-2xl font-black shrink-0 overflow-hidden cursor-pointer group hover:border-[#c988d6] transition-all"
                  title={t('Click to upload or change profile photo', 'প্রোফাইল ছবি আপলোড বা পরিবর্তন করতে ক্লিক করুন')}
                >
                  {currentMember.avatar ? (
                    <img src={currentMember.avatar} alt={currentMember.name} className="w-full h-full object-cover" />
                  ) : (
                    currentMember.name?.[0] || 'M'
                  )}
                  <span className="absolute inset-0 bg-slate-950/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    {avatarUploading ? (
                      <Loader2 className="w-5 h-5 text-[#d79ae4] animate-spin" />
                    ) : (
                      <Camera className="w-5 h-5 text-white" />
                    )}
                  </span>
                  <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#c988d6] text-slate-950 flex items-center justify-center shadow-md ring-2 ring-slate-950/80">
                    {avatarUploading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Camera className="w-3 h-3" />
                    )}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={avatarUploading}
                    onChange={handleProfileAvatarUpload}
                    className="sr-only"
                  />
                </label>

                <div className="space-y-0.5 min-w-0">
                  <h3 className="text-lg font-black tracking-tight text-white truncate">{currentMember.name}</h3>
                  <div className="text-xs text-[#d79ae4] font-bold">{currentMember.role}</div>
                  <div className="text-[11px] text-slate-200/85 flex items-center gap-2 flex-wrap">
                    <span>📍 {currentMember.village}, Madhupur</span>
                    <span>🩸 {currentMember.bloodGroup}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-white/15 flex items-center justify-between gap-2 text-[11px] text-purple-200/90">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-slate-300">{t('Status:', 'অবস্থা:')}</span>
                <MemberStatusBadge status={currentMember.status} t={t} variant="onDark" />
              </div>
              <button
                type="button"
                onClick={() => setIsEditingProfile(!isEditingProfile)}
                className="text-xs font-bold text-[#d79ae4] hover:text-white flex items-center gap-1 shrink-0 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isEditingProfile ? t('Close Editor', 'বন্ধ করুন') : t('Edit My Details', 'তথ্য এডিট')}</span>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* NOTIFICATION CENTER TRAY (Portaled to body & anchored top-right so it never gets stuck in the middle) */}
      {notificationOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[80] bg-slate-950/45 backdrop-blur-[2px]"
          onClick={() => setNotificationOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t('Member Notifications & PDF Circulars', 'সদস্য নোটিফিকেশন ও পরিপত্র')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed top-16 sm:top-20 right-3 left-3 sm:left-auto sm:right-6 sm:w-[430px] max-h-[calc(100dvh-5rem)] sm:max-h-[calc(100dvh-6rem)] flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-purple-500/35 bg-white dark:bg-slate-950 text-slate-950 dark:text-slate-100 animate-in fade-in slide-in-from-top-2"
          >
            {/* Sticky Permission-Themed Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-purple-950/95 to-emerald-950 text-white border-b border-purple-500/30 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={logoImg}
                  alt="Salmikkhang Logo"
                  className="w-9 h-9 rounded-full object-contain bg-emerald-950/90 p-0.5 ring-1 ring-purple-300/40 shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-extrabold text-sm text-white truncate">
                    {t('Notifications & Circulars', 'নোটিফিকেশন ও পরিপত্র')}
                  </h3>
                  <p className="text-[10px] text-purple-200/85">
                    {unreadNotifsCount > 0
                      ? t(`${unreadNotifsCount} unread update(s)`, `${unreadNotifsCount}টি অপঠিত নোটিফিকেশন`)
                      : t('All caught up', 'সব নোটিফিকেশন পড়া হয়েছে')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotificationOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 transition-colors shrink-0"
                aria-label={t('Close notifications', 'নোটিফিকেশন বন্ধ করুন')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Enable / Pause Phone Background Alerts Control inside Tray */}
            <div className="px-4 py-3 bg-emerald-50/75 dark:bg-emerald-950/35 border-b border-emerald-200/70 dark:border-emerald-500/20 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (deviceAlertsEnabled && deviceNotificationPermission === 'granted') {
                    disableDeviceAlerts();
                  } else {
                    void enableDeviceAlerts();
                  }
                }}
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer border ${
                  deviceAlertsEnabled && deviceNotificationPermission === 'granted'
                    ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-950 dark:text-emerald-100 border-emerald-400/60 dark:border-emerald-500/40'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white border-transparent'
                }`}
              >
                <Bell className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {deviceAlertsEnabled && deviceNotificationPermission === 'granted'
                    ? t('Phone Background Alerts Active (Tap to Pause)', 'ফোন ব্যাকগ্রাউন্ড নোটিফিকেশন চালু আছে')
                    : t('Enable Phone Background Alerts', 'ফোন ব্যাকগ্রাউন্ড নোটিফিকেশন চালু করুন')}
                </span>
              </button>
            </div>

            {/* Quick Action Bar */}
            {notifications.length > 0 && (
              <div className="px-4 py-2.5 bg-purple-50/70 dark:bg-slate-900/90 border-b border-purple-200/60 dark:border-purple-500/20 flex items-center justify-between gap-2 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationOpen(false);
                    setActiveTab('notices');
                  }}
                  className="font-bold text-purple-800 dark:text-[#d79ae4] hover:underline"
                >
                  {t('Open Notice Board →', 'নোটিশ বোর্ডে যান →')}
                </button>
                <div className="flex items-center gap-3">
                  {unreadNotifsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        notifications.filter(n => !n.read).forEach(n => markNotificationAsRead(n.id));
                      }}
                      className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{t('Mark all read', 'সব পঠিত')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearAllNotifications}
                    className="font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                  >
                    {t('Clear all', 'সব মুছুন')}
                  </button>
                </div>
              </div>
            )}

            {/* Scrollable Notifications List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50/70 dark:bg-slate-950">
              {notifications.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Bell className="w-8 h-8 text-purple-400/60 mx-auto" />
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    {t('No notifications yet.', 'কোনো নতুন নোটিফিকেশন নেই।')}
                  </p>
                </div>
              ) : (
                notifications.map(n => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-2xl border transition-all space-y-2 text-xs ${
                      !n.read
                        ? 'bg-purple-50/80 dark:bg-purple-950/35 border-purple-300/70 dark:border-purple-500/40 shadow-xs'
                        : 'bg-white dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800 opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <img
                          src={logoImg}
                          alt="Salmikkhang"
                          className="w-8 h-8 rounded-full object-contain bg-emerald-950/10 dark:bg-emerald-950/80 p-0.5 ring-1 ring-purple-400/30 shrink-0 mt-0.5"
                        />
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-bold text-xs sm:text-sm text-slate-950 dark:text-slate-100 flex items-center gap-1.5">
                            {!n.read && <span className="w-2 h-2 rounded-full bg-[#c988d6] shrink-0" />}
                            <span className="leading-snug">{t(n.title, n.titleBn)}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">{n.date} · {n.type.toUpperCase()}</div>
                        </div>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationAsRead(n.id)}
                          className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/60 text-[10px] font-bold text-purple-800 dark:text-purple-200 hover:brightness-105 shrink-0"
                        >
                          {t('Mark read', 'পঠিত')}
                        </button>
                      )}
                    </div>

                    <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">{t(n.message, n.messageBn)}</p>

                    {/* PDF Attachment in notification */}
                    {n.pdfAttachment && (
                      <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-rose-200 dark:border-rose-900/70 flex items-center justify-between gap-3 mt-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                          <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                            {n.pdfAttachment.fileName}
                          </span>
                        </div>
                        <a
                          href={n.pdfAttachment.dataUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] rounded-lg shrink-0 flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{t('Open PDF', 'PDF খুলুন')}</span>
                        </a>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Edit Profile Form Popup (Inline) */}
      {isEditingProfile && (
        <div className="glass-card p-6 rounded-3xl border border-purple-400/35 dark:border-purple-500/35 space-y-4">
          <h3 className="font-extrabold text-sm text-slate-950 dark:text-slate-100">
            {t('Update Your Contact & Community Profile', 'আপনার যোগাযোগের তথ্য সম্পাদনা')}
          </h3>

          {/* Profile Photo Upload & Preview */}
          <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-500/30">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-900 via-purple-950 to-emerald-950 text-white flex items-center justify-center text-xl font-black shrink-0 overflow-hidden border border-purple-400/40 shadow-inner">
              {editAvatar ? (
                <img src={editAvatar} alt={currentMember.name} className="w-full h-full object-cover" />
              ) : (
                currentMember.name?.[0] || 'M'
              )}
            </div>
            <div className="flex-1 min-w-[200px] space-y-1.5">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {t('Profile Photo', 'প্রোফাইল ছবি')}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#c988d6] hover:brightness-105 text-slate-950 font-extrabold text-xs rounded-xl cursor-pointer transition-all shadow-sm ${avatarUploading ? 'opacity-60 pointer-events-none' : ''}`}>
                  {avatarUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {avatarUploading
                      ? t('Uploading...', 'আপলোড হচ্ছে...')
                      : editAvatar
                      ? t('Change Photo', 'ছবি পরিবর্তন করুন')
                      : t('Upload Photo', 'ছবি আপলোড করুন')}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={avatarUploading}
                    onChange={handleProfileAvatarUpload}
                    className="sr-only"
                  />
                </label>
                {editAvatar && (
                  <button
                    type="button"
                    disabled={avatarUploading}
                    onClick={handleRemoveAvatar}
                    className="px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900/50 transition-colors"
                  >
                    {t('Remove Photo', 'ছবি মুছুন')}
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {t('Select any photo from your device — it compresses and saves automatically.', 'ডিভাইস থেকে যেকোনো ছবি নির্বাচন করুন — এটি স্বয়ংক্রিয়ভাবে কম্প্রেস হয়ে সাথে সাথেই সংরক্ষিত হবে।')}
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t('Phone', 'মোবাইল নম্বর')}
              </label>
              <input
                type="tel"
                value={editPhone}
                onChange={e => setEditPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t('Village', 'গ্রাম / এলাকা')}
              </label>
              <input
                type="text"
                value={editVillage}
                onChange={e => setEditVillage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t('Blood Group', 'রক্তের গ্রুপ')}
              </label>
              <select
                value={editBlood}
                onChange={e => setEditBlood(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 font-bold"
              >
                {!['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].includes(editBlood) && editBlood && (
                  <option value={editBlood}>{editBlood}</option>
                )}
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 text-xs mb-1">
              {t('Personal Bio', 'নিজের পরিচিতি')}
            </label>
            <textarea
              rows={2}
              value={editBio}
              onChange={e => setEditBio(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditPhone(currentMember?.phone || '');
                setEditVillage(currentMember?.village || '');
                setEditBlood(currentMember?.bloodGroup || '');
                setEditBio(currentMember?.bio || '');
                setEditAvatar(currentMember?.avatar || '');
                setIsEditingProfile(false);
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              {t('Cancel', 'বাতিল')}
            </button>
            <button
              type="button"
              onClick={handleSaveProfile}
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              {t('Save Changes', 'সংরক্ষণ করুন')}
            </button>
          </div>
        </div>
      )}

      {/* 2. Left Sidebar + Right Content Workspace (matching Admin Panel) */}
      <div className="grid md:grid-cols-12 gap-5 lg:gap-8 pt-1 sm:pt-2 items-start">
        
        {/* Sidebar Nav (Left vertical list) */}
        <aside className="md:col-span-4 lg:col-span-3 min-w-0 glass-surface sidebar-solid-dark p-3 rounded-3xl border border-white/30 dark:border-white/10 shadow-lg backdrop-blur-2xl h-fit">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-400 px-3 py-1.5">
            {t('MEMBER PORTAL MENU', 'সদস্য পোর্টাল মেনু')}
          </div>

          <div className="flex flex-col space-y-1">
            {[
              { id: 'wall', labelEn: 'Discussion Forum', labelBn: 'কমিউনিটি ফোরাম', icon: MessageSquare, count: discussions.length },
              ...(canAccessDataCollectorTab
                ? [{ id: 'residents', labelEn: 'Village Public Records (Census)', labelBn: 'গ্রামবাসী ও নাগরিক তথ্য', icon: Home, count: villageResidents.length }]
                : []),
              { id: 'fund', labelEn: 'Treasury & Cash Book', labelBn: 'তহবিল ও ক্যাশ বুক', icon: DollarSign, count: funds.length },
              { id: 'roles', labelEn: 'Organization Structure & Roles', labelBn: 'পদবি ও দায়িত্ব বণ্টন', icon: Award },
              { id: 'directory', labelEn: 'Member Directory & Blood Donors', labelBn: 'সদস্য তালিকা ও রক্তদাতা', icon: Users, count: members.length },
              { id: 'notices', labelEn: 'Notice Board & PDF Circulars', labelBn: 'অফিসিয়াল নোটিশ ও PDF', icon: FileText, count: news.length },
              { id: 'events', labelEn: 'Events & RSVP', labelBn: 'ইভেন্ট ও ক্যালেন্ডার', icon: Calendar, count: events.length },
              {
                id: 'eventRecords',
                labelEn: canAuditEventRecords ? 'Event Records & Attendance' : 'My Event Records',
                labelBn: canAuditEventRecords ? 'ইভেন্ট রেকর্ড ও উপস্থিতি' : 'আমার ইভেন্ট রেকর্ড',
                icon: ClipboardCheck,
                count: visibleEventRecordsCount,
              },
              ...(canManageProjects
                ? [{ id: 'projects', labelEn: 'Village Projects Manager', labelBn: 'প্রকল্প ও উন্নয়ন কাজ', icon: Layers, count: projects.length }]
                : []),
              ...(canManageGallery
                ? [{ id: 'gallery', labelEn: 'Photo Gallery Manager', labelBn: 'ফটো গ্যালারি ব্যবস্থাপনা', icon: ImageIcon, count: gallery.length }]
                : []),
            ].map(tab => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                    active
                      ? 'bg-[#c988d6] text-slate-950 shadow-md font-extrabold border border-purple-300/60'
                      : 'text-slate-950 dark:text-slate-200 hover:bg-purple-500/10 dark:hover:bg-purple-500/15 hover:text-purple-900 dark:hover:text-[#d79ae4]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t(tab.labelEn, tab.labelBn)}</span>
                  </div>
                  {tab.count !== undefined && (
                    <span className={`text-[10px] shrink-0 px-1.5 py-0.5 rounded-full ${active ? 'bg-slate-950/80 text-purple-200 font-bold' : 'text-slate-700 dark:text-slate-400'}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* 3. Tab Contents */}
        <div key={activeTab} className="md:col-span-8 lg:col-span-9 min-w-0 space-y-6 tab-enter">

      {/* TAB A: Youth Discussion Wall */}
      {activeTab === 'wall' && (
        <DiscussionForum onNavigateToDirectory={() => setActiveTab('directory')} />
      )}

      {/* TAB B: Notice Board & PDF Circulars */}
      {activeTab === 'notices' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                {t('Official Notice Board & Circulars', 'অফিসিয়াল নোটিশ ও পরিপত্র')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('Browse public bulletins and exclusive members-only council circulars.', 'সার্বজনীন ঘোষণা ও শুধুমাত্র সদস্যদের জন্য অভ্যন্তরীণ পরিপত্র।')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canManageNotices && (
                <button
                  onClick={() => openPortalCreate('news')}
                  className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('Upload Notice / PDF', 'নোটিশ / PDF আপলোড')}</span>
                </button>
              )}

              {/* Audience Filter Pills */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold w-full sm:w-auto">
                <button
                  onClick={() => setNoticeAudienceFilter('All')}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl transition-all ${
                    noticeAudienceFilter === 'All'
                      ? 'bg-emerald-600 text-white font-bold shadow-sm'
                      : 'text-slate-800 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/5'
                  }`}
                >
                  {t('All', 'সকল')}
                </button>
                <button
                  onClick={() => setNoticeAudienceFilter('members_only')}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    noticeAudienceFilter === 'members_only'
                      ? 'bg-amber-500/80 text-white font-bold shadow-sm'
                      : 'text-slate-800 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/5'
                  }`}
                >
                  <span>🔒</span>
                  <span>{t('Members Only', 'শুধুমাত্র সদস্য')}</span>
                </button>
                <button
                  onClick={() => setNoticeAudienceFilter('public')}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl transition-all ${
                    noticeAudienceFilter === 'public'
                      ? 'bg-blue-600 text-white font-bold shadow-sm'
                      : 'text-slate-800 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/5'
                  }`}
                >
                  {t('Public', 'সার্বজনীন')}
                </button>
              </div>

              {/* Search input */}
              <div className="relative w-full sm:w-auto">
                <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={noticeSearch}
                  onChange={e => setNoticeSearch(e.target.value)}
                  placeholder={t('Search notices...', 'নোটিশ খুঁজুন...')}
                  className="w-full sm:w-auto pl-8 pr-3 py-1.5 text-xs rounded-xl border border-white/30 dark:border-white/10 bg-white/60 dark:bg-slate-900/60 text-slate-950 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 backdrop-blur-md"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {filteredNotices.length === 0 ? (
              <div className="glass-card p-8 rounded-3xl border border-white/40 dark:border-white/10 text-center space-y-2 backdrop-blur-2xl">
                <Bell className="w-8 h-8 text-emerald-700/60 dark:text-emerald-400/60 mx-auto" />
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('No notices match your filter.', 'আপনার খোঁজা অনুযায়ী কোনো নোটিশ পাওয়া যায়নি।')}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t('Official announcements and circulars published by the council will appear here.', 'কমিউনিটি কাউন্সিল থেকে প্রকাশিত নোটিশ ও পরিপত্র এখানে দেখা যাবে।')}
                </p>
              </div>
            ) : filteredNotices.map(item => (
              <div
                key={item.id}
                className="glass-card p-4 sm:p-6 rounded-3xl border border-white/40 dark:border-white/10 shadow-lg space-y-4 hover:border-emerald-500/40 backdrop-blur-2xl transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 rounded-md">
                      {t(item.category, item.categoryBn)}
                    </span>
                    {item.visibility === 'members_only' ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-md flex items-center gap-1">
                        <span>🔒</span>
                        <span>{t('Members Only (Private)', 'শুধুমাত্র সদস্য (অভ্যন্তরীণ)')}</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-900 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-md">
                        {t('Public Notice', 'সার্বজনীন')}
                      </span>
                    )}
                    <span className="text-xs text-slate-700 dark:text-slate-400">{item.date}</span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {canManageNotices && (
                      <button
                        type="button"
                        onClick={() => setPrintingNotice(item)}
                        className="px-2.5 py-1 bg-purple-600/15 dark:bg-purple-500/20 hover:bg-purple-600/25 text-purple-800 dark:text-purple-200 border border-purple-400/30 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        title={t('Print / Save A4 Official Notice PDF', 'A4 অফিসিয়াল নোটিশ PDF প্রিন্ট')}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{t('A4 PDF Print', 'A4 PDF প্রিন্ট')}</span>
                      </button>
                    )}
                    {item.pdfAttachment && (
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                        <FileText className="w-4 h-4 shrink-0" />
                        <span>{t('Official PDF Attached', 'অফিসিয়াল PDF সংযুক্ত')}</span>
                      </span>
                    )}
                    {canManageNotices && (
                      <button
                        onClick={() => openPortalEdit('news', item)}
                        className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-slate-900 dark:text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{t('Edit', 'সম্পাদনা')}</span>
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-lg font-bold text-slate-950 dark:text-slate-100">
                  {t(item.title, item.titleBn)}
                </h3>

                <p className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed">
                  {t(item.summary || item.content, item.summaryBn || item.contentBn)}
                </p>

                {/* PDF ATTACHMENT CARD */}
                {item.pdfAttachment && (
                  <div className="p-3.5 sm:p-4 bg-rose-50/70 dark:bg-rose-950/40 rounded-2xl border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-300 flex items-center justify-center font-bold text-xs shrink-0">
                        PDF
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-950 dark:text-slate-100 truncate">
                          {item.pdfAttachment.fileName}
                        </div>
                        <div className="text-[11px] text-slate-700 dark:text-slate-400">
                          {item.pdfAttachment.fileSize} · {t('Official signed circular', 'কাউন্সিল স্বাক্ষরিত নোটিশ')}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={item.pdfAttachment.dataUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 sm:flex-initial justify-center px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{t('Open / View PDF', 'PDF দেখুন')}</span>
                      </a>
                      <a
                        href={item.pdfAttachment.dataUrl}
                        download={item.pdfAttachment.fileName}
                        className="flex-1 sm:flex-initial justify-center px-3.5 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-950 dark:text-slate-200 font-bold text-xs rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('Download', 'ডাউনলোড')}</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB C: Member Directory & Blood Donor Finder */}
      {activeTab === 'directory' && (
        <div className="space-y-6">
          <div className="glass-surface p-5 rounded-3xl border border-white/30 dark:border-white/10 shadow-lg backdrop-blur-2xl flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {t('Salmikkhang Member Directory', 'সালমিকখাং সদস্য ও রক্তদাতা তালিকা')}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {t('Browse verified youth members, current status, and emergency blood volunteers.', 'যাচাইকৃত সদস্য, বর্তমান অবস্থা এবং জরুরি রক্তদাতাদের তালিকা।')}
                </p>
              </div>

              {/* Quiet tabular status summary */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                <span className="text-emerald-800 dark:text-emerald-400">
                  {memberStatusSummary.active} {t('Active', 'সক্রিয়')}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-amber-800 dark:text-amber-300">
                  {memberStatusSummary.onLeave} {t('On-Leave', 'ছুটিতে')}
                </span>
                {memberStatusSummary.inactive > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {memberStatusSummary.inactive} {t('Inactive', 'নিষ্ক্রিয়')}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-2 w-full">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={directorySearch}
                  onChange={e => setDirectorySearch(e.target.value)}
                  placeholder={t('Search name, role, village, status...', 'নাম, পদবি, গ্রাম বা অবস্থা খুঁজুন...')}
                  aria-label={t('Search members', 'সদস্য খুঁজুন')}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-white/30 dark:border-white/10 bg-white/60 dark:bg-slate-900/60 text-slate-950 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 backdrop-blur-md"
                />
              </div>

              {/* Status filter */}
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as 'All' | MemberStatus)}
                aria-label={t('Filter by member status', 'সদস্যের অবস্থা অনুযায়ী ফিল্টার')}
                className="flex-1 sm:flex-initial min-w-0 px-3 py-2 text-xs font-semibold rounded-xl border border-white/30 dark:border-white/10 bg-white/60 dark:bg-slate-900/60 text-slate-950 dark:text-slate-300 backdrop-blur-md"
              >
                <option value="All">{t('All Statuses', 'সকল অবস্থা')}</option>
                {MEMBER_STATUS_OPTIONS.map(st => {
                  const meta = getMemberStatusMeta(st);
                  return (
                    <option key={st} value={st}>
                      {t(meta.labelEn, meta.labelBn)}
                    </option>
                  );
                })}
              </select>

              {/* Blood group selector */}
              <select
                value={bloodFilter}
                onChange={e => setBloodFilter(e.target.value)}
                aria-label={t('Filter by blood group', 'রক্তের গ্রুপ অনুযায়ী ফিল্টার')}
                className="flex-1 sm:flex-initial min-w-0 px-3 py-2 text-xs font-semibold rounded-xl border border-white/30 dark:border-white/10 bg-white/60 dark:bg-slate-900/60 text-slate-950 dark:text-slate-300 backdrop-blur-md"
              >
                <option value="All">{t('All Blood Groups', 'সকল রক্তের গ্রুপ')}</option>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(b => (
                  <option key={b} value={b}>{b} Blood</option>
                ))}
              </select>

              {/* Village selector */}
              <select
                value={villageFilter}
                onChange={e => setVillageFilter(e.target.value)}
                aria-label={t('Filter by village', 'গ্রাম অনুযায়ী ফিল্টার')}
                className="flex-1 sm:flex-initial min-w-0 px-3 py-2 text-xs font-semibold rounded-xl border border-white/30 dark:border-white/10 bg-white/60 dark:bg-slate-900/60 text-slate-950 dark:text-slate-300 backdrop-blur-md"
              >
                <option value="All">{t('All Villages', 'সকল গ্রাম')}</option>
                <option value="Gaira">Gaira (গাইরা)</option>
                <option value="Jolchotro">Jolchotro (জলছত্র)</option>
                <option value="Madhupur">Madhupur (মধুপুর)</option>
              </select>
            </div>
          </div>

          {/* Members Card Grid */}
          {filteredMembers.length === 0 ? (
            <div className="glass-card p-8 rounded-3xl border border-white/40 dark:border-white/10 text-center space-y-3">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {t('No members match the selected filters.', 'নির্বাচিত ফিল্টার অনুযায়ী কোনো সদস্য পাওয়া যায়নি।')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDirectorySearch('');
                  setStatusFilter('All');
                  setBloodFilter('All');
                  setVillageFilter('All');
                }}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
              >
                {t('Reset Filters', 'ফিল্টার রিসেট করুন')}
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredMembers.map(member => (
                <div
                  key={member.id}
                  data-testid="member-directory-card"
                  className={`glass-card p-5 rounded-3xl border shadow-[0_8px_32px_0_rgba(0,0,0,0.25)] hover:border-emerald-500/40 space-y-4 backdrop-blur-2xl transition-all ${
                    member.status === 'Inactive'
                      ? 'border-slate-300/60 dark:border-slate-700/60 opacity-90'
                      : 'border-white/40 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-950/80 dark:bg-emerald-950/80 border border-emerald-500/20 text-emerald-400 font-extrabold flex items-center justify-center text-lg overflow-hidden shrink-0 shadow-inner">
                        {member.avatar ? (
                          <img src={member.avatar} alt={member.name} className="w-full h-full object-cover" />
                        ) : (
                          member.name?.[0] || 'M'
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-950 dark:text-slate-100 tracking-tight leading-tight truncate">
                          {member.name}
                        </div>
                        <div className="text-xs text-emerald-900 dark:text-emerald-400 font-semibold mt-0.5 truncate">
                          {member.role}
                        </div>
                        <div className="text-[11px] text-slate-700 dark:text-slate-400 font-mono mt-0.5">
                          {member.memberNo}
                        </div>
                      </div>
                    </div>

                    {/* Top-right Scannable Status & Blood Group Cluster */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <MemberStatusBadge status={member.status} t={t} size="sm" />
                      <div className="px-2.5 py-0.5 rounded-lg bg-rose-950/75 border border-rose-500/30 text-rose-200 font-black text-[11px] flex items-center gap-1 shadow-inner whitespace-nowrap">
                        <Droplet className="w-3 h-3 fill-rose-500 text-rose-500 shrink-0" aria-hidden="true" />
                        <span>{member.bloodGroup}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-800 dark:text-slate-300 pt-1">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400/80 shrink-0" />
                      <span>{member.village}, Madhupur</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400/80 shrink-0" />
                      <span className="font-mono">
                        {member.phone || t('Private (Owner/Admin only)', 'গোপনীয় (শুধু অ্যাডমিন/নিজ)')}
                      </span>
                    </div>
                    {(member.email || member.ownerEmail) && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400/80 shrink-0" />
                        <span className="truncate">{member.email || member.ownerEmail}</span>
                      </div>
                    )}
                  </div>

                  {member.skills && member.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/20 dark:border-white/10">
                      {member.skills.map((skill, i) => (
                        <span
                          key={i}
                          className="text-xs font-medium px-3 py-1 bg-slate-100/80 dark:bg-[#131f33]/85 border border-slate-200/60 dark:border-white/5 text-slate-900 dark:text-slate-300 rounded-xl"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB D: Events & Participation */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="glass-surface p-5 rounded-3xl border border-white/30 dark:border-white/10 shadow-lg backdrop-blur-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-950 dark:text-slate-100">
                {t('Community Events & Your Participation', 'কমিউনিটি ইভেন্ট ও অংশগ্রহণ')}
              </h2>
              <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                {t('RSVP for upcoming drives or meetings. Members-only events are marked with a lock.', 'আসন্ন অনুষ্ঠানসমূহে অংশগ্রহণের নিশ্চয়তা দিন। সদস্যদের বিশেষ ইভেন্টগুলোতে অংশগ্রহণ করুন।')}
              </p>
            </div>
            {canManageEvents && (
              <button
                onClick={() => openPortalCreate('event')}
                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm shrink-0 self-start sm:self-auto transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>{t('Upload / Add Event', 'ইভেন্ট আপলোড / যোগ')}</span>
              </button>
            )}
          </div>

          {events.length === 0 ? (
            <div className="glass-card p-8 rounded-3xl border border-white/40 dark:border-white/10 text-center space-y-2 backdrop-blur-2xl">
              <Calendar className="w-8 h-8 text-emerald-700/60 dark:text-emerald-400/60 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {t('No upcoming community events scheduled yet.', 'এখনো কোনো আসন্ন কমিউনিটি ইভেন্ট নির্ধারিত হয়নি।')}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t('Check back soon for meetings, drives, and village events.', 'সভা, বৃক্ষরোপণ ও গ্রামের অন্যান্য অনুষ্ঠানের জন্য শীঘ্রই আবার দেখুন।')}
              </p>
            </div>
          ) : (
          <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
            {events.map(ev => {
              const rsvpList = Array.isArray(ev.rsvps) ? ev.rsvps : [];
              const isRsvpd = rsvpList.includes(currentMember.name);
              return (
                <div
                  key={ev.id}
                  className="glass-card rounded-3xl border border-white/40 dark:border-white/10 p-4 sm:p-6 shadow-lg flex flex-col justify-between space-y-4 backdrop-blur-2xl hover:border-emerald-500/40 transition-all"
                >
                  <div className="space-y-3">
                    {ev.image && (
                      <div className="h-36 rounded-2xl overflow-hidden border border-white/30 dark:border-white/10">
                        <img src={ev.image} alt={ev.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 rounded-md">
                          {t(ev.category, ev.categoryBn)}
                        </span>
                        {ev.visibility === 'members_only' ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-md flex items-center gap-1">
                            <span>🔒</span>
                            <span>{t('Members Only', 'শুধুমাত্র সদস্য')}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-400 rounded-md">
                            {t('Public Event', 'সার্বজনীন')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-400">
                          {ev.date}
                        </span>
                        {canManageEvents && (
                          <button
                            onClick={() => openPortalEdit('event', ev)}
                            className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-slate-900 dark:text-slate-200 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>{t('Edit', 'এডিট')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="font-bold text-base sm:text-lg text-slate-950 dark:text-slate-100">
                      {t(ev.title, ev.titleBn)}
                    </h3>

                    <p className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed">
                      {t(ev.description, ev.descriptionBn)}
                    </p>

                    <div className="space-y-1 text-xs text-slate-800 dark:text-slate-400 pt-1">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                        <span>{t(ev.location, ev.locationBn)}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                        <span>{rsvpList.length} {t('members attending', 'সদস্য অংশ নিচ্ছেন')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-400">
                      {isRsvpd ? (
                        <span className="text-emerald-900 dark:text-emerald-400 font-bold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>{t('You are attending', 'আপনি অংশ নিচ্ছেন')}</span>
                        </span>
                      ) : (
                        t('Not yet registered', 'এখনো নিশ্চিত করেননি')
                      )}
                    </span>
                    <button
                      onClick={() => toggleEventRsvp(ev.id, currentMember.name)}
                      className={`w-full sm:w-auto px-4 py-2 text-xs font-bold rounded-xl transition-colors ${
                        isRsvpd
                          ? 'bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-400 hover:bg-rose-100'
                          : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      }`}
                    >
                      {isRsvpd ? t('Cancel Attendance', 'অংশগ্রহণ বাতিল') : t('Confirm RSVP', 'অংশগ্রহণ নিশ্চিত করুন')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* TAB: Event Records & Attendance (Self-only for regular members; full manager for Admin/authorized roles) */}
      {activeTab === 'eventRecords' && (
        <EventRecordsManager isAdmin={isAdminLoggedIn && !previewMemberId} />
      )}

      {/* TAB: Village Public Records (Visible to Admin, President (read-only) & authorized collectors) */}
      {activeTab === 'residents' && canAccessDataCollectorTab && (
        <VillageResidentsManager isAdmin={isAdminLoggedIn && !previewMemberId} />
      )}

      {/* TAB: Treasury & Cash Book (Add/Edit/Delete by authorized cashiers/delegated members & Admin) */}
      {activeTab === 'fund' && (
        <TreasuryFundsManager isAdmin={isAdminLoggedIn && !previewMemberId} />
      )}

      {/* TAB: Village Projects Manager (Visible when role or member has Projects permission) */}
      {activeTab === 'projects' && canManageProjects && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                {t('Village Projects Workspace', 'প্রকল্প ও উন্নয়ন ব্যবস্থাপনা')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('Create community initiatives and update live project progress.', 'কমিউনিটির প্রকল্প যুক্ত করুন এবং অগ্রগতি হালনাগাদ করুন।')}
              </p>
            </div>
            <button
              onClick={() => openPortalCreate('project')}
              className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Add Project', 'নতুন প্রকল্প যোগ করুন')}</span>
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {projects.length === 0 ? (
              <div className="sm:col-span-2 glass-card p-8 rounded-3xl border border-white/40 dark:border-white/10 text-center text-xs text-slate-600 dark:text-slate-400">
                {t('No projects recorded yet. Click "Add Project" to create the first one.', 'এখনো কোনো প্রকল্প যুক্ত করা হয়নি। শুরু করতে "নতুন প্রকল্প যোগ করুন"-এ ক্লিক করুন।')}
              </div>
            ) : projects.map(proj => (
              <div key={proj.id} className="glass-card p-4 sm:p-5 rounded-3xl border border-white/40 dark:border-white/10 shadow-md space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      {proj.status} · {proj.progress}%
                    </span>
                    <h3 className="font-bold text-base text-slate-950 dark:text-slate-100 mt-1.5">
                      {t(proj.title, proj.titleBn)}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openPortalEdit('project', proj)}
                      className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-slate-800 dark:text-slate-200 rounded-lg"
                      title={t('Edit Project', 'প্রকল্প সম্পাদনা')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteProject(proj.id)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                      title={t('Delete Project', 'প্রকল্প মুছুন')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                  {t(proj.description, proj.descriptionBn)}
                </p>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all"
                    style={{ width: `${Math.max(0, Math.min(100, proj.progress || 0))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Photo Gallery Manager (Visible when role or member has Gallery permission) */}
      {activeTab === 'gallery' && canManageGallery && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                {t('Photo Gallery Workspace', 'ফটো গ্যালারি ব্যবস্থাপনা')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('Upload event photos and manage public gallery albums.', 'অনুষ্ঠানের ছবি আপলোড করুন এবং গ্যালারি পরিচালনা করুন।')}
              </p>
            </div>
            <button
              onClick={() => openPortalCreate('gallery')}
              className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Upload Photo', 'ছবি আপলোড করুন')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gallery.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-3 glass-card p-8 rounded-3xl border border-white/40 dark:border-white/10 text-center text-xs text-slate-600 dark:text-slate-400">
                {t('No photos in the gallery yet. Click "Upload Photo" to add one.', 'গ্যালারিতে এখনো কোনো ছবি নেই। নতুন ছবি যুক্ত করতে "ছবি আপলোড করুন"-এ ক্লিক করুন।')}
              </div>
            ) : gallery.map(photo => (
              <div key={photo.id} className="glass-card rounded-3xl border border-white/40 dark:border-white/10 overflow-hidden shadow-md">
                <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <img src={photo.image} alt={photo.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-3.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-slate-950 dark:text-slate-100 truncate">
                      {t(photo.title, photo.titleBn)}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      {t(photo.category, photo.categoryBn)} · {photo.date}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openPortalEdit('gallery', photo)}
                      className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-slate-800 dark:text-slate-200 rounded-lg"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteGalleryItem(photo.id)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Organization Structure & Role Portfolios */}
      {activeTab === 'roles' && (
        <OrganizationStructure isAdmin={false} />
      )}

        </div>
      </div>

      {/* Notice / Event / Project / Gallery Create & Edit Modal for Authorized Officers & Delegated Members */}
      {portalModalMode && portalModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-extrabold text-base text-slate-950 dark:text-slate-100">
                {portalModalMode === 'create' ? t('Upload / Create ', 'নতুন আপলোড: ') : t('Edit ', 'সম্পাদনা: ')}
                {portalModalTarget === 'news'
                  ? t('Official Notice', 'অফিসিয়াল নোটিশ')
                  : portalModalTarget === 'event'
                  ? t('Community Event', 'অনুষ্ঠান / ইভেন্ট')
                  : portalModalTarget === 'project'
                  ? t('Village Project', 'গ্রামের প্রকল্প')
                  : t('Gallery Photo', 'গ্যালারি ছবি')}
              </h3>
              <button
                type="button"
                onClick={() => setPortalModalMode(null)}
                className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePortalSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Title (English) *', 'শিরোনাম (ইংরেজি) *')}
                </label>
                <input
                  type="text"
                  required
                  value={portalForm.title || ''}
                  onChange={e => setPortalForm({ ...portalForm, title: e.target.value })}
                  placeholder={portalModalTarget === 'news' ? 'e.g. Monthly General Meeting Notice' : 'e.g. Village Clean-up Drive'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Title (Bangla)', 'শিরোনাম (বাংলা)')}
                </label>
                <input
                  type="text"
                  value={portalForm.titleBn || ''}
                  onChange={e => setPortalForm({ ...portalForm, titleBn: e.target.value })}
                  placeholder={portalModalTarget === 'news' ? 'যেমন: মাসিক সাধারণ সভার নোটিশ' : 'যেমন: পরিচ্ছন্নতা অভিযান'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              {(portalModalTarget === 'news' || portalModalTarget === 'event') && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                    {t('Visibility & Audience *', 'দর্শক ও দৃশ্যমানতা *')}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2.5 transition-all ${
                      portalForm.visibility !== 'members_only'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-300 font-bold ring-1 ring-emerald-500'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      <input
                        type="radio"
                        name="portal_visibility"
                        value="public"
                        checked={portalForm.visibility !== 'members_only'}
                        onChange={() => setPortalForm({ ...portalForm, visibility: 'public' })}
                        className="accent-emerald-600"
                      />
                      <div>
                        <div className="text-xs font-bold">{t('Public', 'সার্বজনীন')}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                          {t('Visible to all visitors', 'সবাই দেখতে পাবে')}
                        </div>
                      </div>
                    </label>

                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2.5 transition-all ${
                      portalForm.visibility === 'members_only'
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-950 dark:text-amber-300 font-bold ring-1 ring-amber-500'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      <input
                        type="radio"
                        name="portal_visibility"
                        value="members_only"
                        checked={portalForm.visibility === 'members_only'}
                        onChange={() => setPortalForm({ ...portalForm, visibility: 'members_only' })}
                        className="accent-amber-600"
                      />
                      <div>
                        <div className="text-xs font-bold flex items-center gap-1">
                          <span>🔒</span>
                          <span>{t('Members Only', 'শুধুমাত্র সদস্য')}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                          {t('Only members can view', 'শুধু সদস্যদের পোর্টালে যাবে')}
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {portalModalTarget === 'news' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Preset', 'ক্যাটাগরি পছন্দ')}
                      </label>
                      <select
                        value={isPresetNewsCategory(portalForm.category) ? portalForm.category : '__custom__'}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === '__custom__') return;
                          setPortalForm({
                            ...portalForm,
                            category: val,
                            categoryBn: getNewsCategoryBn(val)
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                      >
                        {NEWS_CATEGORIES.map(cat => (
                          <option key={cat.value} value={cat.value}>
                            {cat.labelEn} ({cat.labelBn})
                          </option>
                        ))}
                        {!isPresetNewsCategory(portalForm.category) && (
                          <option value="__custom__">
                            {t('Custom Category', 'কাস্টম ক্যাটাগরি')} ({portalForm.category || '...'})
                          </option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Tag (Custom / Editable) *', 'ক্যাটাগরি নাম (কাস্টম / এডিটযোগ্য) *')}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={portalForm.category || ''}
                        onChange={e => setPortalForm({ ...portalForm, category: e.target.value })}
                        placeholder="e.g. Notice, News, Scholarship"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Label (বাংলা)', 'ক্যাটাগরি (বাংলা)')}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={portalForm.categoryBn || ''}
                        onChange={e => setPortalForm({ ...portalForm, categoryBn: e.target.value })}
                        placeholder="যেমন: নোটিশ, সংবাদ, বৃত্তি"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Date', 'তারিখ')}
                      </label>
                      <input
                        type="date"
                        value={portalForm.date || ''}
                        onChange={e => setPortalForm({ ...portalForm, date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-rose-600" />
                        <span>{t('Official PDF Attachment', 'অফিসিয়াল PDF সংযুক্তি')}</span>
                      </label>
                      {portalForm.pdfAttachment && (
                        <button
                          type="button"
                          onClick={() => setPortalForm({ ...portalForm, pdfAttachment: undefined })}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          {t('Remove PDF', 'PDF বাতিল')}
                        </button>
                      )}
                    </div>
                    {portalForm.pdfAttachment ? (
                      <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-2">
                        <div className="truncate font-bold text-xs text-slate-900 dark:text-slate-100">
                          {portalForm.pdfAttachment.fileName} ({portalForm.pdfAttachment.fileSize})
                        </div>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-rose-200 hover:border-rose-400 dark:border-slate-700 bg-rose-50/40 dark:bg-slate-800/40 rounded-xl p-4 text-center cursor-pointer transition-colors block">
                        <input type="file" accept="application/pdf,.pdf" onChange={handlePortalPdfUpload} className="sr-only" />
                        <Upload className="w-5 h-5 text-rose-600 mx-auto mb-1" />
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {t('Click to upload PDF notice (max 500 KB)', 'PDF নোটিশ আপলোড করতে ক্লিক করুন')}
                        </div>
                      </label>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Summary</label>
                    <textarea
                      rows={2}
                      value={portalForm.summary || ''}
                      onChange={e => setPortalForm({ ...portalForm, summary: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Full Content</label>
                    <textarea
                      rows={3}
                      value={portalForm.content || ''}
                      onChange={e => setPortalForm({ ...portalForm, content: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              ) : portalModalTarget === 'event' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Preset', 'ক্যাটাগরি পছন্দ')}
                      </label>
                      <select
                        value={isPresetEventCategory(portalForm.category) ? portalForm.category : '__custom__'}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === '__custom__') return;
                          setPortalForm({
                            ...portalForm,
                            category: val,
                            categoryBn: getEventCategoryBn(val)
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                      >
                        {EVENT_CATEGORIES.map(cat => (
                          <option key={cat.value} value={cat.value}>
                            {cat.labelEn} ({cat.labelBn})
                          </option>
                        ))}
                        {!isPresetEventCategory(portalForm.category) && (
                          <option value="__custom__">
                            {t('Custom Category', 'কাস্টম ক্যাটাগরি')} ({portalForm.category || '...'})
                          </option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Tag (Editable) *', 'ক্যাটাগরি নাম (এডিটযোগ্য) *')}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={portalForm.category || ''}
                        onChange={e => setPortalForm({ ...portalForm, category: e.target.value })}
                        placeholder="e.g. Meeting, Sports, Workshop"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category (বাংলা)', 'ক্যাটাগরি (বাংলা)')}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={portalForm.categoryBn || ''}
                        onChange={e => setPortalForm({ ...portalForm, categoryBn: e.target.value })}
                        placeholder="যেমন: সভা, খেলাধুলা"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Date *</label>
                      <input
                        type="date"
                        required
                        value={portalForm.date || ''}
                        onChange={e => setPortalForm({ ...portalForm, date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Time</label>
                      <input
                        type="text"
                        value={portalForm.time || ''}
                        onChange={e => setPortalForm({ ...portalForm, time: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Location</label>
                      <input
                        type="text"
                        value={portalForm.location || ''}
                        onChange={e => setPortalForm({ ...portalForm, location: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={portalForm.description || ''}
                      onChange={e => setPortalForm({ ...portalForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              ) : portalModalTarget === 'project' ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category', 'ক্যাটাগরি')}
                      </label>
                      <input
                        type="text"
                        value={portalForm.category || ''}
                        onChange={e => setPortalForm({ ...portalForm, category: e.target.value })}
                        placeholder="e.g. Environment, Education"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Status', 'অবস্থা')}
                      </label>
                      <select
                        value={portalForm.status || 'Ongoing'}
                        onChange={e => setPortalForm({ ...portalForm, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                      >
                        <option value="Ongoing">Ongoing (চলমান)</option>
                        <option value="Planning">Planning (পরিকল্পনা)</option>
                        <option value="Completed">Completed (সম্পন্ন)</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Progress (%)', 'অগ্রগতি (%)')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={portalForm.progress ?? 0}
                        onChange={e => setPortalForm({ ...portalForm, progress: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Volunteers Needed', 'স্বেচ্ছাসেবক প্রয়োজন')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={portalForm.volunteersNeeded ?? 0}
                        onChange={e => setPortalForm({ ...portalForm, volunteersNeeded: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Enrolled', 'যুক্ত হয়েছেন')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={portalForm.volunteersEnrolled ?? 0}
                        onChange={e => setPortalForm({ ...portalForm, volunteersEnrolled: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Description', 'বিবরণ')}
                    </label>
                    <textarea
                      rows={3}
                      value={portalForm.description || ''}
                      onChange={e => setPortalForm({ ...portalForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Album Category', 'অ্যালবাম ক্যাটাগরি')}
                    </label>
                    <select
                      value={portalForm.category || 'Community'}
                      onChange={e =>
                        setPortalForm({
                          ...portalForm,
                          category: e.target.value,
                          categoryBn: getGalleryCategoryBn(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                    >
                      {GALLERY_CATEGORIES.map(cat => (
                        <option key={cat.value} value={cat.value}>
                          {cat.labelEn} ({cat.labelBn})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Date', 'তারিখ')}
                    </label>
                    <input
                      type="date"
                      value={portalForm.date || ''}
                      onChange={e => setPortalForm({ ...portalForm, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {/* Image Upload */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    {t('Upload Photo / Banner (optional)', 'ছবি বা ব্যানার আপলোড (ঐচ্ছিক)')}
                  </label>
                  {portalForm.image && (
                    <button
                      type="button"
                      onClick={() => setPortalForm({ ...portalForm, image: '' })}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      {t('Remove photo', 'ছবি বাতিল')}
                    </button>
                  )}
                </div>
                {portalForm.image ? (
                  <img src={portalForm.image} alt="Preview" className="w-full h-36 object-cover rounded-xl border border-slate-200 dark:border-slate-700" />
                ) : (
                  <label className="border-2 border-dashed border-emerald-300 dark:border-slate-700 hover:border-emerald-500 bg-emerald-50/40 dark:bg-slate-800/40 rounded-xl p-4 text-center cursor-pointer transition-colors block">
                    <input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif" onChange={handlePortalImageUpload} className="sr-only" />
                    <Upload className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {t('Click to upload photo from device', 'ডিভাইস থেকে ছবি আপলোড করুন')}
                    </div>
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPortalModalMode(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  {t('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs"
                >
                  {portalModalMode === 'edit' ? t('Save Changes', 'হালনাগাদ করুন') : t('Publish Now', 'প্রকাশ করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {canManageNotices && (
        <NoticePrintModal notice={printingNotice} onClose={() => setPrintingNotice(null)} />
      )}

    </div>
  );
};
