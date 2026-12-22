import React, { useEffect, useState } from 'react';
import { useCommunity } from '../context/CommunityContext';
import { Member, MemberStatus, NewsItem, Project, Role, WebsiteFontStyle } from '../types';
import { VillageResidentsManager } from './VillageResidentsManager';
import { TreasuryFundsManager } from './TreasuryFundsManager';
import { OrganizationStructure } from './OrganizationStructure';
import { PermissionBoard } from './PermissionBoard';
import { EventRecordsManager } from './EventRecordsManager';
import { NoticePrintModal } from './NoticePrintModal';
import { BackgroundSettings } from './BackgroundSettings';
import { DiscussionForum } from './DiscussionForum';
import { MemberStatusBadge } from './MemberStatusBadge';
import { getMemberStatusMeta, MEMBER_STATUS_OPTIONS } from '../lib/memberStatus';
import { summarizeOverrides } from '../lib/permissions';
import { safeLower } from '../lib/memberAccess';
import { compressImage, readPdfAsDataUrl, formatFileUploadError } from '../lib/imageUpload';
import { GALLERY_CATEGORIES, getGalleryCategoryBn } from '../data/galleryCategories';
import { EVENT_CATEGORIES, getEventCategoryBn, isPresetEventCategory } from '../data/eventCategories';
import { NEWS_CATEGORIES, getNewsCategoryBn, isPresetNewsCategory } from '../data/newsCategories';
import { WEBSITE_FONT_PRESETS, normalizeWebsiteFontStyle } from '../data/websiteFonts';
import logoImg from '../assets/images/logo.png';
import {
  LayoutDashboard,
  Users,
  Newspaper,
  Calendar,
  Layers,
  Image as ImageIcon,
  UserPlus,
  Mail,
  Settings,
  Plus,
  Search,
  Check,
  X,
  Trash2,
  Edit2,
  ExternalLink,
  Shield,
  ShieldCheck,
  Upload,
  LogOut,
  FileText,
  Award,
  Home,
  DollarSign,
  Eye,
  MessageSquare,
  AlertTriangle,
  RefreshCw,
  ClipboardCheck,
  Printer,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const {
    t,
    settings,
    members,
    joinRequests,
    events,
    eventRecords,
    news,
    projects,
    gallery,
    messages,
    discussions,
    funds,
    villageResidents,
    permissionsConfig,
    setCurrentView,
    approveJoinRequest,
    rejectJoinRequest,
    deleteMember,
    updateMember,
    registerMemberByAdmin,
    addNewsItem,
    updateNewsItem,
    deleteNewsItem,
    addEvent,
    updateEvent,
    deleteEvent,
    addProject,
    updateProject,
    deleteProject,
    addGalleryItem,
    updateGalleryItem,
    deleteGalleryItem,
    markMessageStatus,
    deleteMessage,
    updateSettings,
    restoreFromPreviousDatabase,
    importDataJSON,
    resetAllData,
    isAdminLoggedIn,
    isAdminSessionUnlocked,
    canViewAdminPanel,
    isPresidentViewOnly,
    adminLogin,
    verifyExistingGoogleSession,
    adminLogout,
    firebaseUser,
    authLoading,
    authPopupPending,
    authPopupBlockedInFrame,
    authError,
    clearAuthError,
    adminAccessWarning,
    clearAdminAccessWarning,
    showToast
  } = useCommunity();

  // Active admin section
  const [activeAdminTab, setActiveAdminTab] = useState<
    'overview' | 'members' | 'roles' | 'permissions' | 'residents' | 'funds' | 'discussions' | 'news' | 'events' | 'eventRecords' | 'projects' | 'gallery' | 'requests' | 'messages' | 'settings'
  >('overview');

  const [searchTerm, setSearchTerm] = useState('');
  const [printingNotice, setPrintingNotice] = useState<NewsItem | null>(null);
  const permissionSummary = summarizeOverrides(permissionsConfig);
  const activePermissionOverrides =
    permissionSummary.roleOverrideCount + permissionSummary.memberOverrideCount;

  // Modals for admin creation / editing
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [modalTarget, setModalTarget] = useState<'news' | 'event' | 'project' | 'gallery' | 'member' | null>(null);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [deletingMember, setDeletingMember] = useState<Member | null>(null);

  // Form states
  const [formData, setFormData] = useState<any>({});
  const [settingsForm, setSettingsForm] = useState<{
    name: string;
    nameBn: string;
    village: string;
    address: string;
    phone: string;
    email: string;
    facebookUrl: string;
    whatsapp: string;
    about: string;
    aboutBn: string;
    fontStyle: WebsiteFontStyle;
  }>({
    name: settings.name || '',
    nameBn: settings.nameBn || '',
    village: settings.village || '',
    address: settings.address || '',
    phone: settings.phone || '',
    email: settings.email || '',
    facebookUrl: settings.facebookUrl || '',
    whatsapp: settings.whatsapp || '',
    about: settings.about || '',
    aboutBn: settings.aboutBn || '',
    fontStyle: normalizeWebsiteFontStyle(settings.fontStyle),
  });

  useEffect(() => {
    setSettingsForm({
      name: settings.name || '',
      nameBn: settings.nameBn || '',
      village: settings.village || '',
      address: settings.address || '',
      phone: settings.phone || '',
      email: settings.email || '',
      facebookUrl: settings.facebookUrl || '',
      whatsapp: settings.whatsapp || '',
      about: settings.about || '',
      aboutBn: settings.aboutBn || '',
      fontStyle: normalizeWebsiteFontStyle(settings.fontStyle),
    });
  }, [
    settings.name,
    settings.nameBn,
    settings.village,
    settings.address,
    settings.phone,
    settings.email,
    settings.facebookUrl,
    settings.whatsapp,
    settings.about,
    settings.aboutBn,
    settings.fontStyle,
  ]);

  const pendingRequests = joinRequests.filter(r => r.status === 'Pending');
  const unreadMessages = messages.filter(m => m.status === 'Unread');

  const processImageFile = async (file: File) => {
    try {
      const compressed = await compressImage(file, 1280, 350_000);
      setFormData((prev: any) => ({ ...prev, image: compressed, avatar: compressed }));
    } catch (err) {
      showToast(
        formatFileUploadError(err, t, 'Could not process this image file.', 'ছবিটি প্রসেস করা যায়নি।'),
        'warning'
      );
    }
  };

  // Handle local image file upload with compression for Firestore size safety
  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      await processImageFile(file);
    } finally {
      inputEl.value = '';
    }
  };

  const handleImageDrop = async (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processImageFile(file);
  };

  // Handle local PDF upload into Base64 Data URL (500 KB max for Firestore 1 MB doc limit)
  const handlePdfFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const pdfAttachment = await readPdfAsDataUrl(file);
      setFormData((prev: any) => ({ ...prev, pdfAttachment }));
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

  const openCreateModal = (target: 'news' | 'event' | 'project' | 'gallery' | 'member') => {
    if (!isAdminLoggedIn) return;
    setModalTarget(target);
    setModalMode('create');
    setEditingItem(null);
    if (target === 'news') {
      setFormData({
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
      setFormData({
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
      setFormData({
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
        volunteersEnrolled: 0
      });
    } else if (target === 'gallery') {
      setFormData({
        title: '',
        titleBn: '',
        category: 'Landscape',
        categoryBn: 'প্রকৃতি',
        image: '',
        date: new Date().toISOString().split('T')[0],
        visibility: 'public'
      });
    } else if (target === 'member') {
      setFormData({
        name: '',
        email: '',
        phone: '',
        role: 'Member',
        status: 'Active',
        village: 'Gaira',
        bloodGroup: 'O+',
        skills: 'Community Volunteering, Youth Mentorship',
        interests: 'Environmental Conservation, Sports',
        bio: 'Active youth member of Salmikkhang community.',
        image: '',
        avatar: ''
      });
    }
  };

  const openEditModal = (target: 'news' | 'event' | 'project' | 'gallery' | 'member', item: any) => {
    if (!isAdminLoggedIn) return;
    setModalTarget(target);
    setModalMode('edit');
    setEditingItem(item);
    setFormData({
      ...item,
      skills: Array.isArray(item.skills) ? item.skills.join(', ') : item.skills || '',
      visibility: item.visibility || 'public'
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminLoggedIn) return;
    if (modalTarget === 'news') {
      if (modalMode === 'create') {
        addNewsItem(formData);
      } else {
        updateNewsItem(editingItem.id, formData);
      }
    } else if (modalTarget === 'event') {
      if (modalMode === 'create') {
        addEvent(formData);
      } else {
        updateEvent(editingItem.id, formData);
      }
    } else if (modalTarget === 'project') {
      if (modalMode === 'create') {
        addProject(formData);
      } else {
        updateProject(editingItem.id, formData);
      }
    } else if (modalTarget === 'gallery') {
      if (!formData.image) {
        showToast(t('Please upload a photo first.', 'অনুগ্রহ করে একটি ছবি আপলোড করুন।'), 'warning');
        return;
      }
      if (modalMode === 'create') {
        addGalleryItem(formData);
      } else {
        updateGalleryItem(editingItem.id, formData);
      }
    } else if (modalTarget === 'member') {
      const skillsArray = typeof formData.skills === 'string'
        ? formData.skills.split(',').map((s: string) => s.trim()).filter(Boolean)
        : formData.skills || [];
      if (modalMode === 'create') {
        registerMemberByAdmin({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          role: formData.role || 'Member',
          status: (formData.status || 'Active') as MemberStatus,
          village: formData.village || 'Gaira',
          bloodGroup: formData.bloodGroup || 'O+',
          skills: skillsArray,
          bio: formData.bio,
          avatar: formData.avatar || formData.image || ''
        });
      } else {
        updateMember(editingItem.id, {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          role: formData.role,
          status: (formData.status || 'Active') as MemberStatus,
          village: formData.village,
          bloodGroup: formData.bloodGroup,
          skills: skillsArray,
          bio: formData.bio,
          avatar: formData.avatar || formData.image || ''
        });
      }
    }
    setModalMode(null);
    setModalTarget(null);
    setEditingItem(null);
  };

  // 1. ADMIN / PRESIDENT LOGIN GATE
  if (!isAdminSessionUnlocked || !canViewAdminPanel) {
    return (
      <div className="portal-permission-theme max-w-md mx-auto py-10 sm:py-20 px-4">
        <div className="glass-card p-6 sm:p-10 rounded-3xl border border-purple-400/30 dark:border-purple-500/30 shadow-2xl space-y-6 backdrop-blur-2xl">
          <div className="text-center space-y-2">
            <img
              src={logoImg}
              alt="Salmikkhang Logo"
              className="w-18 h-18 sm:w-20 sm:h-20 rounded-full object-contain mx-auto shadow-lg ring-2 ring-white/40"
            />
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-slate-100 tracking-tight">
              {t('Admin & President Panel', 'অ্যাডমিন ও সভাপতি প্যানেল')}
            </h2>
            <p className="text-slate-800 dark:text-slate-400 text-xs sm:text-sm">
              {t(
                'Restricted to Admin and President only. Continue with an authorized Google account to unlock this panel.',
                'শুধুমাত্র অ্যাডমিন এবং সভাপতি এই প্যানেলে প্রবেশ করতে পারবেন। আনলক করতে অনুমোদিত Google অ্যাকাউন্ট দিয়ে এগিয়ে যান।'
              )}
            </p>
          </div>

          {authLoading ? (
            <div className="py-6 text-center text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {t('Checking Google session...', 'Google সেশন যাচাই করা হচ্ছে...')}
            </div>
          ) : (
            <div className="space-y-4">
              {adminAccessWarning && (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-50 via-amber-50 to-rose-50 dark:from-rose-950/80 dark:via-amber-950/60 dark:to-rose-950/80 border-2 border-rose-500/80 dark:border-rose-500/70 shadow-lg space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-widest text-rose-700 dark:text-rose-300">
                          {t('RESTRICTED ACCESS WARNING', 'সতর্কতা — সংরক্ষিত প্রবেশাধিকার')}
                        </div>
                        <div className="text-xs font-extrabold text-slate-950 dark:text-white">
                          {t('Unauthorized Admin Entry Blocked', 'অনুমোদিত নয় এমন অ্যাডমিন প্রবেশ বন্ধ করা হয়েছে')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clearAdminAccessWarning();
                        clearAuthError();
                      }}
                      className="p-1 text-rose-700 dark:text-rose-300 hover:text-rose-950 shrink-0"
                      aria-label="Dismiss warning"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-900 dark:text-rose-100 leading-relaxed font-medium">
                    {t(
                      `Warning: "${adminAccessWarning.email}" does not have Admin or President privileges. The Admin Panel is strictly restricted—no access request is sent or accepted here.`,
                      `সতর্কতা: "${adminAccessWarning.email}" অ্যাকাউন্টের অ্যাডমিন বা সভাপতি অনুমতি নেই। অ্যাডমিন প্যানেল অত্যন্ত সংরক্ষিত—এখানে কোনো অ্যাক্সেস রিকোয়েস্ট পাঠানো বা গ্রহণ করা হয় না।`
                    )}
                  </p>
                </div>
              )}

              {authError && !adminAccessWarning && (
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

              {firebaseUser?.emailVerified && firebaseUser?.email && !adminAccessWarning ? (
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
                    onClick={() => void verifyExistingGoogleSession('admin')}
                    className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-0 border border-white/20 flex items-center justify-center gap-2.5"
                  >
                    <Shield className="w-4 h-4" />
                    <span className="truncate">
                      {t(`Unlock Admin Panel as ${firebaseUser.email} →`, `${firebaseUser.email} দিয়ে অ্যাডমিন প্যানেল খুলুন →`)}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={authPopupPending}
                    onClick={() => void adminLogin()}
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
                  onClick={() => void adminLogin()}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-0 border border-white/20 flex items-center justify-center gap-2.5"
                >
                  <Shield className="w-4 h-4" />
                  <span>
                    {authPopupPending
                      ? t('Waiting for Google Sign-In...', 'Google লগইন অপেক্ষমাণ...')
                      : t('Continue with Google (Admin / President) →', 'Google দিয়ে এগিয়ে যান (অ্যাডমিন / সভাপতি) →')}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="text-center pt-2">
            <button
              onClick={() => setCurrentView('website')}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
            >
              ← {t('Back to Public Website', 'পাবলিক ওয়েবসাইটে ফিরে যান')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. ADMIN DASHBOARD (When logged in)
  return (
    <div className="portal-permission-theme max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 transition-colors">
      
      {/* Top Banner & Quick Actions (Permission Panel Theme) */}
      <div className="p-5 sm:p-6 bg-gradient-to-br from-slate-900 via-purple-950/90 to-emerald-950 text-white rounded-3xl border border-purple-500/30 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-500/20 border border-purple-300/30 rounded-full flex-wrap">
            <img
              src={logoImg}
              alt="Salmikkhang Logo"
              className="w-6 h-6 rounded-full object-contain shadow-sm ring-1 ring-purple-300/40 shrink-0"
            />
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
              {isPresidentViewOnly
                ? t('PRESIDENT EXECUTIVE AUDIT VIEW', 'সভাপতি (তদারকি ও শুধু দেখার অনুমতি)')
                : 'SALMIKKHANG EXECUTIVE WORKSPACE'}
            </span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-white mt-2 tracking-tight">
            {isPresidentViewOnly
              ? t('Community Executive Overview (View Only)', 'কমিউনিটি পর্যবেক্ষণ প্যানেল (শুধুমাত্র দেখার জন্য)')
              : t('Community Administration & CMS', 'কমিউনিটি পরিচালনা ও নিয়ন্ত্রণ প্যানেল')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-200/90 mt-1">
            {isPresidentViewOnly
              ? t(
                  'You can inspect all community records, census, treasury, applications, and settings, without making edits.',
                  'আপনি সকল তথ্য, গ্রামবাসী জরিপ, তহবিল, আবেদন ও সেটিংস দেখতে পারবেন, তবে কোনো পরিবর্তন করতে পারবেন না।'
                )
              : t(
                  'Full dynamic control over members, applications, events, circulars with PDF upload, and settings.',
                  'সদস্য নিবন্ধন, অনুষ্ঠান ও PDF নোটিশ প্রকাশ এবং কমিউনিটি নিয়ন্ত্রণের কেন্দ্রীয় ড্যাশবোর্ড।'
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCurrentView('website')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-purple-100 font-semibold text-xs rounded-xl transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t('View Live Site', 'ওয়েবসাইট দেখুন')}</span>
          </button>
          {isAdminLoggedIn && (
            <label className="flex items-center gap-1.5 px-3.5 py-2 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-300/30 text-purple-100 font-bold text-xs rounded-xl cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5 text-[#d79ae4]" />
              <span>{t('Import JSON', 'ব্যাকআপ ইমপোর্ট')}</span>
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => {
                  const inputEl = e.currentTarget;
                  const file = inputEl.files?.[0];
                  if (file) {
                    void importDataJSON(file).finally(() => {
                      inputEl.value = '';
                    });
                  } else {
                    inputEl.value = '';
                  }
                }}
              />
            </label>
          )}
          <button
            type="button"
            onClick={adminLogout}
            className="flex items-center gap-1 px-3.5 py-2 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 font-bold text-xs rounded-xl transition-colors"
            title="Log out of Admin Workspace"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('Logout', 'লগআউট')}</span>
          </button>
        </div>
      </div>

      {isPresidentViewOnly && (
        <div className="mt-4 p-3.5 sm:p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-start sm:items-center gap-3 text-xs">
          <Eye className="w-4 h-4 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5 sm:mt-0" />
          <div className="text-amber-950 dark:text-amber-200 leading-relaxed">
            <strong>{t('President Read-Only Access:', 'সভাপতি শুধুমাত্র দেখার অনুমতি:')}</strong>{' '}
            {t(
              'Every section of the Admin Dashboard is visible to you for supervision, while creating, editing, approving, or deleting records is restricted exclusively to the Admin.',
              'অ্যাডমিন প্যানেলের সব অংশই আপনি তদারকির জন্য দেখতে পারবেন, তবে তথ্য সংযোজন, সম্পাদনা, অনুমোদন বা মুছে ফেলার ক্ষমতা শুধুমাত্র অ্যাডমিনের।'
            )}
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-12 gap-5 lg:gap-8 pt-5 sm:pt-6 items-start">
        
        {/* Sidebar Nav (Left vertical list) */}
        <aside className="md:col-span-4 lg:col-span-3 min-w-0 glass-surface sidebar-solid-dark p-3 rounded-3xl border border-white/30 dark:border-white/10 shadow-lg backdrop-blur-2xl h-fit">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-400 px-3 py-1.5">
            {t('WORKSPACE SECTIONS', 'কমিউনিটি ব্যবস্থাপনা')}
          </div>

          <div className="flex flex-col space-y-1">
            {[
              { id: 'overview', labelEn: 'Overview Dashboard', labelBn: 'এক নজরে তথ্য', icon: LayoutDashboard },
              { id: 'roles', labelEn: 'Organization Structure & Roles', labelBn: 'পদবি ও দায়িত্ব বণ্টন', icon: Award },
              {
                id: 'permissions',
                labelEn: 'Permission Board',
                labelBn: 'পারমিশন বোর্ড',
                icon: ShieldCheck,
                badge: activePermissionOverrides,
              },
              { id: 'residents', labelEn: 'Village Public Records (Census)', labelBn: 'গ্রামবাসী ও নাগরিক তথ্য', icon: Home, count: villageResidents.length },
              { id: 'funds', labelEn: 'Treasury & Cash Book', labelBn: 'তহবিল ও ক্যাশ বুক', icon: DollarSign, count: funds.length },
              { id: 'members', labelEn: 'Member Registration & Registry', labelBn: 'সদস্য নিবন্ধন ও তালিকা', icon: Users, count: members.length },
              { id: 'discussions', labelEn: 'Discussion Forum', labelBn: 'কমিউনিটি ফোরাম', icon: MessageSquare, count: discussions.length },
              { id: 'news', labelEn: 'News & PDF Notices', labelBn: 'নোটিশ ও PDF পরিপত্র', icon: Newspaper, count: news.length },
              { id: 'events', labelEn: 'Events & Audience Manager', labelBn: 'অনুষ্ঠান ও ক্যালেন্ডার', icon: Calendar, count: events.length },
              { id: 'eventRecords', labelEn: 'Event Records & Attendance', labelBn: 'ইভেন্ট রেকর্ড ও উপস্থিতি', icon: ClipboardCheck, count: eventRecords.length },
              { id: 'requests', labelEn: 'Join Applications', labelBn: 'নতুন সদস্য আবেদন', icon: UserPlus, badge: pendingRequests.length },
              { id: 'projects', labelEn: 'Village Projects Tracker', labelBn: 'উদ্যোগ ও অগ্রগতি', icon: Layers, count: projects.length },
              { id: 'gallery', labelEn: 'Photo Gallery Albums', labelBn: 'ফটো গ্যালারি', icon: ImageIcon, count: gallery.length },
              { id: 'messages', labelEn: 'Contact Inquiries', labelBn: 'ইনবক্স বার্তা', icon: Mail, badge: unreadMessages.length },
              { id: 'settings', labelEn: 'Community Settings', labelBn: 'কমিউনিটি সেটিংস', icon: Settings },
            ].map(item => {
              const Icon = item.icon;
              const active = activeAdminTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveAdminTab(item.id as any);
                    setSearchTerm('');
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                    active
                      ? 'bg-[#c988d6] text-slate-950 shadow-md font-extrabold border border-purple-300/60'
                      : 'text-slate-950 dark:text-slate-200 hover:bg-purple-500/10 dark:hover:bg-purple-500/15 hover:text-purple-900 dark:hover:text-[#d79ae4]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t(item.labelEn, item.labelBn)}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 ? (
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full shrink-0 ${active ? 'bg-slate-950 text-purple-200' : 'bg-amber-400 text-amber-950'}`}>
                      {item.badge}
                    </span>
                  ) : item.count !== undefined ? (
                    <span className={`text-[10px] shrink-0 px-1.5 py-0.5 rounded-full ${active ? 'bg-slate-950/80 text-purple-200 font-bold' : 'text-slate-700 dark:text-slate-400'}`}>
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Content Area */}
        <div key={activeAdminTab} className="md:col-span-8 lg:col-span-9 min-w-0 space-y-6 tab-enter">
          
          {/* 1. OVERVIEW DASHBOARD */}
          {activeAdminTab === 'overview' && (
            <div className="space-y-6">
              {/* Stat Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="glass-card p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-white/40 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-400">
                    <span>{t('Total Members', 'মোট সদস্য')}</span>
                    <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                  </div>
                  <div className="text-2xl font-black text-slate-950 dark:text-slate-100 mt-1">{members.length}</div>
                  <div className="text-[10px] text-emerald-900 dark:text-emerald-400 font-semibold mt-0.5">
                    {t('Verified youth', 'যাচাইকৃত তরুণ')}
                  </div>
                </div>

                <div className="glass-card p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-sky-500/20 dark:border-sky-500/20 shadow-lg backdrop-blur-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-sky-900 dark:text-sky-400">
                    <span>{t('Village Census', 'নাগরিক তথ্য')}</span>
                    <Home className="w-4 h-4 text-sky-800 dark:text-sky-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-black text-sky-950 dark:text-sky-300 mt-1">{villageResidents.length}</div>
                  <div className="text-[10px] text-sky-900 dark:text-sky-400 font-semibold mt-0.5">
                    {t('Households listed', 'পরিবারের তথ্য')}
                  </div>
                </div>

                <div className="glass-card p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-amber-500/20 dark:border-amber-500/20 shadow-lg backdrop-blur-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-400">
                    <span>{t('Treasury Balance', 'তহবিল ব্যালেন্স')}</span>
                    <DollarSign className="w-4 h-4 text-amber-800 dark:text-amber-400 shrink-0" />
                  </div>
                  <div className="text-xl font-black text-amber-950 dark:text-amber-200 mt-1">
                    ৳ {funds.reduce((acc, f) => f.type === 'Inflow' ? acc + f.amount : acc - f.amount, 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-amber-900 dark:text-amber-400 font-semibold mt-0.5">
                    {t('Audited cash book', 'ক্যাশ বুক অডিট')}
                  </div>
                </div>

                <div className="glass-card p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-white/40 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-400">
                    <span>{t('Applications', 'নতুন আবেদন')}</span>
                    <UserPlus className="w-4 h-4 text-amber-600 shrink-0" />
                  </div>
                  <div className="text-2xl font-black text-slate-950 dark:text-slate-100 mt-1">{pendingRequests.length}</div>
                  <div className="text-[10px] text-amber-900 dark:text-amber-400 font-semibold mt-0.5">
                    {pendingRequests.length > 0 ? t('Awaiting review', 'পর্যালোচনা বাকি') : t('All reviewed', 'সব যাচাইকৃত')}
                  </div>
                </div>

                <div className="glass-card p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-white/40 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-400">
                    <span>{t('Notices & PDF', 'নোটিশ ও PDF')}</span>
                    <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                  </div>
                  <div className="text-2xl font-black text-slate-950 dark:text-slate-100 mt-1">{news.length}</div>
                  <div className="text-[10px] text-rose-800 dark:text-rose-400 font-semibold mt-0.5">
                    {news.filter(n => n.pdfAttachment).length} {t('with PDF file', 'টিতে PDF')}
                  </div>
                </div>

                <div className="glass-card p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-white/40 dark:border-white/10 shadow-lg backdrop-blur-xl">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-400">
                    <span>{t('Messages', 'বার্তা')}</span>
                    <Mail className="w-4 h-4 text-blue-700 shrink-0" />
                  </div>
                  <div className="text-2xl font-black text-slate-950 dark:text-slate-100 mt-1">{messages.length}</div>
                  <div className="text-[10px] text-blue-900 dark:text-blue-400 font-semibold mt-0.5">
                    {unreadMessages.length} {t('unread', 'অপঠিত')}
                  </div>
                </div>
              </div>

              {/* Action Banner for Member Registration */}
              <div className="bg-gradient-to-r from-slate-900 via-purple-950/90 to-emerald-950 text-white border border-purple-500/30 rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-500/25 border border-purple-300/30 text-[#d79ae4] flex items-center justify-center font-bold shrink-0">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-white">
                      {t('Admin Member Registration System', 'অ্যাডমিন সদস্য নিবন্ধন ব্যবস্থা')}
                    </div>
                    <div className="text-xs text-slate-200/90">
                      {t('Only admins have authority to register youth members with full details and credentials.', 'শুধুমাত্র অ্যাডমিনরাই প্রয়োজনীয় তথ্য দিয়ে নতুন সদস্য রেজিস্টার করতে পারবেন।')}
                    </div>
                  </div>
                </div>
                {isAdminLoggedIn && (
                  <button
                    type="button"
                    onClick={() => openCreateModal('member')}
                    className="px-4 py-2 bg-[#c988d6] hover:brightness-105 text-slate-950 font-extrabold text-xs rounded-xl shadow-md transition-all shrink-0 flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('Register New Member Now', 'নতুন সদস্য নিবন্ধন করুন')}</span>
                  </button>
                )}
              </div>

              {/* Quick Summary Tables */}
              <div className="grid md:grid-cols-2 gap-6">
                
                {/* Recent Notices */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      {t('Recent Notices & Circulars', 'সাম্প্রতিক নোটিশ ও পরিপত্র')}
                    </span>
                    {isAdminLoggedIn && (
                      <button
                        onClick={() => openCreateModal('news')}
                        className="text-xs text-emerald-700 dark:text-emerald-400 font-bold hover:underline"
                      >
                        + {t('Post Notice', 'নোটিশ দিন')}
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {news.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl">
                        {t('No notices or news published yet.', 'এখনো কোনো নোটিশ বা খবর প্রকাশিত হয়নি।')}
                      </div>
                    ) : news.slice(0, 3).map(n => (
                      <div key={n.id} className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl flex items-center justify-between text-xs">
                        <div className="space-y-0.5 truncate pr-2">
                          <div className="font-bold text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                            <span>{t(n.title, n.titleBn)}</span>
                            {n.visibility === 'members_only' ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 rounded shrink-0">
                                🔒 Members
                              </span>
                            ) : (
                              <span className="text-[9px] font-medium px-1.5 py-0.2 bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-300 rounded shrink-0">
                                Public
                              </span>
                            )}
                            {n.pdfAttachment && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded flex items-center gap-0.5 shrink-0">
                                <FileText className="w-3 h-3" />
                                <span>PDF</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{n.date} · {t(n.category, n.categoryBn)}</div>
                        </div>
                        {isAdminLoggedIn && (
                          <button
                            onClick={() => openEditModal('news', n)}
                            className="px-2 py-1 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-[11px] font-semibold shrink-0"
                          >
                            {t('Edit', 'এডিট')}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Upcoming Events */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      {t('Upcoming Events & Drives', 'আসন্ন অনুষ্ঠানসমূহ')}
                    </span>
                    {isAdminLoggedIn && (
                      <button
                        onClick={() => openCreateModal('event')}
                        className="text-xs text-emerald-700 dark:text-emerald-400 font-bold hover:underline"
                      >
                        + {t('Add Event', 'ইভেন্ট যোগ')}
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {events.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl">
                        {t('No upcoming events scheduled yet.', 'এখনো কোনো আসন্ন অনুষ্ঠান নির্ধারিত হয়নি।')}
                      </div>
                    ) : events.slice(0, 3).map(ev => (
                      <div key={ev.id} className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <span>{t(ev.title, ev.titleBn)}</span>
                            {ev.visibility === 'members_only' ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 rounded">
                                🔒 Members
                              </span>
                            ) : (
                              <span className="text-[9px] font-medium px-1.5 py-0.2 bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-300 rounded">
                                Public
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 text-[11px]">{ev.date} · {t(ev.location, ev.locationBn)}</div>
                        </div>
                        <span className="px-2 py-1 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded-md font-bold text-[10px]">
                          {(Array.isArray(ev.rsvps) ? ev.rsvps : []).length} RSVPs
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* TAB: ORGANIZATIONAL STRUCTURE & ROLES */}
          {activeAdminTab === 'roles' && (
            <OrganizationStructure isAdmin={isAdminLoggedIn} />
          )}

          {/* TAB: ONE-CLICK PERMISSION BOARD */}
          {activeAdminTab === 'permissions' && (
            <PermissionBoard readOnly={isPresidentViewOnly} />
          )}

          {/* TAB: VILLAGE PUBLIC RECORDS & CENSUS */}
          {activeAdminTab === 'residents' && (
            <VillageResidentsManager isAdmin={isAdminLoggedIn} />
          )}

          {/* TAB: COMMUNITY FUNDS & TREASURY */}
          {activeAdminTab === 'funds' && (
            <TreasuryFundsManager isAdmin={isAdminLoggedIn} />
          )}

          {/* TAB: COMMUNITY DISCUSSION FORUM */}
          {activeAdminTab === 'discussions' && (
            <DiscussionForum
              readOnly={isPresidentViewOnly}
              onNavigateToDirectory={() => setActiveAdminTab('members')}
            />
          )}

          {/* TAB: EVENT RECORDS & ATTENDANCE ARCHIVE */}
          {activeAdminTab === 'eventRecords' && (
            <EventRecordsManager isAdmin={isAdminLoggedIn} readOnly={isPresidentViewOnly} />
          )}

          {/* 2. MEMBERS DIRECTORY & ADMIN REGISTRATION */}
          {activeAdminTab === 'members' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950 dark:text-slate-100">
                    {t('Community Members Directory', 'সদস্য তালিকা ও নিবন্ধন')}
                  </h2>
                  <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                    {t('Only admins have authority to register youth members with full details.', 'শুধুমাত্র অ্যাডমিনরাই সকল তথ্যাদি যাচাই করে নতুন সদস্য নিবন্ধন করতে পারেন।')}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      placeholder={t('Search member name...', 'নাম খুঁজুন...')}
                      className="w-full sm:w-auto pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  {isAdminLoggedIn && (
                    <button
                      onClick={() => openCreateModal('member')}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap transition-colors"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{t('Register New Member', 'নতুন সদস্য নিবন্ধন')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Mobile Member Cards */}
              <div className="md:hidden space-y-3">
                {(() => {
                  const memberQ = safeLower(searchTerm).trim();
                  const filteredMembersList = members.filter(
                    m =>
                      !memberQ ||
                      safeLower(m.name).includes(memberQ) ||
                      safeLower(m.email || m.ownerEmail).includes(memberQ) ||
                      safeLower(m.memberNo).includes(memberQ)
                  );
                  if (filteredMembersList.length === 0) {
                    return (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl">
                        {t('No registered members match your search.', 'আপনার খোঁজা অনুযায়ী কোনো সদস্য পাওয়া যায়নি।')}
                      </div>
                    );
                  }
                  return filteredMembersList.map(m => (
                    <div key={m.id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {m.avatar ? (
                            <img src={m.avatar} alt={m.name} className="w-9 h-9 rounded-full object-cover shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 font-bold flex items-center justify-center text-xs shrink-0">
                              {(m.name || 'M')[0]}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-slate-950 dark:text-slate-100 truncate">{m.name}</div>
                            <div className="text-[11px] text-slate-700 dark:text-slate-400 font-mono">{m.memberNo} · {m.phone}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <MemberStatusBadge status={m.status} t={t} size="sm" />
                          <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-black text-[11px] shrink-0">
                            {m.bloodGroup}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5">
                        <select
                          value={m.role}
                          disabled={!isAdminLoggedIn}
                          aria-label={t(`Role for ${m.name}`, `${m.name}-এর পদবি`)}
                          onChange={e => updateMember(m.id, { role: e.target.value as Role })}
                          className="w-full text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                        >
                          <option value="Admin">Admin (অ্যাডমিন - Full Control)</option>
                          <option value="President">President (সভাপতি)</option>
                          <option value="Vice President">Vice President (সহ-সভাপতি)</option>
                          <option value="General Secretary">General Secretary (সাধারণ সম্পাদক)</option>
                          <option value="Joint Secretary">Joint Secretary (যুগ্ম সাধারণ সম্পাদক)</option>
                          <option value="Cashier">Cashier (কোষাধ্যক্ষ - Funds)</option>
                          <option value="Assistant Cashier">Assistant Cashier (সহকারী ক্যাশিয়ার - Funds)</option>
                          <option value="Data Collector">Data Collector (তথ্য সংগ্রাহক - Census)</option>
                          <option value="Organizing Secretary">Organizing Secretary (সাংগঠনিক সম্পাদক)</option>
                          <option value="Publicity Secretary">Publicity Secretary (প্রচার সম্পাদক)</option>
                          <option value="Sports & Cultural Secretary">Sports Secretary (ক্রীড়া সম্পাদক)</option>
                          <option value="Social Welfare Secretary">Social Welfare (সমাজকল্যাণ সম্পাদক)</option>
                          <option value="Education & Library Secretary">Education Secretary (শিক্ষা সম্পাদক)</option>
                          <option value="Youth Coordinator">Youth Coordinator (যুব সমন্বয়ক)</option>
                          <option value="Executive Member">Executive Member (কার্যনির্বাহী সদস্য)</option>
                          <option value="Advisor">Advisor (উপদেষ্টা)</option>
                          <option value="Volunteer">Volunteer (স্বেচ্ছাসেবক)</option>
                          <option value="Member">Member (সাধারণ সদস্য)</option>
                        </select>
                        <select
                          value={m.status || 'Active'}
                          disabled={!isAdminLoggedIn}
                          aria-label={t(`Status for ${m.name}`, `${m.name}-এর অবস্থা`)}
                          onChange={e => updateMember(m.id, { status: e.target.value as MemberStatus })}
                          className="w-full text-xs font-semibold px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                        >
                          {MEMBER_STATUS_OPTIONS.map(st => {
                            const meta = getMemberStatusMeta(st);
                            return (
                              <option key={st} value={st}>
                                {meta.labelEn} ({meta.labelBn})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700">
                        <div className="text-[11px] text-slate-800 dark:text-slate-300 truncate max-w-[180px]">
                          {m.village} · <span className="font-mono">{m.email || m.ownerEmail || '-'}</span>
                        </div>
                        {isAdminLoggedIn && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => openEditModal('member', m)}
                              className="px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-950 dark:text-slate-200 rounded-lg font-bold border border-slate-200 dark:border-slate-700 flex items-center gap-1"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>{t('Edit', 'এডিট')}</span>
                            </button>
                            <button
                              onClick={() => setDeletingMember(m)}
                              className="p-1.5 text-rose-700 dark:text-rose-400 rounded-lg"
                              title="Delete Member"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-400 uppercase tracking-wider font-bold border-y border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-3 px-4">Member</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Village</th>
                      <th className="py-3 px-4">Blood</th>
                      <th className="py-3 px-4">Google Email</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(() => {
                      const memberQ = safeLower(searchTerm).trim();
                      const filteredMembersList = members.filter(
                        m =>
                          !memberQ ||
                          safeLower(m.name).includes(memberQ) ||
                          safeLower(m.email || m.ownerEmail).includes(memberQ) ||
                          safeLower(m.memberNo).includes(memberQ)
                      );
                      if (filteredMembersList.length === 0) {
                        return (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                              {t('No registered members match your search.', 'আপনার খোঁজা অনুযায়ী কোনো সদস্য পাওয়া যায়নি।')}
                            </td>
                          </tr>
                        );
                      }
                      return filteredMembersList.map(m => (
                        <tr key={m.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                          <td className="py-3 px-4 font-bold text-slate-950 dark:text-slate-100">
                            <div className="flex items-center gap-2.5">
                              {m.avatar ? (
                                <img src={m.avatar} alt={m.name} className="w-8 h-8 rounded-full object-cover shrink-0" />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 font-bold flex items-center justify-center text-xs shrink-0">
                                  {(m.name || 'M')[0]}
                                </div>
                              )}
                              <div>
                                <div>{m.name}</div>
                                <div className="text-[10px] text-slate-700 dark:text-slate-400 font-normal font-mono">{m.memberNo} · {m.phone}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {isAdminLoggedIn ? (
                              <select
                                value={m.status || 'Active'}
                                aria-label={t(`Status for ${m.name}`, `${m.name}-এর অবস্থা`)}
                                onChange={e => updateMember(m.id, { status: e.target.value as MemberStatus })}
                                className="text-xs font-semibold px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-slate-100"
                              >
                                {MEMBER_STATUS_OPTIONS.map(st => {
                                  const meta = getMemberStatusMeta(st);
                                  return (
                                    <option key={st} value={st}>
                                      {meta.labelEn} ({meta.labelBn})
                                    </option>
                                  );
                                })}
                              </select>
                            ) : (
                              <MemberStatusBadge status={m.status} t={t} size="sm" />
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={m.role}
                              disabled={!isAdminLoggedIn}
                              onChange={e => updateMember(m.id, { role: e.target.value as Role })}
                              className="text-xs font-semibold px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-slate-100 font-medium disabled:opacity-75 disabled:cursor-not-allowed"
                            >
                              <option value="Admin">Admin (অ্যাডমিন - Full Control)</option>
                              <option value="President">President (সভাপতি)</option>
                              <option value="Vice President">Vice President (সহ-সভাপতি)</option>
                              <option value="General Secretary">General Secretary (সাধারণ সম্পাদক)</option>
                              <option value="Joint Secretary">Joint Secretary (যুগ্ম সাধারণ সম্পাদক)</option>
                              <option value="Cashier">Cashier (কোষাধ্যক্ষ - Funds)</option>
                              <option value="Assistant Cashier">Assistant Cashier (সহকারী ক্যাশিয়ার - Funds)</option>
                              <option value="Data Collector">Data Collector (তথ্য সংগ্রাহক - Census)</option>
                              <option value="Organizing Secretary">Organizing Secretary (সাংগঠনিক সম্পাদক)</option>
                              <option value="Publicity Secretary">Publicity Secretary (প্রচার সম্পাদক)</option>
                              <option value="Sports & Cultural Secretary">Sports Secretary (ক্রীড়া সম্পাদক)</option>
                              <option value="Social Welfare Secretary">Social Welfare (সমাজকল্যাণ সম্পাদক)</option>
                              <option value="Education & Library Secretary">Education Secretary (শিক্ষা সম্পাদক)</option>
                              <option value="Youth Coordinator">Youth Coordinator (যুব সমন্বয়ক)</option>
                              <option value="Executive Member">Executive Member (কার্যনির্বাহী সদস্য)</option>
                              <option value="Advisor">Advisor (উপদেষ্টা)</option>
                              <option value="Volunteer">Volunteer (স্বেচ্ছাসেবক)</option>
                              <option value="Member">Member (সাধারণ সদস্য)</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-slate-800 dark:text-slate-300">{m.village}</td>
                          <td className="py-3 px-4 font-bold text-rose-700 dark:text-rose-400">{m.bloodGroup}</td>
                          <td className="py-3 px-4 text-slate-800 dark:text-slate-400 font-mono text-[11px] max-w-[180px] truncate">
                            {m.email || m.ownerEmail || '-'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isAdminLoggedIn ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openEditModal('member', m)}
                                  className="p-1.5 text-slate-700 dark:text-slate-400 hover:text-emerald-700 rounded"
                                  title="Edit Member Details"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setDeletingMember(m)}
                                  className="p-1.5 text-slate-700 dark:text-slate-400 hover:text-rose-600 rounded"
                                  title="Delete Member"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                {t('View Only', 'শুধু দেখুন')}
                              </span>
                            )}
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. NEWS & NOTICES WITH PDF UPLOAD */}
          {activeAdminTab === 'news' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950 dark:text-slate-100">
                    {t('Community News & PDF Notice Board', 'নোটিশ ও অফিসিয়াল PDF পরিপত্র')}
                  </h2>
                  <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                    {t('Upload official PDF circulars or news. Registered members receive instant notification.', 'অফিসিয়াল PDF নোটিশ আপলোড করুন। সদস্যদের কাছে সরাসরি নোটিফিকেশন যাবে।')}
                  </p>
                </div>
                {isAdminLoggedIn && (
                  <button
                    onClick={() => openCreateModal('news')}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs shrink-0 w-full sm:w-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('Post Notice / PDF', 'নতুন নোটিশ / PDF')}</span>
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {news.map(item => (
                  <div key={item.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-emerald-200 dark:hover:border-slate-700 transition-all">
                    <div className="flex items-center gap-4">
                      {item.image ? (
                        <img src={item.image} alt={item.title} className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-800" />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-emerald-50 dark:bg-slate-800 p-1 flex items-center justify-center shrink-0">
                          <img src={logoImg} alt="Salmikkhang Logo" className="w-full h-full object-contain rounded-lg" />
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded">
                            {t(item.category, item.categoryBn || getNewsCategoryBn(item.category))}
                          </span>
                          {item.visibility === 'members_only' ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded flex items-center gap-1">
                              <span>🔒</span>
                              <span>{t('Members Only', 'শুধুমাত্র সদস্য')}</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded">
                              {t('Public Notice', 'সার্বজনীন')}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-400">{item.date}</span>
                          {item.pdfAttachment && (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 rounded-md flex items-center gap-1">
                              <FileText className="w-3 h-3" />
                              <span>{item.pdfAttachment.fileName} ({item.pdfAttachment.fileSize})</span>
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 mt-1">{item.title}</h4>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPrintingNotice(item)}
                        className="px-2.5 py-1.5 bg-purple-600/15 dark:bg-purple-500/20 hover:bg-purple-600/25 text-purple-800 dark:text-purple-200 border border-purple-400/30 rounded-lg flex items-center gap-1 text-xs font-bold transition-colors cursor-pointer"
                        title={t('Print / Save A4 Official Notice PDF', 'A4 অফিসিয়াল নোটিশ PDF প্রিন্ট')}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{t('A4 PDF Print', 'A4 PDF প্রিন্ট')}</span>
                      </button>
                      {item.pdfAttachment && (
                        <a
                          href={item.pdfAttachment.dataUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 rounded-lg flex items-center gap-1 text-xs font-bold transition-colors"
                          title="Open PDF"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{t('Open PDF', 'PDF দেখুন')}</span>
                        </a>
                      )}
                      {isAdminLoggedIn && (
                        <>
                          <button
                            onClick={() => openEditModal('news', item)}
                            className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 text-slate-700 dark:text-slate-200 rounded-lg flex items-center gap-1 text-xs font-bold transition-colors"
                            title="Edit News"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>{t('Edit', 'সম্পাদনা')}</span>
                          </button>
                          <button
                            onClick={() => deleteNewsItem(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                            title="Delete Notice"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. EVENTS MANAGER */}
          {activeAdminTab === 'events' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    {t('Events & RSVPs Manager', 'ইভেন্ট ও ক্যালেন্ডার ব্যবস্থাপনা')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('Create or edit events. Choose between Public Events or Members Only access.', 'ইভেন্ট তৈরি বা এডিট করুন। সার্বজনীন অথবা শুধুমাত্র সদস্যদের জন্য অপশন নির্বাচন করুন।')}
                  </p>
                </div>
                {isAdminLoggedIn && (
                  <button
                    onClick={() => openCreateModal('event')}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('Add New Event', 'নতুন ইভেন্ট যোগ')}</span>
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {events.map(ev => (
                  <div key={ev.id} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-emerald-200 dark:hover:border-slate-700 transition-all">
                    <div className="flex items-start gap-4">
                      {ev.image ? (
                        <img src={ev.image} alt={ev.title} className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-800" />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-emerald-50 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-base shrink-0">
                          📅
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded">
                            {t(ev.category, ev.categoryBn || getEventCategoryBn(ev.category))}
                          </span>
                          {ev.visibility === 'members_only' ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded flex items-center gap-1">
                              <span>🔒</span>
                              <span>{t('Members Only', 'শুধুমাত্র সদস্য')}</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded">
                              {t('Public Event', 'সার্বজনীন')}
                            </span>
                          )}
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{ev.date} · {ev.time}</span>
                        </div>
                        <h4 className="font-bold text-base text-slate-900 dark:text-slate-100">{ev.title}</h4>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {ev.location} · <strong className="text-emerald-700 dark:text-emerald-400">{ev.rsvps.length} RSVPs</strong> ({ev.rsvps.slice(0, 3).join(', ')}{ev.rsvps.length > 3 ? '...' : ''})
                        </div>
                      </div>
                    </div>

                    {isAdminLoggedIn && (
                      <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0">
                        <button
                          onClick={() => openEditModal('event', ev)}
                          className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 text-slate-700 dark:text-slate-200 rounded-lg flex items-center gap-1.5 text-xs font-bold transition-colors"
                          title="Edit Event"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>{t('Edit', 'সম্পাদনা')}</span>
                        </button>
                        <button
                          onClick={() => deleteEvent(ev.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                          title="Delete Event"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. JOIN APPLICATIONS */}
          {activeAdminTab === 'requests' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950 dark:text-slate-100">
                    {t('Membership Applications', 'সদস্যপদ আবেদনসমূহ')}
                  </h2>
                  <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                    {t('Review inquiries and approve applicants into active registered members.', 'আবেদন পর্যালোচনা করে অ্যাক্টিভ সদস্য হিসেবে অনুমোদন দিন।')}
                  </p>
                </div>
                <span className="self-start sm:self-auto px-3 py-1 bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-300 text-xs font-bold rounded-lg shrink-0">
                  {pendingRequests.length} {t('Pending Review', 'টি অপেক্ষমান')}
                </span>
              </div>

              {joinRequests.length === 0 ? (
                <div className="py-12 text-center text-slate-700 dark:text-slate-400 text-xs">
                  {t('No join applications yet.', 'এখনো কোনো আবেদন জমা হয়নি।')}
                </div>
              ) : (
                <div className="space-y-4">
                  {joinRequests.map(req => (
                    <div
                      key={req.id}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-3 ${
                        req.status === 'Pending'
                          ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900'
                          : req.status === 'Approved'
                          ? 'bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 opacity-60'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-base text-slate-950 dark:text-slate-100">{req.name}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              req.status === 'Pending'
                                ? 'bg-amber-100 text-amber-950'
                                : req.status === 'Approved'
                                ? 'bg-emerald-100 text-emerald-950'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                            }`}>
                              {req.status}
                            </span>
                            <span className="text-xs text-rose-700 font-bold">
                              🩸 {req.bloodGroup}
                            </span>
                          </div>
                          <div className="text-xs text-slate-800 dark:text-slate-400 mt-0.5 break-words">
                            {req.village} · {req.phone} · {req.email} · Applied on {req.date}
                          </div>
                        </div>

                        {isAdminLoggedIn && req.status === 'Pending' && (
                          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
                            <button
                              onClick={() => approveJoinRequest(req.id, 'Member')}
                              className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-xs transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{t('Approve Member', 'অনুমোদন দিন')}</span>
                            </button>
                            <button
                              onClick={() => rejectJoinRequest(req.id)}
                              className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950 hover:bg-rose-100 text-rose-800 dark:text-rose-300 font-semibold text-xs rounded-xl transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>{t('Reject', 'বাতিল')}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-2 text-xs bg-white/80 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700">
                        <div>
                          <strong className="text-slate-900 dark:text-slate-300">{t('Skills:', 'দক্ষতা:')}</strong>{' '}
                          <span className="text-slate-800 dark:text-slate-400">{req.skills || 'Not specified'}</span>
                        </div>
                        <div>
                          <strong className="text-slate-900 dark:text-slate-300">{t('Interests:', 'আগ্রহ:')}</strong>{' '}
                          <span className="text-slate-800 dark:text-slate-400">{req.interests || 'Not specified'}</span>
                        </div>
                        <div className="sm:col-span-2 pt-1 border-t border-slate-100 dark:border-slate-700">
                          <strong className="text-slate-900 dark:text-slate-300">{t('Reason for Joining:', 'যোগদানের উদ্দেশ্য:')}</strong>{' '}
                          <span className="text-slate-800 dark:text-slate-400">{req.reason}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. PROJECTS TRACKER */}
          {activeAdminTab === 'projects' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950 dark:text-slate-100">
                    {t('Village Projects Tracker', 'গ্রাম উন্নয়ন উদ্যোগসমূহ')}
                  </h2>
                  <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                    {t('Track Greener Gaira tree planting, tutoring circles, and youth cleanups.', 'উদ্যোগের অগ্রগতি ও স্বেচ্ছাসেবক তালিকা আপডেট করুন।')}
                  </p>
                </div>
                {isAdminLoggedIn && (
                  <button
                    onClick={() => openCreateModal('project')}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs shrink-0 w-full sm:w-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('New Project', 'নতুন উদ্যোগ')}</span>
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {projects.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl">
                    {t('No community projects added yet. Click "New Project" to launch one.', 'এখনো কোনো প্রকল্প যুক্ত হয়নি। নতুন প্রকল্প যোগ করতে "নতুন উদ্যোগ" বোতামে ক্লিক করুন।')}
                  </div>
                ) : projects.map(proj => (
                  <div key={proj.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-teal-100 dark:bg-teal-950 text-teal-900 dark:text-teal-300 rounded">{proj.category}</span>
                        <span className="text-xs text-slate-800 dark:text-slate-400">{proj.progress}% completed</span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-950 dark:text-slate-100">{proj.title}</h4>
                      <p className="text-xs text-slate-800 dark:text-slate-400">{proj.description}</p>
                    </div>
                    {isAdminLoggedIn && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => openEditModal('project', proj)}
                          className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 text-slate-950 dark:text-slate-200 rounded-lg text-xs font-bold"
                        >
                          {t('Edit', 'এডিট')}
                        </button>
                        <button
                          onClick={() => deleteProject(proj.id)}
                          className="p-1.5 text-slate-700 dark:text-slate-400 hover:text-rose-600 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. GALLERY ALBUMS */}
          {activeAdminTab === 'gallery' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950 dark:text-slate-100">
                    {t('Photo Gallery Management', 'ফটো গ্যালারি ফটো আপলোড')}
                  </h2>
                  <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                    {t('Add authentic village photos directly from your phone or PC.', 'গ্রামের সুন্দর মুহূর্ত ও যুব কার্যক্রমের ছবি সরাসরি আপলোড করুন।')}
                  </p>
                </div>
                {isAdminLoggedIn && (
                  <button
                    onClick={() => openCreateModal('gallery')}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs shrink-0 w-full sm:w-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('Upload Photo', 'ফটো আপলোড')}</span>
                  </button>
                )}
              </div>

              {gallery.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl">
                  {t('No photos uploaded yet. Click "Upload Photo" to add community memories.', 'এখনো কোনো ছবি আপলোড করা হয়নি। ছবি যুক্ত করতে "ফটো আপলোড" বোতামে ক্লিক করুন।')}
                </div>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {gallery.map(img => (
                  <div
                    key={img.id}
                    className="group rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 flex flex-col shadow-2xs"
                  >
                    <div className="relative aspect-4/3 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <img src={img.image} alt={img.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-md text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                        {t(img.category, img.categoryBn || getGalleryCategoryBn(img.category))}
                      </span>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="font-bold text-xs text-slate-950 dark:text-slate-100 leading-snug line-clamp-2">
                          {t(img.title, img.titleBn || img.title)}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                          {img.date}
                        </div>
                      </div>
                      {isAdminLoggedIn && (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
                          <button
                            type="button"
                            onClick={() => openEditModal('gallery', img)}
                            className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                            <span>{t('Edit', 'এডিট')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteGalleryItem(img.id)}
                            className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                            title={t('Delete photo', 'মুছুন')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t('Delete', 'মুছুন')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* 8. CONTACT INQUIRIES */}
          {activeAdminTab === 'messages' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950 dark:text-slate-100">
                    {t('Visitor & Member Inquiries', 'বার্তা ও যোগাযোগ ইনবক্স')}
                  </h2>
                  <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                    {t('Messages sent from website contact form or well-wishers.', 'ওয়েবসাইট ভিজিটরদের বার্তা ও সহযোগিতার প্রস্তাব।')}
                  </p>
                </div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-400">
                  {messages.length} {t('Messages', 'টি বার্তা')}
                </span>
              </div>

              <div className="space-y-4">
                {messages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl">
                    {t('No messages or inquiries received yet.', 'এখনো কোনো বার্তা বা যোগাযোগ আসেনি।')}
                  </div>
                ) : messages.map(msg => {
                  const isGmailSub = typeof msg.message === 'string' && msg.message.startsWith('[GMAIL_SUBSCRIBER]');
                  return (
                    <div key={msg.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-bold text-sm text-slate-950 dark:text-slate-100">{msg.name}</span>
                          <span className="text-xs text-slate-700 dark:text-slate-400 break-all">({msg.contact})</span>
                          {isGmailSub && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                              {t('Gmail Alert Subscriber', 'Gmail সাবস্ক্রাইবার')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] text-slate-700 dark:text-slate-400">{msg.date}</span>
                          {isAdminLoggedIn && (
                            <button
                              onClick={() => deleteMessage(msg.id)}
                              className="text-slate-700 dark:text-slate-400 hover:text-rose-600 p-1"
                              aria-label={`Delete message from ${msg.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-900 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                        {isGmailSub
                          ? t(
                              'Subscribed for automatic Gmail alerts (Notice, News, Event & Project).',
                              'নতুন নোটিশ, নিউজ, ইভেন্ট ও প্রজেক্টের Gmail নোটিফিকেশনের জন্য সাবস্ক্রাইব করেছেন।'
                            )
                          : msg.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. SETTINGS */}
          {activeAdminTab === 'settings' && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {t('Community Organization Profile', 'কমিউনিটি পরিচিতি সেটিংস')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('Update village address, phone, Gmail, and organizational background.', 'সংস্থার নাম, ঠিকানা, ফোন, Gmail ও পরিচিতি সম্পাদনা করুন।')}
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!isAdminLoggedIn) return;
                  void updateSettings({
                    name: settingsForm.name.trim() || settings.name,
                    nameBn: settingsForm.nameBn.trim(),
                    village: settingsForm.village.trim() || settings.village,
                    address: settingsForm.address.trim(),
                    phone: settingsForm.phone.trim(),
                    email: settingsForm.email.trim(),
                    facebookUrl: settingsForm.facebookUrl.trim(),
                    whatsapp: settingsForm.whatsapp.trim(),
                    about: settingsForm.about.trim(),
                    aboutBn: settingsForm.aboutBn.trim(),
                    fontStyle: settingsForm.fontStyle,
                  }).catch(() => {
                    showToast(
                      t('Could not save settings to cloud database.', 'ক্লাউড ডেটাবেসে সেটিংস সংরক্ষণ করা যায়নি।'),
                      'warning'
                    );
                  });
                }}
                className="space-y-4 text-xs"
              >
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Organization Name (English)</label>
                    <input
                      type="text"
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.name}
                      onChange={e => setSettingsForm(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">সংস্থার নাম (বাংলা)</label>
                    <input
                      type="text"
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.nameBn}
                      onChange={e => setSettingsForm(prev => ({ ...prev, nameBn: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Village & Address', 'গ্রাম ও ঠিকানা')}
                    </label>
                    <input
                      type="text"
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.address}
                      onChange={e => setSettingsForm(prev => ({ ...prev, address: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Contact Phone', 'যোগাযোগের ফোন নম্বর')}
                    </label>
                    <input
                      type="text"
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.phone}
                      onChange={e => setSettingsForm(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Official Gmail / Email', 'অফিসিয়াল Gmail / ইমেইল')}
                    </label>
                    <input
                      type="email"
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.email}
                      onChange={e => setSettingsForm(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="salmikkhang@gmail.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Primary Village / Area', 'মূল গ্রাম / এলাকা')}
                    </label>
                    <input
                      type="text"
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.village}
                      onChange={e => setSettingsForm(prev => ({ ...prev, village: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Facebook Page / Group URL', 'ফেসবুক পেজ / গ্রুপ লিঙ্ক')}
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.facebookUrl}
                      onChange={e => setSettingsForm(prev => ({ ...prev, facebookUrl: e.target.value }))}
                      placeholder="https://facebook.com/salmikkhang"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('WhatsApp Number or Group/Chat Link', 'হোয়াটসঅ্যাপ নম্বর বা লিঙ্ক')}
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.whatsapp}
                      onChange={e => setSettingsForm(prev => ({ ...prev, whatsapp: e.target.value }))}
                      placeholder="+880 1712-345678 or https://wa.me/..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('About / Mission (English)', 'আমাদের লক্ষ্য ও পরিচিতি (ইংরেজি)')}
                    </label>
                    <textarea
                      rows={3}
                      maxLength={600}
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.about}
                      onChange={e => setSettingsForm(prev => ({ ...prev, about: e.target.value }))}
                      placeholder={t('Describe Salmikkhang community mission in English...', 'ইংরেজিতে সংগঠনের লক্ষ্য ও পরিচিতি লিখুন...')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('About / Mission (বাংলা)', 'আমাদের লক্ষ্য ও পরিচিতি (বাংলা)')}
                    </label>
                    <textarea
                      rows={3}
                      maxLength={600}
                      disabled={!isAdminLoggedIn}
                      value={settingsForm.aboutBn}
                      onChange={e => setSettingsForm(prev => ({ ...prev, aboutBn: e.target.value }))}
                      placeholder={t('Describe Salmikkhang community mission in Bangla...', 'বাংলায় সংগঠনের লক্ষ্য ও পরিচিতি লিখুন...')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                {isAdminLoggedIn && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={resetAllData}
                        className="px-4 py-2 bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-xs font-bold rounded-xl"
                      >
                        {t('Delete Old Demo Data', 'পুরনো ডেমো ডাটা মুছুন')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void restoreFromPreviousDatabase()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-xl transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{t('Restore Previous DB Data', 'আগের ডাটাবেজের তথ্য পুনরুদ্ধার')}</span>
                      </button>
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs"
                    >
                      {t('Save Settings', 'সংরক্ষণ করুন')}
                    </button>
                  </div>
                )}
              </form>

              <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div>
                  <h3 className="font-extrabold text-base text-slate-950 dark:text-slate-100">
                    {t('Website Typography & Font Style', 'ওয়েবসাইটের লেখার ফন্ট স্টাইল')}
                  </h3>
                  <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
                    {t(
                      'Choose a bilingual English & Bengali font pairing for the entire website. Changes apply immediately for all visitors.',
                      'পুরো ওয়েবসাইটের ইংরেজি ও বাংলা লেখার জন্য সুন্দর ফন্ট স্টাইল বেছে নিন। পরিবর্তন সাথে সাথে সবার জন্য কার্যকর হবে।'
                    )}
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {WEBSITE_FONT_PRESETS.map((preset) => {
                    const isSelected = settingsForm.fontStyle === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={!isAdminLoggedIn}
                        onClick={() => {
                          if (!isAdminLoggedIn) return;
                          setSettingsForm(prev => ({ ...prev, fontStyle: preset.id }));
                          void updateSettings({ fontStyle: preset.id }).catch(() => {
                            showToast(
                              t('Could not save font style to cloud database.', 'ফন্ট স্টাইল ক্লাউড ডেটাবেসে সংরক্ষণ করা যায়নি।'),
                              'warning'
                            );
                          });
                        }}
                        className={`text-left p-4 rounded-2xl border transition-all disabled:opacity-75 disabled:cursor-not-allowed ${
                          isSelected
                            ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-500/20'
                            : 'bg-white/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-emerald-400/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className={`text-lg font-bold text-slate-950 dark:text-white ${preset.previewClass}`}>
                              Salmikkhang · সালমিকখাং
                            </div>
                            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                              {t(preset.nameEn, preset.nameBn)}
                            </div>
                          </div>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-bold shrink-0">
                              <Check className="w-3 h-3" />
                              {t('Active', 'চালু')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mt-1.5">
                          {t(preset.descEn, preset.descBn)}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-2">
                          {preset.pairLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <BackgroundSettings readOnly={isPresidentViewOnly} />
            </div>
          )}

        </div>
      </div>

      {/* Admin Item Creation / Edit Modal */}
      {modalMode && modalTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-extrabold text-base text-slate-950 dark:text-slate-100">
                {modalMode === 'create' ? t('Add New ', 'নতুন যোগ করুন: ') : t('Edit ', 'সম্পাদনা: ')}
                {modalTarget === 'event'
                  ? t('Event', 'অনুষ্ঠান')
                  : modalTarget === 'member'
                  ? t('Member', 'সদস্য')
                  : modalTarget === 'gallery'
                  ? t('Gallery Photo', 'গ্যালারির ছবি')
                  : modalTarget === 'news'
                  ? t('News & Notice', 'খবর ও নোটিশ')
                  : t('Project', 'উদ্যোগ')}
              </h3>
              <button
                onClick={() => setModalMode(null)}
                className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
              
              {/* Event Visibility Selector (Public vs Members Only) */}
              {modalTarget === 'event' && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="block font-bold text-slate-900 dark:text-slate-200 text-xs">
                    {t('Event Visibility & Audience *', 'অনুষ্ঠানের দর্শক / অ্যাক্সেস *')}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2.5 transition-all ${
                      formData.visibility !== 'members_only'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-300 font-bold ring-1 ring-emerald-500'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      <input
                        type="radio"
                        name="visibility"
                        value="public"
                        checked={formData.visibility !== 'members_only'}
                        onChange={() => setFormData({ ...formData, visibility: 'public' })}
                        className="accent-emerald-600"
                      />
                      <div>
                        <div className="text-xs font-bold">{t('Public Event', 'সার্বজনীন')}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                          {t('Visible to all visitors', 'সবাই দেখতে পাবে')}
                        </div>
                      </div>
                    </label>

                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2.5 transition-all ${
                      formData.visibility === 'members_only'
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-950 dark:text-amber-300 font-bold ring-1 ring-amber-500'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      <input
                        type="radio"
                        name="visibility"
                        value="members_only"
                        checked={formData.visibility === 'members_only'}
                        onChange={() => setFormData({ ...formData, visibility: 'members_only' })}
                        className="accent-amber-600"
                      />
                      <div>
                        <div className="text-xs font-bold flex items-center gap-1">
                          <span>🔒</span>
                          <span>{t('Members Only', 'শুধুমাত্র সদস্য')}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                          {t('Only registered members see this', 'শুধু সদস্যদের তালিকায় যাবে')}
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* MEMBER REGISTRATION FORM (Admin only) */}
              {modalTarget === 'member' && (
                <>
                  <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-300">
                    <p className="font-bold text-xs">
                      {t('Admin-Only Member Registration', 'অ্যাডমিন নিয়ন্ত্রিত সদস্য নিবন্ধন')}
                    </p>
                    <p className="text-[11px] opacity-90 mt-0.5">
                      {t(
                        'Register youth member into the cloud database. Enter their Gmail address so they can sign in securely with Google.',
                        'সদস্যের তথ্য ক্লাউড ডেটাবেসে যুক্ত করুন। সদস্যের Gmail ঠিকানা দিলে তারা Google দিয়ে নিরাপদে লগইন করতে পারবেন।'
                      )}
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Member Full Name *', 'সদস্যের পুরো নাম *')}
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name || ''}
                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Blancho Nokrek"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Assigned Role *', 'সংস্থার পদবি *')}
                      </label>
                      <select
                        value={formData.role || 'Member'}
                        onChange={e => setFormData({ ...formData, role: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                      >
                        <option value="Admin">Admin (অ্যাডমিন - Full Control)</option>
                        <option value="President">President (সভাপতি)</option>
                        <option value="Vice President">Vice President (সহ-সভাপতি)</option>
                        <option value="General Secretary">General Secretary (সাধারণ সম্পাদক)</option>
                        <option value="Joint Secretary">Joint Secretary (যুগ্ম সাধারণ সম্পাদক)</option>
                        <option value="Cashier">Cashier (কোষাধ্যক্ষ - Funds)</option>
                        <option value="Assistant Cashier">Assistant Cashier (সহকারী ক্যাশিয়ার - Funds)</option>
                        <option value="Data Collector">Data Collector (তথ্য সংগ্রাহক - Census)</option>
                        <option value="Organizing Secretary">Organizing Secretary (সাংগঠনিক সম্পাদক)</option>
                        <option value="Publicity Secretary">Publicity Secretary (প্রচার সম্পাদক)</option>
                        <option value="Sports & Cultural Secretary">Sports & Cultural Secretary (ক্রীড়া সম্পাদক)</option>
                        <option value="Social Welfare Secretary">Social Welfare Secretary (সমাজকল্যাণ সম্পাদক)</option>
                        <option value="Education & Library Secretary">Education & Library Secretary (শিক্ষা সম্পাদক)</option>
                        <option value="Youth Coordinator">Youth Coordinator (যুব সমন্বয়ক)</option>
                        <option value="Executive Member">Executive Member (কার্যনির্বাহী সদস্য)</option>
                        <option value="Advisor">Advisor (উপদেষ্টা)</option>
                        <option value="Volunteer">Volunteer (স্বেচ্ছাসেবক)</option>
                        <option value="Member">Member (সাধারণ সদস্য)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Email Address *', 'ইমেইল অ্যাড্রেস *')}
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email || ''}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                        placeholder="member@example.com"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Mobile Phone *', 'মোবাইল নম্বর *')}
                      </label>
                      <input
                        type="tel"
                        required
                        value={formData.phone || ''}
                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="+880 1712-XXXXXX"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Member Status *', 'সদস্যের অবস্থা *')}
                      </label>
                      <select
                        value={formData.status || 'Active'}
                        onChange={e => setFormData({ ...formData, status: e.target.value as MemberStatus })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                      >
                        {MEMBER_STATUS_OPTIONS.map(st => {
                          const meta = getMemberStatusMeta(st);
                          return (
                            <option key={st} value={st}>
                              {meta.labelEn} ({meta.labelBn})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Village *', 'গ্রাম *')}
                      </label>
                      <select
                        value={formData.village || 'Gaira'}
                        onChange={e => setFormData({ ...formData, village: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      >
                        <option value="Gaira">Gaira (গাইরা)</option>
                        <option value="Jolchotro">Jolchotro (জলছত্র)</option>
                        <option value="Madhupur">Madhupur (মধুপুর)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Blood Group *', 'রক্তের গ্রুপ *')}
                      </label>
                      <select
                        value={formData.bloodGroup || 'O+'}
                        onChange={e => setFormData({ ...formData, bloodGroup: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 font-bold"
                      >
                        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(b => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Skills (comma-separated)', 'দক্ষতাসমূহ')}
                    </label>
                    <input
                      type="text"
                      value={formData.skills || ''}
                      onChange={e => setFormData({ ...formData, skills: e.target.value })}
                      placeholder="Tree Plantation, Football, First Aid, Tutoring"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Bio / Note', 'পরিচিতি')}
                    </label>
                    <textarea
                      rows={2}
                      value={formData.bio || ''}
                      onChange={e => setFormData({ ...formData, bio: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              {/* NON-MEMBER FIELDS (News, Events, Projects, Gallery) */}
              {modalTarget !== 'member' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Title (English) *</label>
                    <input
                      type="text"
                      required
                      value={formData.title || ''}
                      onChange={e => setFormData({ ...formData, title: e.target.value })}
                      placeholder="e.g. Village Clean-up or Annual Football Match"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">শিরোনাম (বাংলা)</label>
                    <input
                      type="text"
                      value={formData.titleBn || ''}
                      onChange={e => setFormData({ ...formData, titleBn: e.target.value })}
                      placeholder="যেমন: পরিচ্ছন্নতা অভিযান বা ফুটবল টুর্নামেন্ট"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </>
              )}

              {/* NEWS & NOTICE SPECIFIC: AUDIENCE SELECTOR & PDF UPLOAD */}
              {modalTarget === 'news' && (
                <>
                  {/* Notice Visibility Selector (Public vs Members Only) */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                    <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                      {t('Notice Audience & Visibility *', 'নোটিশের দর্শক ও দৃশ্যমানতা *')}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2.5 transition-all ${
                        formData.visibility !== 'members_only'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-300 font-bold ring-1 ring-emerald-500'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        <input
                          type="radio"
                          name="news_visibility"
                          value="public"
                          checked={formData.visibility !== 'members_only'}
                          onChange={() => setFormData({ ...formData, visibility: 'public' })}
                          className="accent-emerald-600"
                        />
                        <div>
                          <div className="text-xs font-bold">{t('Public Notice', 'সার্বজনীন')}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                            {t('Visible to all visitors on website', 'মূল ওয়েবসাইটে সবাই দেখতে পাবে')}
                          </div>
                        </div>
                      </label>

                      <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2.5 transition-all ${
                        formData.visibility === 'members_only'
                          ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-950 dark:text-amber-300 font-bold ring-1 ring-amber-500'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        <input
                          type="radio"
                          name="news_visibility"
                          value="members_only"
                          checked={formData.visibility === 'members_only'}
                          onChange={() => setFormData({ ...formData, visibility: 'members_only' })}
                          className="accent-amber-600"
                        />
                        <div>
                          <div className="text-xs font-bold flex items-center gap-1">
                            <span>🔒</span>
                            <span>{t('Members Only', 'শুধুমাত্র সদস্য')}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                            {t('Private; only visible inside Member Portal', 'গোপনীয়; শুধু সদস্যদের পোর্টালে যাবে')}
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Preset', 'ক্যাটাগরি পছন্দ')}
                      </label>
                      <select
                        value={isPresetNewsCategory(formData.category) ? formData.category : '__custom__'}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === '__custom__') return;
                          setFormData({
                            ...formData,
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
                        {!isPresetNewsCategory(formData.category) && (
                          <option value="__custom__">
                            {t('Custom Category', 'কাস্টম ক্যাটাগরি')} ({formData.category || '...'})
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
                        value={formData.category || ''}
                        onChange={e => setFormData({ ...formData, category: e.target.value })}
                        placeholder="e.g. Notice, News, Scholarship"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Label (বাংলা)', 'ক্যাটাগরি (বাংলা)')}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={formData.categoryBn || ''}
                        onChange={e => setFormData({ ...formData, categoryBn: e.target.value })}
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
                        value={formData.date || ''}
                        onChange={e => setFormData({ ...formData, date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {/* DEDICATED PDF FILE UPLOAD */}
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-rose-600" />
                        <span>{t('Official Circular / PDF Document (Upload)', 'অফিসিয়াল পরিপত্র / PDF ফাইল আপলোড')}</span>
                      </label>
                      {formData.pdfAttachment && (
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, pdfAttachment: undefined })}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          {t('Remove PDF', 'PDF বাতিল')}
                        </button>
                      )}
                    </div>

                    {formData.pdfAttachment ? (
                      <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 truncate">
                          <div className="w-9 h-9 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0 font-bold text-xs">
                            PDF
                          </div>
                          <div className="truncate">
                            <div className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">{formData.pdfAttachment.fileName}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">{formData.pdfAttachment.fileSize} · {t('Attached for all members', 'সকল সদস্যদের জন্য সংযুক্ত')}</div>
                          </div>
                        </div>
                        <a
                          href={formData.pdfAttachment.dataUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold shrink-0"
                        >
                          {t('Test Open', 'খুলুন')}
                        </a>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-rose-200 hover:border-rose-400 dark:border-slate-700 bg-rose-50/40 dark:bg-slate-800/40 rounded-xl p-4 text-center cursor-pointer transition-colors block">
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={handlePdfFileUpload}
                          className="sr-only"
                        />
                        <Upload className="w-5 h-5 text-rose-600 mx-auto mb-1.5" />
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {t('Click to upload official PDF notice / circular', 'অফিসিয়াল PDF নোটিশ আপলোড করতে ক্লিক করুন')}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {t('Attached PDF will trigger an instant notification to all registered members', 'PDF আপলোড করলে স্বয়ংক্রিয়ভাবে সকল সদস্যদের নিকট নোটিফিকেশন যাবে')}
                        </div>
                      </label>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Summary</label>
                    <textarea
                      rows={2}
                      value={formData.summary || ''}
                      onChange={e => setFormData({ ...formData, summary: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Full Content</label>
                    <textarea
                      rows={4}
                      value={formData.content || ''}
                      onChange={e => setFormData({ ...formData, content: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              {modalTarget === 'event' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Preset', 'ক্যাটাগরি পছন্দ')}
                      </label>
                      <select
                        value={isPresetEventCategory(formData.category) ? formData.category : '__custom__'}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === '__custom__') return;
                          setFormData({
                            ...formData,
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
                        {!isPresetEventCategory(formData.category) && (
                          <option value="__custom__">
                            {t('Custom Category', 'কাস্টম ক্যাটাগরি')} ({formData.category || '...'})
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
                        value={formData.category || ''}
                        onChange={e => setFormData({ ...formData, category: e.target.value })}
                        placeholder="e.g. Meeting, Sports, Workshop"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Category Label (বাংলা)', 'ক্যাটাগরি (বাংলা)')}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={formData.categoryBn || ''}
                        onChange={e => setFormData({ ...formData, categoryBn: e.target.value })}
                        placeholder="যেমন: সভা, খেলাধুলা, কর্মশালা"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('Event Status', 'ইভেন্টের অবস্থা')}
                      </label>
                      <select
                        value={formData.status || 'Upcoming'}
                        onChange={e => setFormData({ ...formData, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                      >
                        <option value="Upcoming">{t('Upcoming', 'আসন্ন')}</option>
                        <option value="Planning">{t('Planning', 'পরিকল্পনাধীন')}</option>
                        <option value="Past">{t('Past', 'সম্পন্ন')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Date</label>
                      <input
                        type="date"
                        value={formData.date || ''}
                        onChange={e => setFormData({ ...formData, date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Time</label>
                      <input
                        type="text"
                        value={formData.time || ''}
                        onChange={e => setFormData({ ...formData, time: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Location</label>
                    <input
                      type="text"
                      value={formData.location || ''}
                      onChange={e => setFormData({ ...formData, location: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={formData.description || ''}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              {modalTarget === 'project' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={formData.description || ''}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Progress %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={formData.progress || 0}
                        onChange={e => setFormData({ ...formData, progress: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Volunteers Needed</label>
                      <input
                        type="number"
                        value={formData.volunteersNeeded || 10}
                        onChange={e => setFormData({ ...formData, volunteersNeeded: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </>
              )}

              {modalTarget === 'gallery' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Homepage Category *', 'হোমপেজ ক্যাটাগরি *')}
                    </label>
                    <select
                      required
                      value={formData.category || 'Landscape'}
                      onChange={e => {
                        const selected = e.target.value;
                        setFormData({
                          ...formData,
                          category: selected,
                          categoryBn: getGalleryCategoryBn(selected)
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                    >
                      {GALLERY_CATEGORIES.map(cat => (
                        <option key={cat.value} value={cat.value}>
                          {cat.labelEn} ({cat.labelBn})
                        </option>
                      ))}
                      {formData.category &&
                        !GALLERY_CATEGORIES.some(
                          c => c.value.toLowerCase() === String(formData.category).toLowerCase()
                        ) && (
                          <option value={formData.category}>
                            {formData.category}
                            {formData.categoryBn ? ` (${formData.categoryBn})` : ''}
                          </option>
                        )}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Date *', 'তারিখ *')}
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.date || ''}
                      onChange={e => setFormData({ ...formData, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {/* REAL PHOTO UPLOAD PICKER (Replaces URL restriction) */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-700 dark:text-slate-300">
                    {modalTarget === 'member'
                      ? t('Member Profile Photo (Upload from device)', 'সদস্যের ছবি আপলোড (ডিভাইস থেকে)')
                      : t('Photo / Image (Upload from device) *', 'ছবি / ফটো আপলোড (ডিভাইস থেকে) *')}
                  </label>
                  {(formData.image || formData.avatar) && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, image: '', avatar: '' })}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      {t('Remove photo', 'ছবি বাতিল')}
                    </button>
                  )}
                </div>

                {(formData.image || formData.avatar) ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 max-h-48 group">
                    <img
                      src={formData.image || formData.avatar}
                      alt="Uploaded preview"
                      className="w-full h-44 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/35 sm:bg-black/40 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <label className="px-3 py-1.5 !bg-white !text-slate-900 rounded-lg text-xs font-bold cursor-pointer hover:bg-slate-100 shadow-md flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{t('Change Photo', 'ছবি পরিবর্তন')}</span>
                        <input
                          type="file"
                          accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif"
                          className="sr-only"
                          onChange={handleImageFileUpload}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleImageDrop}
                    className="border-2 border-dashed border-emerald-300 dark:border-slate-700 hover:border-emerald-500 bg-emerald-50/40 dark:bg-slate-800/40 rounded-2xl p-5 text-center cursor-pointer transition-colors block"
                  >
                    <input
                      type="file"
                      accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif"
                      onChange={handleImageFileUpload}
                      className="sr-only"
                    />
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center justify-center mx-auto mb-2 shadow-2xs">
                      <Upload className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                    </div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {t('Click or drag photo here to upload', 'ছবি আপলোড করতে এখানে ক্লিক করুন')}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('Select any photo from your phone or PC', 'আপনার ফোন বা কম্পিউটার থেকে ছবি বাছুন')} (PNG, JPG, WEBP)
                    </div>
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  {t('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs"
                >
                  {modalMode === 'edit'
                    ? t('Update Changes', 'হালনাগাদ করুন')
                    : modalTarget === 'member'
                    ? t('Register Member', 'সদস্য নিবন্ধন করুন')
                    : t('Save Item', 'সংরক্ষণ করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingMember && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-rose-700 dark:text-rose-400">
                {t('Remove Member from Directory', 'সদস্যকে তালিকা থেকে মুছুন')}
              </h3>
              <button
                onClick={() => setDeletingMember(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {t(
                `Are you sure you want to remove "${deletingMember.name}" (${deletingMember.role}) from the community directory?`,
                `আপনি কি "${deletingMember.name}" (${deletingMember.role})-কে কমিউনিটি তালিকা থেকে মুছে ফেলতে চান?`
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingMember(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {t('Cancel', 'বাতিল')}
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteMember(deletingMember.id);
                  setDeletingMember(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('Remove Member', 'সদস্য মুছুন')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <NoticePrintModal notice={printingNotice} onClose={() => setPrintingNotice(null)} />

    </div>
  );
};
