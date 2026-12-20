import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  ACTIVE_FIREBASE_PROJECT_ID,
  BOOTSTRAP_ADMIN_EMAIL,
  isBootstrapAdminEmail,
  OperationType,
  handleFirestoreError,
  isFirestoreConnectivityOrQuotaError,
  isFirestoreInternalAssertionError,
} from '../lib/firebase';
import { detectEmbeddedIframe } from '../lib/firebaseTransport';
import { classifyGoogleAuthError } from '../lib/googleAuthFlow';
import { hydrateMemberStatus, normalizeMemberStatus } from '../lib/memberStatus';
import logoImg from '../assets/images/logo.png';
import {
  nextSequentialCode,
  parseTagList,
  resolvePortalAccessOutcome,
  translateWithFallback,
  type MemberAccessNoticeStatus,
} from '../lib/memberAccess';
import { ensureOptionalFontLoaded } from '../lib/scrollSmooth';
import { sortDiscussionsNewestFirst } from '../lib/discussionSort';
import {
  cleanObj,
  clampStr,
  sanitizeId,
  toSettingsMainPayload,
  toPermissionsPayload,
  toMemberPublicPayload,
  toMemberPrivatePayload,
  toResidentPublicPayload,
  toResidentPrivatePayload,
  toNewsPayload,
  toEventPayload,
  toEventRecordPayload,
  toProjectPayload,
  toGalleryPayload,
  toFundPayload,
  toDiscussionPayload,
  toNotificationPayload,
  toJoinRequestPayload,
  toMessagePayload,
  fsSet,
  fsDelete,
  seedInitialFirestoreIfEmpty,
  ensureBootstrapAdminDirectoryRecords,
  restorePublicSnapshotToFirestore,
  importBackupBundleToFirestore,
  purgeLegacyDemoFirestoreData,
  syncMemberRoleGrant,
  removeMemberRoleGrant,
} from '../lib/firestoreSync';
import {
  EMPTY_PERMISSIONS_CONFIG,
  applyMemberPermissionToggle,
  applyRolePermissionToggle,
  clearMemberOverrides,
  clearRoleOverrides,
  resolveEffectivePermission,
  sanitizeCustomPermissionsMap,
  sanitizeDynamicPermissionsConfig,
  type CustomPermissionsMap,
  type DynamicPermissionsConfig,
  type PermissionKey,
} from '../lib/permissions';
import {
  fetchPreviousDbPublicSnapshot,
  parseBackupImportBundle,
  PREVIOUS_FIREBASE_PROJECT_ID,
  type PreviousDbPublicSnapshot,
} from '../lib/legacyDbSync';
import {
  filterOutLegacyDemoItems,
  filterOutLegacyDemoMembers,
} from '../lib/legacyDemoData';
import {
  buildDefaultSubject,
  buildDraftFromEvent,
  buildDraftFromNews,
  buildDraftFromProject,
  collectNotificationRecipients,
  DEFAULT_GMAIL_SENDER,
  type GmailNotificationDraft,
} from '../lib/gmailNotifications';
import {
  detectNewCommunityUpdates,
  dispatchDeviceNotification,
  getBrowserNotificationSupport,
  isDeviceAlertsPreferenceEnabled,
  loadSeenAlertIds,
  registerPeriodicBackgroundSync,
  requestDeviceNotificationAccess,
  saveSeenAlertIds,
  setDeviceAlertsPreference,
  updateAppUnreadBadge,
  type CommunityAlertCandidate,
} from '../lib/backgroundNotifications';
import {
  Member,
  Role,
  VillageResident,
  JoinRequest,
  CommunityEvent,
  NewsItem,
  Project,
  GalleryItem,
  ContactMessage,
  DiscussionPost,
  FundTransaction,
  CommunitySettings,
  Language,
  Theme,
  MemberNotification,
  EventRecord,
} from '../types';
import {
  canManageMembers as checkCanManageMembers,
} from '../data/organizationRoles';

export interface ToastInfo {
  message: string;
  type?: 'success' | 'info' | 'warning';
}

export interface MemberAccessNotice {
  email: string;
  status: MemberAccessNoticeStatus;
}

export interface AdminAccessWarning {
  email: string;
  role?: string | null;
}

interface CommunityContextType {
  // Navigation & View Mode
  currentView: 'website' | 'member' | 'admin';
  setCurrentView: (view: 'website' | 'member' | 'admin') => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (en: string, bn?: string) => string;

  // Theme (Light, Dark, System)
  theme: Theme;
  setTheme: (theme: Theme) => void;

  // Firebase Auth Session
  firebaseUser: User | null;
  authLoading: boolean;
  authPopupPending: boolean;
  authPopupBlockedInFrame: boolean;
  authError: string | null;
  clearAuthError: () => void;
  memberAccessNotice: MemberAccessNotice | null;
  clearMemberAccessNotice: () => void;
  adminAccessWarning: AdminAccessWarning | null;
  clearAdminAccessWarning: () => void;
  loginWithGoogle: (options?: { silentSuccessToast?: boolean; targetPortal?: 'member' | 'admin' }) => Promise<boolean>;
  verifyExistingGoogleSession: (targetPortal: 'member' | 'admin') => Promise<boolean>;
  logoutGoogle: () => Promise<void>;

  // Active Member Session & Auth
  currentMember: Member | null;
  previewMemberId: string | null;
  isMemberSessionUnlocked: boolean;
  loginAsMember: () => boolean | Promise<boolean>;
  logoutMember: () => void;
  quickSwitchMember: (memberId: string) => void;
  resetPreviewMember: () => void;

  // Admin Session & Auth
  isAdminLoggedIn: boolean;
  isAdminSessionUnlocked: boolean;
  canViewAdminPanel: boolean;
  isPresidentViewOnly: boolean;
  adminLogin: () => boolean | Promise<boolean>;
  adminLogout: () => void;
  registerMemberByAdmin: (data: {
    name: string;
    email: string;
    phone: string;
    role: Member['role'];
    status?: Member['status'];
    village: string;
    bloodGroup: string;
    skills?: string[];
    interests?: string[];
    avatar?: string;
    bio?: string;
  }) => void;

  // Role & Dynamic Permissions
  permissionsConfig: DynamicPermissionsConfig;
  canManageFundsPermission: () => boolean;
  canCollectDataPermission: () => boolean;
  canManageNoticesPermission: () => boolean;
  canManageEventsPermission: () => boolean;
  canManageProjectsPermission: () => boolean;
  canManageMembersPermission: () => boolean;
  canManageGalleryPermission: () => boolean;
  canManageEventRecordsPermission: () => boolean;
  assignMemberRole: (memberId: string, newRole: Role) => void;
  toggleRolePermission: (role: Role, permission: PermissionKey, enabled: boolean) => Promise<boolean>;
  toggleMemberPermission: (memberId: string, permission: PermissionKey, enabled: boolean) => Promise<boolean>;
  resetRolePermissions: (role: Role) => Promise<boolean>;
  resetMemberPermissions: (memberId: string) => Promise<boolean>;
  resetAllPermissions: () => Promise<boolean>;

  // Data Collections
  members: Member[];
  joinRequests: JoinRequest[];
  events: CommunityEvent[];
  eventRecords: EventRecord[];
  news: NewsItem[];
  notifications: MemberNotification[];
  markNotificationAsRead: (id: string) => void;
  clearAllNotifications: () => void;
  projects: Project[];
  gallery: GalleryItem[];
  messages: ContactMessage[];
  discussions: DiscussionPost[];
  funds: FundTransaction[];
  villageResidents: VillageResident[];
  settings: CommunitySettings;

  // Modals & Feedback
  toast: ToastInfo | null;
  showToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
  activeModal: 'join' | 'contact' | 'login' | 'rsvp' | null;
  modalPayload: any;
  openModal: (modal: 'join' | 'contact' | 'login' | 'rsvp', payload?: any) => void;
  closeModal: () => void;

  // Actions
  submitJoinRequest: (req: Omit<JoinRequest, 'id' | 'status' | 'date'>) => void;
  approveJoinRequest: (requestId: string, role?: Member['role']) => void;
  rejectJoinRequest: (requestId: string) => void;
  updateMember: (id: string, updated: Partial<Member>) => void;
  deleteMember: (id: string) => void;

  // Village Public Records (Confidential to Members & Admin; Add/Edit by Admin & Data Collector)
  addVillageResident: (resident: Omit<VillageResident, 'id' | 'residentNo' | 'collectedDate'>) => boolean;
  updateVillageResident: (id: string, resident: Partial<VillageResident>) => boolean;
  deleteVillageResident: (id: string) => boolean;

  // Funds & Treasury (Admin, Cashier, Assistant Cashier)
  addFundTransaction: (txn: Omit<FundTransaction, 'id'>) => boolean;
  deleteFundTransaction: (id: string) => boolean;
  updateFundTransaction: (id: string, txn: Partial<FundTransaction>) => boolean;

  submitContactMessage: (msg: Omit<ContactMessage, 'id' | 'date' | 'status'>) => void;
  markMessageStatus: (id: string, status: ContactMessage['status']) => void;
  deleteMessage: (id: string) => void;

  toggleEventRsvp: (eventId: string, userNameOrEmail: string) => void;
  addEvent: (event: Omit<CommunityEvent, 'id' | 'rsvps'>) => void;
  updateEvent: (id: string, event: Partial<CommunityEvent>) => void;
  deleteEvent: (id: string) => void;

  addEventRecord: (
    record: Omit<EventRecord, 'id' | 'recordNo' | 'attendeeMemberIds' | 'recordedBy' | 'recordedByUid' | 'createdAt'>
  ) => boolean;
  updateEventRecord: (id: string, record: Partial<EventRecord>) => boolean;
  deleteEventRecord: (id: string) => boolean;

  addNewsItem: (item: Omit<NewsItem, 'id'>) => void;
  updateNewsItem: (id: string, item: Partial<NewsItem>) => void;
  deleteNewsItem: (id: string) => void;

  addProject: (proj: Omit<Project, 'id'>) => void;
  updateProject: (id: string, proj: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  addGalleryItem: (item: Omit<GalleryItem, 'id'>) => void;
  updateGalleryItem: (id: string, item: Partial<GalleryItem>) => void;
  deleteGalleryItem: (id: string) => void;

  addDiscussionPost: (text: string, category: DiscussionPost['category']) => void;
  likeDiscussionPost: (id: string) => void;
  addDiscussionReply: (postId: string, text: string) => void;
  deleteDiscussionPost: (id: string) => void;

  updateSettings: (newSettings: Partial<CommunitySettings>) => Promise<boolean>;
  restoreFromPreviousDatabase: () => Promise<void>;
  importDataJSON: (file: File) => Promise<void>;
  resetAllData: () => void;
  exportDataJSON: () => void;

  deviceAlertsEnabled: boolean;
  deviceNotificationPermission: NotificationPermission | 'unsupported';
  enableDeviceAlerts: () => Promise<boolean>;
  disableDeviceAlerts: () => void;
}

// localStorage can throw (private mode, blocked cookies, sandboxed iframes). Never let that crash the app.
const safeStorage = {
  get(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string): void {
    try { localStorage.setItem(key, value); } catch { /* ignore */ }
  },
  remove(key: string): void {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  },
};

const STORAGE_KEY = 'salmikkhang_youth_community_v3';
const LEGACY_DEMO_PURGED_KEY = 'salmikkhang_legacy_demo_purged_v1';

const initialSettings: CommunitySettings = {
  name: 'Salmikkhang Village Youth Community',
  nameBn: 'সালমিকখাং গ্রাম যুব কমিউনিটি',
  village: 'Gaira, Jolchotro',
  address: 'Gaira, Jolchotro, Madhupur, Tangail, Bangladesh',
  phone: '+880 1314863189',
  email: 'salmikkhang@gmail.com',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61586750752469',
  whatsapp: '',
  fontStyle: 'editorial',
  motto: 'Together for a greener, kinder and stronger village',
  mottoBn: 'একত্রে আমরা আমাদের গ্রামের আরও উজ্জ্বল ও সুন্দর ভবিষ্যৎ গড়তে পারি',
  about: 'Salmikkhang is a non-political, grassroots youth organization rooted in Gaira and Jolchotro, Madhupur. We bring young minds together for education, environmental preservation, sports, and community solidarity.',
  aboutBn: 'সালমিকখাং একটি অরাজনৈতিক, তৃণমূল যুব সংগঠন যা গাইরা ও জলছত্র, মধুপুরকে কেন্দ্র করে গঠিত। শিক্ষা, পরিবেশ সংরক্ষণ, খেলাধুলা ও সামাজিক সংহতিতে তরুণদের একত্র করাই আমাদের ব্রত।'
};

const CommunityContext = createContext<CommunityContextType | undefined>(undefined);

export const CommunityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentView, setCurrentViewState] = useState<'website' | 'member' | 'admin'>('website');
  const [language, setLanguageState] = useState<Language>(() => {
    return (safeStorage.get('salmikkhang_lang') as Language) || 'en';
  });

  const [theme, setThemeState] = useState<Theme>(() => {
    return (safeStorage.get('salmikkhang_theme') as Theme) || 'system';
  });

  // Apply Theme logic (light / dark / system)
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      if (isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    applyTheme();

    const listener = () => {
      if (theme === 'system') applyTheme();
    };

    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }, [theme]);

  const setTheme = (tVal: Theme) => {
    const root = document.documentElement;
    root.classList.add('theme-anim');
    setThemeState(tVal);
    safeStorage.set('salmikkhang_theme', tVal);
    window.setTimeout(() => {
      root.classList.remove('theme-anim');
    }, 420);
  };

  // Firebase Auth State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authInitialized, setAuthInitialized] = useState<boolean>(false);
  const [authPopupPending, setAuthPopupPending] = useState<boolean>(false);
  const [authPopupBlockedInFrame, setAuthPopupBlockedInFrame] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [memberAccessNotice, setMemberAccessNotice] = useState<MemberAccessNotice | null>(null);
  const [adminAccessWarning, setAdminAccessWarning] = useState<AdminAccessWarning | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [isMemberSessionUnlocked, setIsMemberSessionUnlocked] = useState<boolean>(false);
  const [isAdminSessionUnlocked, setIsAdminSessionUnlocked] = useState<boolean>(false);
  const [grantedRole, setGrantedRole] = useState<Role | null>(null);
  const [grantedMemberId, setGrantedMemberId] = useState<string | null>(null);
  const [grantedCustomPermissions, setGrantedCustomPermissions] = useState<CustomPermissionsMap>({});
  const [permissionsConfig, setPermissionsConfig] = useState<DynamicPermissionsConfig>(
    EMPTY_PERMISSIONS_CONFIG
  );
  const firestoreSeededRef = useRef<boolean>(false);
  const quotaOrOfflineNotifiedRef = useRef<boolean>(false);
  const googleSignInPromiseRef = useRef<Promise<boolean> | null>(null);

  const clearAuthError = () => {
    setAuthError(null);
    setAuthPopupBlockedInFrame(false);
  };
  const clearMemberAccessNotice = () => setMemberAccessNotice(null);
  const clearAdminAccessWarning = () => setAdminAccessWarning(null);

  // Live Community Data (exclusively populated from uploaded Firestore records; never prefilled with demo items)
  const [members, setMembers] = useState<Member[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [eventRecords, setEventRecords] = useState<EventRecord[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [notifications, setNotifications] = useState<MemberNotification[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [discussions, setDiscussions] = useState<DiscussionPost[]>([]);
  const [funds, setFunds] = useState<FundTransaction[]>([]);
  const [villageResidents, setVillageResidents] = useState<VillageResident[]>([]);
  const [settingsMain, setSettingsMain] = useState<CommunitySettings>(initialSettings);
  const [heroBgAsset, setHeroBgAsset] = useState<string | undefined>(undefined);
  const [siteBgAsset, setSiteBgAsset] = useState<string | undefined>(undefined);
  const [activeDbSeeded, setActiveDbSeeded] = useState<boolean>(false);
  const [previousDbFallback, setPreviousDbFallback] = useState<PreviousDbPublicSnapshot | null>(null);
  const previousSnapshotFetchedRef = useRef<boolean>(false);
  const previousSnapshotRef = useRef<PreviousDbPublicSnapshot | null>(null);

  // Phone Background Notification State
  const [deviceAlertsEnabled, setDeviceAlertsEnabled] = useState<boolean>(() =>
    isDeviceAlertsPreferenceEnabled()
  );
  const [deviceNotificationPermission, setDeviceNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationSupport().permission);
  const seenAlertIdsRef = useRef<Set<string> | null>(null);
  const alertsBaselineReadyRef = useRef<boolean>(false);

  useEffect(() => {
    safeStorage.remove(STORAGE_KEY);
    seenAlertIdsRef.current = loadSeenAlertIds();
  }, []);

  const effectiveSettingsMain: CommunitySettings =
    !activeDbSeeded && previousDbFallback?.settings
      ? { ...settingsMain, ...previousDbFallback.settings }
      : settingsMain;

  const effectiveEvents =
    events.length > 0 || activeDbSeeded ? events : previousDbFallback?.events || [];
  const effectiveNews =
    news.length > 0 || activeDbSeeded ? news : previousDbFallback?.news || [];
  const effectiveProjects =
    projects.length > 0 || activeDbSeeded ? projects : previousDbFallback?.projects || [];
  const effectiveGallery =
    gallery.length > 0 || activeDbSeeded ? gallery : previousDbFallback?.gallery || [];

  const settings: CommunitySettings = {
    ...effectiveSettingsMain,
    ...(heroBgAsset ? { heroBackground: heroBgAsset } : {}),
    ...(siteBgAsset ? { siteBackground: siteBgAsset } : {}),
  };

  useEffect(() => {
    const activeFont = settingsMain.fontStyle || 'editorial';
    document.documentElement.dataset.font = activeFont;
    ensureOptionalFontLoaded(activeFont);
  }, [settingsMain.fontStyle]);

  useEffect(() => {
    if (currentView === 'admin') {
      ensureOptionalFontLoaded('all');
    }
  }, [currentView]);

  const [currentMember, setCurrentMember] = useState<Member | null>(null);
  const [previewMemberId, setPreviewMemberId] = useState<string | null>(null);
  const seededOnceRef = useRef(false);
  const legacyPurgeOnceRef = useRef(false);
  const membersRef = useRef<Member[]>([]);
  const linkingUidRef = useRef<Set<string>>(new Set());
  const authFlowInProgressRef = useRef(false);

  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  // Derived primitive flags so Firestore listeners do not tear down and re-subscribe on object/role jitter
  const verifiedUid = firebaseUser?.emailVerified ? firebaseUser.uid : null;
  const verifiedEmail =
    firebaseUser?.emailVerified && firebaseUser.email
      ? firebaseUser.email.toLowerCase()
      : null;
  const isAuthorizedMember = Boolean(
    verifiedUid && verifiedEmail && (isAdminLoggedIn || grantedRole)
  );
  const canAuditAllMembers = Boolean(
    isAuthorizedMember && (isAdminLoggedIn || grantedRole === 'President')
  );
  const liveSelfHasResidentsAccess = resolveEffectivePermission({
    role: grantedRole || undefined,
    isAdmin: isAdminLoggedIn,
    memberId: grantedMemberId,
    directCustomPermissions: grantedCustomPermissions,
    config: permissionsConfig,
    permission: 'residents',
  });
  const isCollector = Boolean(
    isAuthorizedMember &&
      (isAdminLoggedIn || grantedRole === 'President' || liveSelfHasResidentsAccess)
  );
  const liveSelfHasEventRecordsAccess = resolveEffectivePermission({
    role: grantedRole || undefined,
    isAdmin: isAdminLoggedIn,
    memberId: grantedMemberId,
    directCustomPermissions: grantedCustomPermissions,
    config: permissionsConfig,
    permission: 'eventRecords',
  });
  const canAuditAllEventRecords = Boolean(
    isAuthorizedMember &&
      (isAdminLoggedIn || grantedRole === 'President' || liveSelfHasEventRecordsAccess)
  );
  const canViewAdminInbox = Boolean(
    isAuthorizedMember && (isAdminLoggedIn || grantedRole === 'President')
  );

  // Modals & Feedback
  const [toast, setToast] = useState<ToastInfo | null>(null);
  const [activeModal, setActiveModal] = useState<'join' | 'contact' | 'login' | 'rsvp' | null>(null);
  const [modalPayload, setModalPayload] = useState<any>(null);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    safeStorage.set('salmikkhang_lang', lang);
    document.documentElement.lang = lang;
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'bn' : 'en');
  };

  const t = (en: string, bn?: string) => translateWithFallback(language, en, bn);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
      toastTimerRef.current = null;
    }, 3400);
  };

  const handleListenerError = (error: unknown, op: OperationType, path: string) => {
    if (isFirestoreInternalAssertionError(error)) {
      console.warn(`Firestore SDK watch-stream reset needed (${path}):`, error instanceof Error ? error.message : String(error));
      return;
    }
    if (isFirestoreConnectivityOrQuotaError(error)) {
      console.warn(
        `Firestore listener running with cached/local data (${path}):`,
        error instanceof Error ? error.message : String(error)
      );
      if (!quotaOrOfflineNotifiedRef.current) {
        quotaOrOfflineNotifiedRef.current = true;
        showToast(
          t(
            'Cloud database quota reached or offline — showing cached/local community data.',
            'ক্লাউড ডেটাবেস কোটা পূর্ণ বা অফলাইন — সংরক্ষিত/লোকাল তথ্য দেখানো হচ্ছে।'
          ),
          'warning'
        );
      }
      return;
    }
    handleFirestoreError(error, op, path);
  };

  const openModal = (modal: 'join' | 'contact' | 'login' | 'rsvp', payload?: any) => {
    setModalPayload(payload || null);
    setActiveModal(modal);
  };

  const closeModal = () => {
    setActiveModal(null);
    setModalPayload(null);
  };

  const verifyMemberDatabaseAccess = async (
    user: User
  ): Promise<{
    allowed: boolean;
    isAdmin: boolean;
    role: Role | null;
    memberId: string | null;
    reason?: 'inactive' | 'not_found' | 'offline';
  }> => {
    const emailLower = (user.email || '').trim().toLowerCase();
    if (!emailLower || !user.emailVerified) {
      return { allowed: false, isAdmin: false, role: null, memberId: null, reason: 'not_found' };
    }

    const matchedLocal = membersRef.current.find(
      m => (m.ownerEmail || m.email || '').trim().toLowerCase() === emailLower
    );

    if (isBootstrapAdminEmail(emailLower)) {
      let resolvedRole: Role = 'Admin';
      let resolvedMemberId: string | null = matchedLocal?.id || null;
      try {
        const grantSnap = await getDoc(doc(db, 'roleGrants', emailLower));
        if (grantSnap.exists()) {
          const data = grantSnap.data();
          if (data.role) resolvedRole = data.role as Role;
          if (data.memberId) resolvedMemberId = data.memberId as string;
        }
      } catch {
        // Bootstrap admin remains authorized even if offline/quota-limited
      }
      return { allowed: true, isAdmin: true, role: resolvedRole, memberId: resolvedMemberId };
    }

    let hasAdminDoc = false;
    let firestoreUnreachable = false;

    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) hasAdminDoc = true;
    } catch (err) {
      if (isFirestoreConnectivityOrQuotaError(err)) {
        firestoreUnreachable = true;
      }
    }

    let grantFound = false;
    try {
      const grantSnap = await getDoc(doc(db, 'roleGrants', emailLower));
      if (grantSnap.exists()) {
        grantFound = true;
        const data = grantSnap.data();
        const grantStatus = (data.status as string | undefined) || 'Active';
        if (grantStatus === 'Inactive' && !hasAdminDoc) {
          return {
            allowed: false,
            isAdmin: false,
            role: null,
            memberId: (data.memberId as string) || null,
            reason: 'inactive',
          };
        }
        const role = (data.role as Role) || 'Member';
        return {
          allowed: true,
          isAdmin: hasAdminDoc || role === 'Admin',
          role,
          memberId: (data.memberId as string) || matchedLocal?.id || null,
        };
      }
    } catch (err) {
      if (isFirestoreConnectivityOrQuotaError(err)) {
        firestoreUnreachable = true;
      }
    }

    if (hasAdminDoc) {
      return {
        allowed: true,
        isAdmin: true,
        role: matchedLocal?.role || 'Admin',
        memberId: matchedLocal?.id || null,
      };
    }

    // Fallback to cached/default directory when Firestore is offline/quota-limited or not yet seeded
    if (!grantFound && (firestoreUnreachable || !firestoreSeededRef.current) && matchedLocal) {
      if (matchedLocal.status === 'Inactive') {
        return { allowed: false, isAdmin: false, role: null, memberId: matchedLocal.id, reason: 'inactive' };
      }
      return {
        allowed: true,
        isAdmin: matchedLocal.role === 'Admin',
        role: matchedLocal.role || 'Member',
        memberId: matchedLocal.id,
      };
    }

    return {
      allowed: false,
      isAdmin: false,
      role: null,
      memberId: null,
      reason: firestoreUnreachable ? 'offline' : 'not_found',
    };
  };

  const syncAuthenticatedUserWithDatabase = async (
    user: User,
    access: {
      allowed: boolean;
      isAdmin: boolean;
      role: Role | null;
      memberId: string | null;
    }
  ) => {
    if (!access.allowed || !user.emailVerified || !user.email) return;
    const emailLower = user.email.trim().toLowerCase();
    const cacheKey = `${user.uid}:${emailLower}`;
    if (linkingUidRef.current.has(cacheKey)) return;
    linkingUidRef.current.add(cacheKey);

    try {
      // 1. Ensure admins/{uid} document exists for Admin users so Firestore rules recognize UID immediately
      if (access.isAdmin) {
        try {
          const adminDocRef = doc(db, 'admins', user.uid);
          const existingAdmin = await getDoc(adminDocRef);
          if (!existingAdmin.exists()) {
            await setDoc(adminDocRef, {
              uid: user.uid,
              email: emailLower,
              grantedBy: isBootstrapAdminEmail(emailLower) ? 'bootstrap' : 'google-link',
            });
          }
        } catch (err) {
          if (!isFirestoreConnectivityOrQuotaError(err)) {
            console.warn('Could not link admins doc for UID:', err);
          }
        }
        await ensureBootstrapAdminDirectoryRecords({
          activeUid: user.uid,
          activeEmail: emailLower,
          displayName: user.displayName || undefined,
          avatar: user.photoURL || undefined,
        });
      }

      // 2. Link user.uid onto matching members/{memberId} and members/{memberId}/private/contact
      const matched = membersRef.current.find(
        m =>
          (access.memberId && m.id === access.memberId) ||
          m.ownerEmail?.toLowerCase() === emailLower ||
          m.email?.toLowerCase() === emailLower
      );

      if (matched && matched.ownerUid !== user.uid) {
        const mId = sanitizeId(matched.id);
        setMembers(prev => prev.map(m => (m.id === matched.id ? { ...m, ownerUid: user.uid, ownerEmail: emailLower } : m)));
        try {
          await updateDoc(doc(db, 'members', mId), { ownerUid: user.uid });
        } catch (err) {
          if (!isFirestoreConnectivityOrQuotaError(err)) {
            console.warn('Could not link ownerUid on member public doc:', err);
          }
        }
        try {
          await updateDoc(doc(db, 'members', mId, 'private', 'contact'), { ownerUid: user.uid });
        } catch (err) {
          if (!isFirestoreConnectivityOrQuotaError(err)) {
            console.warn('Could not link ownerUid on member private doc:', err);
          }
        }
      }
    } finally {
      // Allow re-check if member doc arrives later via snapshot without ownerUid
    }
  };

  // 1. Complete any pending redirect sign-in and listen to Firebase Auth State
  useEffect(() => {
    void (async () => {
      try {
        const res = await getRedirectResult(auth);
        let pendingPortal: string | null = null;
        try {
          pendingPortal = sessionStorage.getItem('salmikkhang_pending_portal');
          sessionStorage.removeItem('salmikkhang_pending_portal');
        } catch {
          pendingPortal = null;
        }

        if (res?.user && res.user.emailVerified && res.user.email) {
          setAuthError(null);
          const emailLower = res.user.email.toLowerCase();
          const access = await verifyMemberDatabaseAccess(res.user);

          if (pendingPortal === 'admin') {
            const allowed = access.allowed && (access.isAdmin || access.role === 'President');
            if (allowed) {
              setAdminAccessWarning(null);
              setMemberAccessNotice(null);
              setIsAdminSessionUnlocked(true);
              setIsMemberSessionUnlocked(false);
              setCurrentViewState('admin');
              showToast(
                t(`Admin Panel unlocked for ${res.user.displayName || res.user.email}`, `${res.user.displayName || res.user.email}-এর জন্য অ্যাডমিন প্যানেল আনলক হয়েছে`),
                'success'
              );
            } else {
              const msg = t(
                `ACCESS DECLINED: "${res.user.email}" is not authorized for Admin & President Panel. No request was sent to Admin.`,
                `প্রবেশাধিকার বাতিল (Access Declined): "${res.user.email}" অ্যাডমিন বা সভাপতি প্যানেলের জন্য অনুমোদিত নয়। অ্যাডমিনের কাছে কোনো রিকোয়েস্ট পাঠানো হয়নি।`
              );
              setIsAdminSessionUnlocked(false);
              setAdminAccessWarning({ email: emailLower, role: access.role });
              setAuthError(msg);
              showToast(msg, 'warning');
              setCurrentViewState('admin');
            }
          } else if (pendingPortal === 'member') {
            setIsAdminSessionUnlocked(false);
            setAdminAccessWarning(null);
            const outcome = resolvePortalAccessOutcome('member', {
              allowed: access.allowed,
              isAdmin: access.isAdmin,
              role: access.role,
              reason:
                access.reason === 'offline'
                  ? 'firestore_unavailable'
                  : access.reason || 'ok',
            });
            if (outcome.unlocked) {
              setIsMemberSessionUnlocked(true);
              setMemberAccessNotice(null);
              setCurrentViewState('member');
              showToast(
                t(
                  `Member Portal unlocked for ${res.user.displayName || res.user.email}`,
                  `${res.user.displayName || res.user.email}-এর জন্য সদস্য পোর্টাল আনলক হয়েছে`
                ),
                'success'
              );
            } else if (outcome.noticeStatus === 'inactive') {
              setIsMemberSessionUnlocked(false);
              setMemberAccessNotice({ email: emailLower, status: 'inactive' });
              const msg = t(
                `Access Declined! "${emailLower}" is marked Inactive in the member database.`,
                `প্রবেশাধিকার বাতিল! "${emailLower}" সদস্য ডেটাবেসে নিষ্ক্রিয় (Inactive) রয়েছে।`
              );
              setAuthError(msg);
              showToast(msg, 'warning');
              setCurrentViewState('member');
            } else if (outcome.noticeStatus === 'failed') {
              setIsMemberSessionUnlocked(false);
              setMemberAccessNotice({ email: emailLower, status: 'failed' });
              const msg = t(
                `Could not connect to the cloud database for "${emailLower}". Please check your internet connection or try again later.`,
                `"${emailLower}"-এর জন্য ক্লাউড ডেটাবেসের সাথে সংযোগ করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।`
              );
              setAuthError(msg);
              showToast(msg, 'warning');
              setCurrentViewState('member');
            } else {
              setIsMemberSessionUnlocked(false);
              setMemberAccessNotice({ email: emailLower, status: 'declined' });
              const msg = t(
                `Access Declined! "${emailLower}" is not registered in our database. No request was sent to Admin — please submit a Membership Application to join.`,
                `অ্যাক্সেস বাতিল (Access Declined)! "${emailLower}" আমাদের ডেটাবেসে নিবন্ধিত নয়। অ্যাডমিনের কাছে কোনো রিকোয়েস্ট পাঠানো হয়নি — যুক্ত হতে হলে অনুগ্রহ করে সদস্যপদের আবেদন ফর্ম পূরণ করুন।`
              );
              setAuthError(msg);
              showToast(msg, 'warning');
              setCurrentViewState('member');
            }
          } else {
            showToast(
              t(
                `Signed in as ${res.user.displayName || res.user.email}`,
                `${res.user.displayName || res.user.email} হিসেবে লগইন সফল হয়েছে`
              ),
              'success'
            );
          }
        }
      } catch (err: any) {
        console.error('Google redirect sign-in error:', err);
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        if (err?.code === 'auth/unauthorized-domain') {
          setAuthError(
            t(
              `This domain (${host}) is not authorized for Google Sign-In in Firebase project "${ACTIVE_FIREBASE_PROJECT_ID}". Add "${host}" in Firebase Console (${ACTIVE_FIREBASE_PROJECT_ID}) → Authentication → Settings → Authorized domains.`,
              `এই ডোমেইন (${host}) Firebase প্রজেক্ট "${ACTIVE_FIREBASE_PROJECT_ID}"-এ Google লগইনের জন্য অনুমোদিত নয়। Firebase Console (${ACTIVE_FIREBASE_PROJECT_ID}) → Authentication → Settings → Authorized domains-এ "${host}" যুক্ত করুন।`
            )
          );
        } else if (err?.code) {
          setAuthError(`${err.code}: ${err.message || 'Google Sign-In failed.'}`);
        }
      }
    })();

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user || !user.emailVerified || !user.email) {
        setFirebaseUser(user);
        if (user) setAuthError(null);
        setIsAdminLoggedIn(false);
        setIsMemberSessionUnlocked(false);
        setIsAdminSessionUnlocked(false);
        setGrantedRole(null);
        setGrantedMemberId(null);
        setGrantedCustomPermissions({});
        setPermissionsConfig(EMPTY_PERMISSIONS_CONFIG);
        setPreviewMemberId(null);
        setCurrentMember(null);
        setAuthLoading(false);
        setAuthInitialized(true);
        return;
      }

      const isManualFlow = authFlowInProgressRef.current;
      if (!isManualFlow) {
        setAuthLoading(true);
      }
      setFirebaseUser(user);

      let access: Awaited<ReturnType<typeof verifyMemberDatabaseAccess>>;
      try {
        access = await verifyMemberDatabaseAccess(user);
      } catch {
        access = { allowed: false, isAdmin: false, role: null, memberId: null, reason: 'offline' };
      }

      setIsAdminLoggedIn(access.isAdmin);
      setGrantedRole(access.role);
      setGrantedMemberId(access.memberId);

      if (!isManualFlow && !access.allowed && access.reason !== 'offline') {
        setIsMemberSessionUnlocked(false);
        setIsAdminSessionUnlocked(false);
      }

      // Always unblock auth UI immediately; run background linking/seeding without stalling
      setAuthLoading(false);
      setAuthInitialized(true);

      if (access.allowed) {
        void syncAuthenticatedUserWithDatabase(user, access);
      }

      if (access.isAdmin && !seededOnceRef.current) {
        seededOnceRef.current = true;
        void (async () => {
          try {
            const didSeed = await seedInitialFirestoreIfEmpty({
              settings: initialSettings,
              previousSnapshot: previousSnapshotRef.current ?? undefined,
            });
            if (didSeed) {
              showToast(
                t(
                  'Cloud database initialized with previous public records!',
                  'আগের পাবলিক তথ্যসহ ক্লাউড ডেটাবেস সফলভাবে প্রস্তুত হয়েছে!'
                ),
                'success'
              );
            }
          } catch (err) {
            console.error(err);
          }
        })();
      }

      if (access.isAdmin && !legacyPurgeOnceRef.current && !safeStorage.get(LEGACY_DEMO_PURGED_KEY)) {
        legacyPurgeOnceRef.current = true;
        void (async () => {
          try {
            const res = await purgeLegacyDemoFirestoreData();
            if (res.deleted) {
              safeStorage.set(LEGACY_DEMO_PURGED_KEY, '1');
            }
          } catch (err) {
            console.warn('Legacy demo cleanup skipped:', err);
          }
        })();
      }
    });

    return () => unsub();
  }, []);

  // 1b. Real-time roleGrants & admins listeners so role updates take effect live without re-login
  useEffect(() => {
    if (!authInitialized || !verifiedUid || !verifiedEmail) return;

    const emailLower = verifiedEmail;
    const isBootstrap = isBootstrapAdminEmail(emailLower);
    let hasAdminDoc = isBootstrap;
    let grantExists = false;
    let grantActive = true;
    let latestGrantRole: Role | null = isBootstrap ? 'Admin' : null;
    let latestMemberId: string | null = null;
    let latestCustomPerms: CustomPermissionsMap = {};
    let grantResolved = false;
    let adminResolved = isBootstrap;

    const applyLiveRoleState = () => {
      // Wait for both initial snapshots so role flags never flicker false -> true and churn downstream listeners
      if (!grantResolved || !adminResolved) return;

      if (isBootstrap) {
        setIsAdminLoggedIn(true);
        setGrantedRole(latestGrantRole || 'Admin');
        setGrantedMemberId(latestMemberId);
        setGrantedCustomPermissions(latestCustomPerms);
        return;
      }
      if (grantExists && grantActive && latestGrantRole) {
        setIsAdminLoggedIn(hasAdminDoc || latestGrantRole === 'Admin');
        setGrantedRole(latestGrantRole);
        setGrantedMemberId(latestMemberId);
        setGrantedCustomPermissions(latestCustomPerms);
      } else {
        setIsAdminLoggedIn(hasAdminDoc);
        setGrantedRole(hasAdminDoc ? 'Admin' : null);
        setGrantedMemberId(null);
        setGrantedCustomPermissions({});
        if (!hasAdminDoc) {
          setIsMemberSessionUnlocked(false);
          setIsAdminSessionUnlocked(false);
        }
      }
    };

    const unsubGrant = onSnapshot(
      doc(db, 'roleGrants', emailLower),
      (snap) => {
        grantResolved = true;
        if (snap.exists()) {
          const data = snap.data();
          grantExists = true;
          grantActive = ((data.status as string | undefined) || 'Active') !== 'Inactive';
          latestGrantRole = (data.role as Role) || 'Member';
          latestMemberId = data.memberId || null;
          latestCustomPerms = sanitizeCustomPermissionsMap(data.customPermissions);
        } else {
          grantExists = false;
          grantActive = true;
          latestGrantRole = null;
          latestMemberId = null;
          latestCustomPerms = {};
        }
        applyLiveRoleState();
      },
      (err) => {
        grantResolved = true;
        console.warn('Live roleGrant listener error:', err);
      }
    );

    const unsubAdmin = isBootstrap
      ? () => {}
      : onSnapshot(
          doc(db, 'admins', verifiedUid),
          (snap) => {
            adminResolved = true;
            hasAdminDoc = snap.exists();
            applyLiveRoleState();
          },
          (err) => {
            adminResolved = true;
            console.warn('Live admin listener error:', err);
          }
        );

    return () => {
      unsubGrant();
      unsubAdmin();
    };
  }, [authInitialized, verifiedUid, verifiedEmail]);

  // 1c. Live Dynamic Permissions Listener (settings/permissions for verified members & admins)
  useEffect(() => {
    if (!authInitialized || !isAuthorizedMember) {
      setPermissionsConfig(EMPTY_PERMISSIONS_CONFIG);
      return;
    }

    const unsubPerms = onSnapshot(
      doc(db, 'settings', 'permissions'),
      (snap) => {
        if (snap.exists()) {
          setPermissionsConfig(sanitizeDynamicPermissionsConfig(snap.data()));
        } else {
          setPermissionsConfig(EMPTY_PERMISSIONS_CONFIG);
        }
      },
      (error) => {
        if (isFirestoreConnectivityOrQuotaError(error) || isFirestoreInternalAssertionError(error)) {
          return;
        }
        console.warn('Dynamic permissions listener warning:', error);
      }
    );

    return () => unsubPerms();
  }, [authInitialized, isAuthorizedMember]);

  // 2. Public Firestore Listeners (attached cleanly once Auth has initialized to avoid mid-handshake credential stream resets)
  useEffect(() => {
    if (!authInitialized) return;

    const unsubs: (() => void)[] = [];
    let disposed = false;

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'main'),
        (snap) => {
          if (snap.exists()) {
            firestoreSeededRef.current = true;
            setActiveDbSeeded(true);
            const { heroBackground: _hb, siteBackground: _sb, ...cleanMain } = snap.data() as CommunitySettings;
            setSettingsMain(cleanMain);
          } else {
            firestoreSeededRef.current = false;
            setActiveDbSeeded(false);
            if (
              !previousSnapshotFetchedRef.current &&
              ACTIVE_FIREBASE_PROJECT_ID !== PREVIOUS_FIREBASE_PROJECT_ID
            ) {
              previousSnapshotFetchedRef.current = true;
              void fetchPreviousDbPublicSnapshot(ACTIVE_FIREBASE_PROJECT_ID).then((snapshot) => {
                if (snapshot && !disposed) {
                  previousSnapshotRef.current = snapshot;
                  setPreviousDbFallback(snapshot);
                }
              });
            }
          }
        },
        (error) => {
          handleListenerError(error, OperationType.GET, 'settings/main');
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'heroBackground'),
        (snap) => {
          setHeroBgAsset(snap.exists() ? (snap.data().dataUrl as string) : undefined);
        },
        (error) => handleListenerError(error, OperationType.GET, 'settings/heroBackground')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'siteBackground'),
        (snap) => {
          setSiteBgAsset(snap.exists() ? (snap.data().dataUrl as string) : undefined);
        },
        (error) => handleListenerError(error, OperationType.GET, 'settings/siteBackground')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'projects'), where('status', 'in', ['Ongoing', 'Planning', 'Completed'])),
        (snap) => {
          const list = filterOutLegacyDemoItems('projects', snap.docs.map(d => d.data() as Project));
          setProjects(list);
        },
        (error) => handleListenerError(error, OperationType.LIST, 'projects')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'gallery'), where('visibility', '==', 'public')),
        (snap) => {
          const list = filterOutLegacyDemoItems('gallery', snap.docs.map(d => d.data() as GalleryItem));
          list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          setGallery(list);
        },
        (error) => handleListenerError(error, OperationType.LIST, 'gallery')
      )
    );

    return () => {
      disposed = true;
      unsubs.forEach(u => u());
    };
  }, [authInitialized]);

  // 3. News & Events Listeners (public-only for guests & unregistered users; full list only for verified database members)
  useEffect(() => {
    if (!authInitialized) return;

    const newsQuery = isAuthorizedMember
      ? query(collection(db, 'news'), where('status', 'in', ['Published', 'Draft']))
      : query(collection(db, 'news'), where('visibility', '==', 'public'));

    const eventsQuery = isAuthorizedMember
      ? query(collection(db, 'events'), where('status', 'in', ['Upcoming', 'Past', 'Planning']))
      : query(collection(db, 'events'), where('visibility', '==', 'public'));

    const unsubNews = onSnapshot(
      newsQuery,
      (snap) => {
        const items = filterOutLegacyDemoItems('news', snap.docs.map(d => d.data() as NewsItem));
        items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setNews(items);
      },
      (error) => handleListenerError(error, OperationType.LIST, 'news')
    );

    const unsubEvents = onSnapshot(
      eventsQuery,
      (snap) => {
        const items = filterOutLegacyDemoItems('events', snap.docs.map(d => d.data() as CommunityEvent));
        items.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
        setEvents(items);
      },
      (error) => handleListenerError(error, OperationType.LIST, 'events')
    );

    return () => {
      unsubNews();
      unsubEvents();
    };
  }, [authInitialized, isAuthorizedMember]);

  // 4. Member & Authenticated Listeners (only attached when user is a verified member in the database)
  useEffect(() => {
    if (!authInitialized || !isAuthorizedMember || !verifiedUid || !verifiedEmail) {
      setMembers([]);
      setFunds([]);
      setDiscussions([]);
      setNotifications([]);
      setVillageResidents([]);
      return;
    }

    const uid = verifiedUid;
    const emailLower = verifiedEmail;
    const unsubs: (() => void)[] = [];
    let disposed = false;
    let membersHydrationSeq = 0;
    let residentsHydrationSeq = 0;
    const memberPrivateCache = new Map<string, { email: string; phone: string }>();
    const residentPrivateCache = new Map<
      string,
      { guardianName: string; phone: string; nidOrBirthCert: string }
    >();

    // Limit concurrent getDoc calls so private subdoc hydration does not flood Firestore's WatchStream with transient targets
    const mapWithBoundedConcurrency = async <T, R>(
      items: T[],
      concurrency: number,
      worker: (item: T) => Promise<R>
    ): Promise<R[]> => {
      const results = new Array<R>(items.length);
      let nextIdx = 0;
      const runWorker = async () => {
        while (!disposed && nextIdx < items.length) {
          const currentIdx = nextIdx++;
          results[currentIdx] = await worker(items[currentIdx]);
        }
      };
      const workerCount = Math.min(concurrency, Math.max(1, items.length));
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
      return results;
    };

    unsubs.push(
      onSnapshot(
        query(collection(db, 'members'), where('status', 'in', ['Active', 'Inactive'])),
        async (snap) => {
          const currentSeq = ++membersHydrationSeq;
          const changedMemberIds = new Set<string>();
          for (const change of snap.docChanges()) {
            if (change.type === 'removed') {
              memberPrivateCache.delete(change.doc.id);
            } else {
              changedMemberIds.add(change.doc.id);
            }
          }

          const baseMembers = filterOutLegacyDemoMembers(
            snap.docs.map(d => {
              const raw = d.data() as Member;
              return hydrateMemberStatus({
                ...raw,
                email: raw.ownerEmail || '',
                phone: '',
              }) as Member;
            })
          );

          // Hydrate private contact info with bounded concurrency for Admin, President (view-only), or the member owner
          const hydrated = await mapWithBoundedConcurrency(baseMembers, 4, async (m) => {
            if (disposed || currentSeq !== membersHydrationSeq) return m;
            const isOwner =
              m.ownerUid === uid || (m.ownerEmail && m.ownerEmail.toLowerCase() === emailLower);
            if (!canAuditAllMembers && !isOwner) return m;

            const cached = memberPrivateCache.get(m.id);
            if (cached && !changedMemberIds.has(m.id)) {
              return {
                ...m,
                email: cached.email || m.email,
                phone: cached.phone || '',
              };
            }

            try {
              const privSnap = await getDoc(doc(db, 'members', m.id, 'private', 'contact'));
              if (privSnap.exists()) {
                const pData = privSnap.data();
                const entry = {
                  email: (pData.email as string) || m.email || '',
                  phone: (pData.phone as string) || '',
                };
                memberPrivateCache.set(m.id, entry);
                return {
                  ...m,
                  email: entry.email || m.email,
                  phone: entry.phone,
                };
              }
              memberPrivateCache.set(m.id, { email: m.email || '', phone: '' });
            } catch {
              if (cached) {
                return {
                  ...m,
                  email: cached.email || m.email,
                  phone: cached.phone || '',
                };
              }
            }
            return m;
          });

          if (disposed || currentSeq !== membersHydrationSeq) return;
          hydrated.sort((a, b) => (a.memberNo || '').localeCompare(b.memberNo || ''));
          setMembers(hydrated);
        },
        (error) => handleListenerError(error, OperationType.LIST, 'members')
      )
    );

    if (isCollector) {
      const residentGroupA = ['General Resident', 'Eligible for Aid', 'Senior Citizen'];
      const residentGroupB = ['Student / Youth', 'Medical Assistance', 'Farmer / Daily Wage Earner'];
      let groupARows: VillageResident[] = [];
      let groupBRows: VillageResident[] = [];
      let groupAReady = false;
      let groupBReady = false;
      const pendingDirtyIds = new Set<string>();
      let residentFlushTimer: ReturnType<typeof setTimeout> | null = null;

      const hydrateAndPublishResidents = async () => {
        if (disposed || (!groupAReady && !groupBReady)) return;
        const currentSeq = ++residentsHydrationSeq;
        const dirtyIds = new Set(pendingDirtyIds);
        pendingDirtyIds.clear();

        const combinedMap = new Map<string, VillageResident>();
        for (const r of [...groupARows, ...groupBRows]) {
          combinedMap.set(r.id, r);
        }
        const baseResidents = filterOutLegacyDemoItems(
          'villageResidents',
          Array.from(combinedMap.values())
        );

        const hydrated = await mapWithBoundedConcurrency(baseResidents, 4, async (r) => {
          if (disposed || currentSeq !== residentsHydrationSeq) return r;
          const cached = residentPrivateCache.get(r.id);
          if (cached && !dirtyIds.has(r.id)) {
            return {
              ...r,
              guardianName: cached.guardianName,
              phone: cached.phone,
              nidOrBirthCert: cached.nidOrBirthCert,
            };
          }

          try {
            const privSnap = await getDoc(doc(db, 'villageResidents', r.id, 'private', 'info'));
            if (privSnap.exists()) {
              const p = privSnap.data();
              const entry = {
                guardianName: (p.guardianName as string) || '',
                phone: (p.phone as string) || '',
                nidOrBirthCert: (p.nidOrBirthCert as string) || '',
              };
              residentPrivateCache.set(r.id, entry);
              return {
                ...r,
                ...entry,
              };
            }
            residentPrivateCache.set(r.id, {
              guardianName: '',
              phone: '',
              nidOrBirthCert: '',
            });
          } catch {
            if (cached) {
              return {
                ...r,
                ...cached,
              };
            }
          }
          return r;
        });

        if (disposed || currentSeq !== residentsHydrationSeq) return;
        hydrated.sort((a, b) => (b.collectedDate || '').localeCompare(a.collectedDate || ''));
        setVillageResidents(hydrated);
      };

      const scheduleResidentHydration = (snap: {
        docChanges: () => Array<{ type: string; doc: { id: string } }>;
      }) => {
        for (const change of snap.docChanges()) {
          if (change.type === 'removed') {
            residentPrivateCache.delete(change.doc.id);
            pendingDirtyIds.delete(change.doc.id);
          } else {
            pendingDirtyIds.add(change.doc.id);
          }
        }
        if (residentFlushTimer) clearTimeout(residentFlushTimer);
        residentFlushTimer = setTimeout(() => {
          residentFlushTimer = null;
          void hydrateAndPublishResidents();
        }, 50);
      };

      const mapResidentSnapshot = (snap: { docs: Array<{ data: () => unknown }> }): VillageResident[] =>
        snap.docs.map(d => ({
          ...(d.data() as VillageResident),
          guardianName: '',
          phone: '',
          nidOrBirthCert: '',
        }));

      unsubs.push(() => {
        if (residentFlushTimer) {
          clearTimeout(residentFlushTimer);
          residentFlushTimer = null;
        }
      });

      unsubs.push(
        onSnapshot(
          query(collection(db, 'villageResidents'), where('aidStatus', 'in', residentGroupA)),
          (snap) => {
            groupAReady = true;
            groupARows = mapResidentSnapshot(snap);
            scheduleResidentHydration(snap);
          },
          (error) => handleListenerError(error, OperationType.LIST, 'villageResidents')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'villageResidents'), where('aidStatus', 'in', residentGroupB)),
          (snap) => {
            groupBReady = true;
            groupBRows = mapResidentSnapshot(snap);
            scheduleResidentHydration(snap);
          },
          (error) => handleListenerError(error, OperationType.LIST, 'villageResidents')
        )
      );
    } else {
      setVillageResidents([]);
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, 'funds'), where('type', 'in', ['Inflow', 'Outflow'])),
        (snap) => {
          const list = filterOutLegacyDemoItems('funds', snap.docs.map(d => d.data() as FundTransaction));
          list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          setFunds(list);
        },
        (error) => handleListenerError(error, OperationType.LIST, 'funds')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'discussions'),
          where('category', 'in', ['General', 'Project Idea', 'Question', 'Event Prep'])
        ),
        (snap) => {
          const list = filterOutLegacyDemoItems(
            'discussions',
            snap.docs.map(d => {
              const data = d.data() as DiscussionPost;
              return {
                ...data,
                likedByMe: Array.isArray(data.likedByUids) ? data.likedByUids.includes(uid) : false,
              };
            })
          );
          setDiscussions(sortDiscussionsNewestFirst(list));
        },
        (error) => handleListenerError(error, OperationType.LIST, 'discussions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('type', 'in', ['notice', 'event', 'system'])),
        (snap) => {
          const list = filterOutLegacyDemoItems('notifications', snap.docs.map(d => d.data() as MemberNotification));
          list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          setNotifications(list);
        },
        (error) => handleListenerError(error, OperationType.LIST, 'notifications')
      )
    );

    return () => {
      disposed = true;
      unsubs.forEach(u => u());
    };
  }, [authInitialized, isAuthorizedMember, verifiedUid, verifiedEmail, canAuditAllMembers, isCollector]);

  // 5. Admin & President (View-Only) Listeners (Join Requests & Contact Inbox)
  useEffect(() => {
    if (!authInitialized || !canViewAdminInbox) {
      setJoinRequests([]);
      setMessages([]);
      return;
    }

    const unsubRequests = onSnapshot(
      collection(db, 'joinRequests'),
      (snap) => {
        const list = filterOutLegacyDemoItems('joinRequests', snap.docs.map(d => d.data() as JoinRequest));
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setJoinRequests(list);
      },
      (error) => handleListenerError(error, OperationType.LIST, 'joinRequests')
    );

    const unsubMessages = onSnapshot(
      collection(db, 'messages'),
      (snap) => {
        const list = filterOutLegacyDemoItems('messages', snap.docs.map(d => d.data() as ContactMessage));
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setMessages(list);
      },
      (error) => handleListenerError(error, OperationType.LIST, 'messages')
    );

    return () => {
      unsubRequests();
      unsubMessages();
    };
  }, [authInitialized, canViewAdminInbox]);

  // 5b. Event Records & Attendance Listener (all records for Admin/President/Managers; strictly own attended events for regular Members)
  useEffect(() => {
    if (!authInitialized || !isAuthorizedMember) {
      setEventRecords([]);
      return;
    }

    if (!canAuditAllEventRecords && !grantedMemberId) {
      setEventRecords([]);
      return;
    }

    const recordsQuery = canAuditAllEventRecords
      ? collection(db, 'eventRecords')
      : query(
          collection(db, 'eventRecords'),
          where('attendeeMemberIds', 'array-contains', grantedMemberId as string)
        );

    const unsubEventRecords = onSnapshot(
      recordsQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as EventRecord);
        list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
        setEventRecords(list);
      },
      (error) => handleListenerError(error, OperationType.LIST, 'eventRecords')
    );

    return () => unsubEventRecords();
  }, [authInitialized, isAuthorizedMember, canAuditAllEventRecords, grantedMemberId]);

  // 6. Sync currentMember profile from signed-in Google user + live members list (and keep Admin preview live)
  useEffect(() => {
    if (!firebaseUser?.emailVerified || !firebaseUser?.email) {
      setCurrentMember(null);
      return;
    }

    if (isAdminLoggedIn && previewMemberId) {
      const previewMatched = members.find(m => m.id === previewMemberId);
      if (previewMatched) {
        setCurrentMember(previewMatched);
        return;
      }
      setPreviewMemberId(null);
    }

    const emailLower = firebaseUser.email.toLowerCase();
    const isBootstrap = isBootstrapAdminEmail(emailLower);
    const matched = members.find(
      m =>
        (grantedMemberId && m.id === grantedMemberId) ||
        m.ownerEmail?.toLowerCase() === emailLower ||
        m.email?.toLowerCase() === emailLower
    );

    const effectiveRole: Role | undefined =
      matched?.role || grantedRole || (isBootstrap || isAdminLoggedIn ? 'Admin' : undefined);

    if (matched) {
      setCurrentMember({
        ...matched,
        role: effectiveRole || matched.role,
      });
    } else if (isAdminLoggedIn || grantedRole) {
      setCurrentMember({
        id: `auth-${firebaseUser.uid}`,
        memberNo: isAdminLoggedIn ? 'SMK-ADMIN' : 'SMK-MEMBER',
        name: firebaseUser.displayName || (isAdminLoggedIn ? 'Salmikkhang Admin' : 'Community Executive'),
        email: emailLower,
        phone: '',
        role: effectiveRole || 'Member',
        status: 'Active',
        village: 'Gaira',
        bloodGroup: 'O+',
        skills: ['Community Leadership'],
        interests: ['Village Development'],
        joinDate: new Date().toISOString().split('T')[0],
        avatar: firebaseUser.photoURL || '',
        bio: 'Verified Salmikkhang Youth Council account.',
        ownerUid: firebaseUser.uid,
        ownerEmail: emailLower,
      });
    } else {
      setCurrentMember(null);
    }
  }, [firebaseUser, members, isAdminLoggedIn, grantedRole, grantedMemberId, previewMemberId]);

  const isPresidentRole = !isAdminLoggedIn && (grantedRole === 'President' || currentMember?.role === 'President');
  const canViewAdminPanel = isAdminLoggedIn || isPresidentRole;
  const isPresidentViewOnly = !isAdminLoggedIn && isPresidentRole;

  const setCurrentView = (view: 'website' | 'member' | 'admin') => {
    if (view === 'admin') {
      if (previewMemberId) {
        setPreviewMemberId(null);
      }
      if (isAdminSessionUnlocked && !authLoading && (!firebaseUser || !canViewAdminPanel)) {
        setIsAdminSessionUnlocked(false);
        showToast(
          t(
            'Access Rejected! Only Admin and President can enter the Admin Panel.',
            'প্রবেশাধিকার বাতিল! অ্যাডমিন এবং সভাপতি ছাড়া অন্য কেউ অ্যাডমিন প্যানেলে প্রবেশ করতে পারবেন না।'
          ),
          'warning'
        );
        return;
      }
    }
    setCurrentViewState(view);
  };

  useEffect(() => {
    if (isAdminSessionUnlocked && !authLoading && (!firebaseUser || !canViewAdminPanel)) {
      setIsAdminSessionUnlocked(false);
      if (currentView === 'admin') {
        setCurrentViewState('website');
        showToast(
          t(
            'Access Rejected! Only Admin and President can enter the Admin Panel.',
            'প্রবেশাধিকার বাতিল! অ্যাডমিন এবং সভাপতি ছাড়া অন্য কেউ অ্যাডমিন প্যানেলে প্রবেশ করতে পারবেন না।'
          ),
          'warning'
        );
      }
    }
  }, [currentView, isAdminSessionUnlocked, authLoading, firebaseUser, canViewAdminPanel]);

  // ───────── Authentication Actions ─────────
  const formatAuthError = (err: any): string => {
    const code = err?.code || '';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    if (code === 'auth/unauthorized-domain') {
      return t(
        `Domain "${host}" is not authorized for Google Sign-In in Firebase project "${ACTIVE_FIREBASE_PROJECT_ID}". Add "${host}" in Firebase Console (${ACTIVE_FIREBASE_PROJECT_ID}) → Authentication → Settings → Authorized domains, or connect Vercel env vars to your target project.`,
        `ডোমেইন "${host}" Firebase প্রজেক্ট "${ACTIVE_FIREBASE_PROJECT_ID}"-এ Google লগইনের জন্য অনুমোদিত নয়। Firebase Console (${ACTIVE_FIREBASE_PROJECT_ID}) → Authentication → Settings → Authorized domains-এ "${host}" যুক্ত করুন, অথবা আপনার আসল প্রজেক্টের VITE_FIREBASE_* env var সেট করুন।`
      );
    }
    if (code === 'auth/popup-blocked') {
      return t(
        'Sign-in popup was blocked by your browser. Please allow popups or try again.',
        'ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিন অথবা আবার চেষ্টা করুন।'
      );
    }
    if (code === 'auth/operation-not-supported-in-this-environment') {
      return t(
        'Popup sign-in is not supported in this browser environment. Opening redirect sign-in...',
        'এই ব্রাউজারে পপআপ লগইন সমর্থিত নয়। রিডাইরেক্ট লগইন চালু হচ্ছে...'
      );
    }
    if (code === 'auth/network-request-failed') {
      return t(
        'Network error while contacting Google. Please check your connection and try again.',
        'নেটওয়ার্ক সমস্যার কারণে Google লগইন করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।'
      );
    }
    if (code === 'auth/operation-not-allowed') {
      return t(
        'Google Sign-In provider is disabled in Firebase Authentication settings.',
        'Firebase Authentication-এ Google Sign-In চালু করা নেই।'
      );
    }
    return err?.message
      ? `${t('Google sign-in failed:', 'Google লগইন ব্যর্থ হয়েছে:')} ${err.message}`
      : t('Google sign-in failed. Please try again.', 'Google লগইন সফল হয়নি। আবার চেষ্টা করুন।');
  };

  const loginWithGoogle = (options?: { silentSuccessToast?: boolean; targetPortal?: 'member' | 'admin' }): Promise<boolean> => {
    if (googleSignInPromiseRef.current) {
      return googleSignInPromiseRef.current;
    }

    setAuthError(null);
    setAuthPopupBlockedInFrame(false);
    setAuthPopupPending(true);

    // Launch popup synchronously on user click before any async boundary
    const popupPromise = signInWithPopup(auth, googleProvider);

    const runner = (async () => {
      try {
        const result = await popupPromise;
        const user = result.user;
        if (!user.emailVerified || !user.email) {
          const msg = t('Please use a verified Google account.', 'যাচাইকৃত Google অ্যাকাউন্ট দিয়ে লগইন করুন।');
          setAuthError(msg);
          showToast(msg, 'warning');
          return false;
        }
        if (!options?.silentSuccessToast) {
          showToast(
            t(`Signed in as ${user.displayName || user.email}`, `${user.displayName || user.email} হিসেবে লগইন সফল হয়েছে`),
            'success'
          );
        }
        return true;
      } catch (err: any) {
        const isInIframe = detectEmbeddedIframe();
        const plan = classifyGoogleAuthError(err, isInIframe);

        if (plan.kind === 'cancelled_popup_request') {
          showToast(
            t(
              'Previous sign-in request was replaced. Click once and allow popups to continue.',
              'আগের লগইন অনুরোধটি বাতিল হয়েছে। এগিয়ে যেতে একবার ক্লিক করুন এবং পপআপ অনুমতি দিন।'
            ),
            'info'
          );
          return false;
        }

        if (plan.kind === 'popup_closed_by_user') {
          showToast(t('Google sign-in popup was closed.', 'Google লগইন পপআপ বন্ধ করা হয়েছে।'), 'warning');
          return false;
        }

        if (plan.kind === 'popup_blocked') {
          if (plan.shouldShowOpenInNewTab) {
            setAuthPopupBlockedInFrame(true);
            const msg = t(
              'Popup was blocked inside the preview frame (or by browser shields). Allow popups in your browser bar, or open this app in a full browser tab to sign in with Google.',
              'প্রিভিউ ফ্রেম বা ব্রাউজার শিল্ডের কারণে পপআপ ব্লক হয়েছে। ব্রাউজার বার থেকে পপআপ অনুমতি দিন অথবা নিচের বাটনে ক্লিক করে নতুন ট্যাবে ওয়েবসাইটটি খুলে Google লগইন করুন।'
            );
            setAuthError(msg);
            showToast(msg, 'warning');
            return false;
          }

          if (plan.shouldTryRedirectFallback) {
            try {
              if (options?.targetPortal) {
                try {
                  sessionStorage.setItem('salmikkhang_pending_portal', options.targetPortal);
                } catch {
                  // Ignore storage quota errors
                }
              }
              await signInWithRedirect(auth, googleProvider);
              return false;
            } catch (redirectErr: any) {
              console.warn('Google redirect fallback warning:', redirectErr?.code || redirectErr);
              const msg = formatAuthError(redirectErr);
              setAuthError(msg);
              showToast(msg, 'warning');
              return false;
            }
          }
        }

        if (plan.shouldLogError) {
          console.warn('Google sign-in failed:', plan.code || err);
        }
        const msg = formatAuthError(err);
        setAuthError(msg);
        showToast(msg, 'warning');
        return false;
      } finally {
        googleSignInPromiseRef.current = null;
        setAuthPopupPending(false);
      }
    })();

    googleSignInPromiseRef.current = runner;
    return runner;
  };

  const logoutGoogle = async () => {
    try {
      await signOut(auth);
      setAuthError(null);
      setMemberAccessNotice(null);
      setAdminAccessWarning(null);
      setPreviewMemberId(null);
      setCurrentMember(null);
      setIsAdminLoggedIn(false);
      setIsMemberSessionUnlocked(false);
      setIsAdminSessionUnlocked(false);
      setGrantedCustomPermissions({});
      setPermissionsConfig(EMPTY_PERMISSIONS_CONFIG);
      showToast(t('Signed out successfully', 'সফলভাবে লগআউট হয়েছে'), 'info');
    } catch (err) {
      console.error(err);
    }
  };

  const authorizeVerifiedUserForPortal = async (
    user: User,
    targetPortal: 'member' | 'admin'
  ): Promise<boolean> => {
    if (!user.email || !user.emailVerified) {
      const msg = t('Please use a verified Google account.', 'যাচাইকৃত Google অ্যাকাউন্ট দিয়ে লগইন করুন।');
      setAuthError(msg);
      showToast(msg, 'warning');
      return false;
    }

    const emailLower = user.email.toLowerCase();
    const access = await verifyMemberDatabaseAccess(user);

    if (targetPortal === 'admin') {
      const allowed = access.allowed && (access.isAdmin || access.role === 'President');
      if (!allowed) {
        setIsAdminSessionUnlocked(false);
        if (access.reason === 'offline') {
          const msg = t(
            'Could not verify Admin privileges because the cloud database is currently offline or quota-limited. Please try again later.',
            'ক্লাউড ডেটাবেস অফলাইন বা কোটা পূর্ণ থাকায় অ্যাডমিন অনুমতি যাচাই করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।'
          );
          setAuthError(msg);
          showToast(msg, 'warning');
          return false;
        }
        setAdminAccessWarning({ email: emailLower, role: access.role });
        const msg = t(
          `RESTRICTED ACCESS WARNING: "${user.email}" is not authorized for the Admin & President Panel. No access request is accepted here.`,
          `সতর্কতা — সংরক্ষিত প্রবেশাধিকার: "${user.email}" অ্যাডমিন বা সভাপতি প্যানেলের জন্য অনুমোদিত নয়। এখানে কোনো রিকোয়েস্ট পাঠানো বা গ্রহণ করা হয় না।`
        );
        setAuthError(msg);
        showToast(msg, 'warning');
        return false;
      }

      setIsAdminLoggedIn(access.isAdmin);
      setGrantedRole(access.role);
      setGrantedMemberId(access.memberId);
      setAdminAccessWarning(null);
      setAuthError(null);
      setPreviewMemberId(null);
      setIsAdminSessionUnlocked(true);
      void syncAuthenticatedUserWithDatabase(user, access);
      showToast(
        t(`Admin Panel unlocked for ${user.displayName || user.email}`, `${user.displayName || user.email}-এর জন্য অ্যাডমিন প্যানেল আনলক হয়েছে`),
        'success'
      );
      return true;
    }

    // Member portal verification & linking (NEVER auto-create a join request)
    const memberOutcome = resolvePortalAccessOutcome('member', {
      allowed: access.allowed,
      isAdmin: access.isAdmin,
      role: access.role,
      reason:
        access.reason === 'offline'
          ? 'firestore_unavailable'
          : access.reason || 'ok',
    });

    if (!memberOutcome.unlocked) {
      setIsMemberSessionUnlocked(false);
      if (memberOutcome.noticeStatus === 'inactive') {
        setMemberAccessNotice({ email: emailLower, status: 'inactive' });
        const msg = t(
          `Access Declined! "${emailLower}" is marked Inactive in the database and cannot enter the Member Portal.`,
          `অ্যাক্সেস বাতিল! "${emailLower}" ডেটাবেসে নিষ্ক্রিয় (Inactive) রয়েছে—তাই সদস্য পোর্টালে প্রবেশ করা যাবে না।`
        );
        setAuthError(msg);
        showToast(msg, 'warning');
        return false;
      }
      if (memberOutcome.noticeStatus === 'failed') {
        setMemberAccessNotice({ email: emailLower, status: 'failed' });
        const msg = t(
          `Signed in as "${emailLower}", but could not reach the cloud database right now. Please check your connection or try again later.`,
          `"${emailLower}" হিসেবে লগইন হয়েছে, কিন্তু এই মুহূর্তে ক্লাউড ডেটাবেসের সাথে সংযোগ পাওয়া যায়নি। পরে আবার চেষ্টা করুন।`
        );
        setAuthError(msg);
        showToast(msg, 'warning');
        return false;
      }

      setMemberAccessNotice({ email: emailLower, status: 'declined' });
      const msg = t(
        `Access Declined! "${emailLower}" is not registered in our database. No request was sent to Admin — please submit a Membership Application to join.`,
        `অ্যাক্সেস বাতিল (Access Declined)! "${emailLower}" আমাদের ডেটাবেসে নিবন্ধিত নয়। অ্যাডমিনের কাছে কোনো রিকোয়েস্ট পাঠানো হয়নি — যুক্ত হতে হলে অনুগ্রহ করে সদস্যপদের আবেদন ফর্ম পূরণ করুন।`
      );
      setAuthError(msg);
      showToast(msg, 'warning');
      return false;
    }

    setIsAdminLoggedIn(access.isAdmin);
    setGrantedRole(access.role);
    setGrantedMemberId(access.memberId);
    setMemberAccessNotice(null);
    setAuthError(null);
    setIsMemberSessionUnlocked(true);
    void syncAuthenticatedUserWithDatabase(user, access);
    showToast(
      t(
        `Member Portal unlocked for ${user.displayName || user.email}`,
        `${user.displayName || user.email}-এর জন্য সদস্য পোর্টাল আনলক হয়েছে`
      ),
      'success'
    );
    return true;
  };

  const verifyExistingGoogleSession = async (targetPortal: 'member' | 'admin'): Promise<boolean> => {
    const user = auth.currentUser || firebaseUser;
    if (!user || !user.email || !user.emailVerified) {
      if (targetPortal === 'admin') return adminLogin();
      return loginAsMember();
    }
    setMemberAccessNotice(null);
    setAdminAccessWarning(null);
    setAuthError(null);
    setPreviewMemberId(null);
    authFlowInProgressRef.current = true;
    try {
      return await authorizeVerifiedUserForPortal(user, targetPortal);
    } finally {
      authFlowInProgressRef.current = false;
      setAuthLoading(false);
    }
  };

  const loginAsMember = async (): Promise<boolean> => {
    const previousEmail = firebaseUser?.email?.toLowerCase() || null;
    setMemberAccessNotice(null);
    setAdminAccessWarning(null);
    authFlowInProgressRef.current = true;
    try {
      const ok = await loginWithGoogle({ silentSuccessToast: true, targetPortal: 'member' });
      if (!ok || !auth.currentUser?.email) return false;

      const user = auth.currentUser;
      const emailLower = user.email!.toLowerCase();
      if (previousEmail && previousEmail !== emailLower) {
        setIsAdminSessionUnlocked(false);
      }
      setPreviewMemberId(null);
      return await authorizeVerifiedUserForPortal(user, 'member');
    } finally {
      authFlowInProgressRef.current = false;
      setAuthLoading(false);
    }
  };

  const logoutMember = () => {
    setPreviewMemberId(null);
    setMemberAccessNotice(null);
    setIsMemberSessionUnlocked(false);
    if (!isAdminSessionUnlocked) {
      void logoutGoogle();
    } else {
      showToast(t('Signed out of Member Portal', 'সদস্য পোর্টাল থেকে লগআউট হয়েছে'), 'info');
    }
  };

  const adminLogin = async (): Promise<boolean> => {
    const previousEmail = firebaseUser?.email?.toLowerCase() || null;
    setAdminAccessWarning(null);
    authFlowInProgressRef.current = true;
    try {
      const ok = await loginWithGoogle({ silentSuccessToast: true, targetPortal: 'admin' });
      if (!ok || !auth.currentUser?.email) return false;

      const user = auth.currentUser;
      const emailLower = user.email!.toLowerCase();
      if (previousEmail && previousEmail !== emailLower) {
        setIsMemberSessionUnlocked(false);
      }
      return await authorizeVerifiedUserForPortal(user, 'admin');
    } finally {
      authFlowInProgressRef.current = false;
      setAuthLoading(false);
    }
  };

  const adminLogout = () => {
    setPreviewMemberId(null);
    setAdminAccessWarning(null);
    setIsAdminSessionUnlocked(false);
    if (!isMemberSessionUnlocked) {
      void logoutGoogle();
    } else {
      showToast(t('Signed out of Admin Panel', 'অ্যাডমিন প্যানেল থেকে লগআউট হয়েছে'), 'info');
    }
  };

  const quickSwitchMember = (memberId: string) => {
    const found = members.find(m => m.id === memberId);
    if (found && isAdminLoggedIn && isAdminSessionUnlocked) {
      setPreviewMemberId(memberId);
      setCurrentMember(found);
      showToast(
        t(`Previewing profile: ${found.name} (${found.role})`, `${found.name} (${found.role}) প্রোফাইল প্রিভিউ চলছে`),
        'info'
      );
    }
  };

  const resetPreviewMember = () => {
    setPreviewMemberId(null);
    showToast(t('Returned to your Admin profile', 'আপনার অ্যাডমিন প্রোফাইলে ফিরে আসা হয়েছে'), 'info');
  };

  // Role & Dynamic Permissions (Admin > Member Override > Role Override > Role Default)
  const checkDynamicPermission = (permission: PermissionKey): boolean => {
    return resolveEffectivePermission({
      role: currentMember?.role,
      isAdmin: isAdminLoggedIn && !previewMemberId,
      memberId: currentMember?.id || grantedMemberId,
      directCustomPermissions: previewMemberId ? null : grantedCustomPermissions,
      config: permissionsConfig,
      permission,
    });
  };

  const canManageFundsPermission = (): boolean => checkDynamicPermission('funds');
  const canCollectDataPermission = (): boolean => checkDynamicPermission('residents');
  const canManageNoticesPermission = (): boolean => checkDynamicPermission('notices');
  const canManageEventsPermission = (): boolean => checkDynamicPermission('events');
  const canManageProjectsPermission = (): boolean => checkDynamicPermission('projects');
  const canManageGalleryPermission = (): boolean => checkDynamicPermission('gallery');
  const canManageEventRecordsPermission = (): boolean => checkDynamicPermission('eventRecords');

  const canManageMembersPermission = (): boolean => {
    return checkCanManageMembers(currentMember?.role, isAdminLoggedIn && !previewMemberId);
  };

  const toggleRolePermission = async (
    role: Role,
    permission: PermissionKey,
    enabled: boolean
  ): Promise<boolean> => {
    if (!isAdminLoggedIn) {
      showToast(
        t('Only Admin can change permissions.', 'শুধুমাত্র অ্যাডমিন পারমিশন পরিবর্তন করতে পারবেন।'),
        'warning'
      );
      return false;
    }
    if (role === 'Admin') return false;

    const prevConfig = permissionsConfig;
    const nextConfig = applyRolePermissionToggle(prevConfig, role, permission, enabled);
    setPermissionsConfig(nextConfig);

    try {
      await fsSet(
        'settings/permissions',
        toPermissionsPayload(nextConfig, firebaseUser?.email || BOOTSTRAP_ADMIN_EMAIL),
        OperationType.WRITE
      );
      showToast(
        t(
          `Updated ${role} permission (${enabled ? 'ON' : 'OFF'}).`,
          `${role}-এর পারমিশন ${enabled ? 'চালু (ON)' : 'বন্ধ (OFF)'} করা হয়েছে।`
        ),
        'success'
      );
      return true;
    } catch (err) {
      console.error('Failed to save role permission override:', err);
      setPermissionsConfig(prevConfig);
      notifyCloudSyncFailure();
      return false;
    }
  };

  const toggleMemberPermission = async (
    memberId: string,
    permission: PermissionKey,
    enabled: boolean
  ): Promise<boolean> => {
    if (!isAdminLoggedIn) {
      showToast(
        t('Only Admin can change member permissions.', 'শুধুমাত্র অ্যাডমিন সদস্যের পারমিশন পরিবর্তন করতে পারবেন।'),
        'warning'
      );
      return false;
    }

    const target = members.find(m => m.id === memberId);
    if (!target || target.role === 'Admin') return false;

    const prevConfig = permissionsConfig;
    const prevSelfCustom = grantedCustomPermissions;
    const nextConfig = applyMemberPermissionToggle(
      prevConfig,
      target.id,
      target.role,
      permission,
      enabled
    );
    const nextMemberPerms = nextConfig.memberOverrides[target.id] || {};
    setPermissionsConfig(nextConfig);

    const targetEmail = (target.ownerEmail || target.email || '').trim().toLowerCase();
    if (targetEmail && firebaseUser?.email?.toLowerCase() === targetEmail) {
      setGrantedCustomPermissions(nextMemberPerms);
    }

    try {
      await fsSet(
        'settings/permissions',
        toPermissionsPayload(nextConfig, firebaseUser?.email || BOOTSTRAP_ADMIN_EMAIL),
        OperationType.WRITE
      );
      await syncMemberRoleGrant(target, nextMemberPerms);
      showToast(
        t(
          `${target.name}: permission ${enabled ? 'turned ON' : 'turned OFF'}.`,
          `${target.name}-এর পারমিশন ${enabled ? 'চালু (ON)' : 'বন্ধ (OFF)'} করা হয়েছে।`
        ),
        'success'
      );
      return true;
    } catch (err) {
      console.error('Failed to save member permission override:', err);
      setPermissionsConfig(prevConfig);
      setGrantedCustomPermissions(prevSelfCustom);
      notifyCloudSyncFailure();
      return false;
    }
  };

  const resetRolePermissions = async (role: Role): Promise<boolean> => {
    if (!isAdminLoggedIn) return false;
    const prevConfig = permissionsConfig;
    const nextConfig = clearRoleOverrides(prevConfig, role);
    setPermissionsConfig(nextConfig);
    try {
      await fsSet(
        'settings/permissions',
        toPermissionsPayload(nextConfig, firebaseUser?.email || BOOTSTRAP_ADMIN_EMAIL),
        OperationType.WRITE
      );
      showToast(
        t(`${role} reset to default permissions.`, `${role}-এর ডিফল্ট পারমিশন ফিরিয়ে আনা হয়েছে।`),
        'info'
      );
      return true;
    } catch (err) {
      console.error('Failed to reset role permissions:', err);
      setPermissionsConfig(prevConfig);
      notifyCloudSyncFailure();
      return false;
    }
  };

  const resetMemberPermissions = async (memberId: string): Promise<boolean> => {
    if (!isAdminLoggedIn) return false;
    const target = members.find(m => m.id === memberId);
    const prevConfig = permissionsConfig;
    const prevSelfCustom = grantedCustomPermissions;
    const nextConfig = clearMemberOverrides(prevConfig, memberId);
    setPermissionsConfig(nextConfig);

    const targetEmail = (target?.ownerEmail || target?.email || '').trim().toLowerCase();
    if (targetEmail && firebaseUser?.email?.toLowerCase() === targetEmail) {
      setGrantedCustomPermissions({});
    }

    try {
      await fsSet(
        'settings/permissions',
        toPermissionsPayload(nextConfig, firebaseUser?.email || BOOTSTRAP_ADMIN_EMAIL),
        OperationType.WRITE
      );
      if (target) {
        await syncMemberRoleGrant(target, {});
      }
      showToast(
        t(
          `Custom permissions turned off for ${target?.name || 'member'}.`,
          `${target?.name || 'সদস্যের'} সব বিশেষ পারমিশন বন্ধ করা হয়েছে।`
        ),
        'info'
      );
      return true;
    } catch (err) {
      console.error('Failed to reset member permissions:', err);
      setPermissionsConfig(prevConfig);
      setGrantedCustomPermissions(prevSelfCustom);
      notifyCloudSyncFailure();
      return false;
    }
  };

  const resetAllPermissions = async (): Promise<boolean> => {
    if (!isAdminLoggedIn) return false;
    const prevConfig = permissionsConfig;
    const affectedMemberIds = Object.keys(prevConfig.memberOverrides || {});
    setPermissionsConfig(EMPTY_PERMISSIONS_CONFIG);
    setGrantedCustomPermissions({});

    try {
      await fsSet(
        'settings/permissions',
        toPermissionsPayload(EMPTY_PERMISSIONS_CONFIG, firebaseUser?.email || BOOTSTRAP_ADMIN_EMAIL),
        OperationType.WRITE
      );
      for (const mId of affectedMemberIds) {
        const memberObj = members.find(m => m.id === mId);
        if (memberObj) {
          await syncMemberRoleGrant(memberObj, {});
        }
      }
      showToast(
        t('All custom permissions reset to default.', 'সব কাস্টম পারমিশন ডিফল্ট অবস্থায় ফিরিয়ে আনা হয়েছে।'),
        'info'
      );
      return true;
    } catch (err) {
      console.error('Failed to reset all permissions:', err);
      setPermissionsConfig(prevConfig);
      notifyCloudSyncFailure();
      return false;
    }
  };

  const assignMemberRole = (memberId: string, newRole: Role) => {
    if (!isAdminLoggedIn) {
      showToast(
        t('Permission denied! Only Admin can assign roles in the database.', 'অনুমতি নেই! শুধুমাত্র অ্যাডমিন ডেটাবেসে পদবি নির্ধারণ করতে পারবেন।'),
        'warning'
      );
      return;
    }
    const target = members.find(m => m.id === memberId);
    if (!target) return;

    const emailLower = (target.ownerEmail || target.email || '').trim().toLowerCase();

    const prevMembers = members;
    const prevCurrentMember = currentMember;
    const updated: Member = {
      ...target,
      role: newRole,
      ...(emailLower ? { ownerEmail: emailLower, email: emailLower } : {}),
    };

    setMembers(prev => prev.map(m => (m.id === memberId ? updated : m)));
    if (currentMember?.id === memberId) {
      setCurrentMember(updated);
    }
    if (emailLower && firebaseUser?.email?.toLowerCase() === emailLower) {
      setGrantedRole(newRole);
      if (!isBootstrapAdminEmail(emailLower)) {
        setIsAdminLoggedIn(newRole === 'Admin');
      }
    }

    void (async () => {
      try {
        const mId = sanitizeId(memberId);
        await fsSet(`members/${mId}`, toMemberPublicPayload(updated), OperationType.WRITE);
        if (emailLower) {
          await fsSet(`members/${mId}/private/contact`, toMemberPrivatePayload(updated), OperationType.WRITE);
        }
        await syncMemberRoleGrant(updated, permissionsConfig.memberOverrides[memberId]);
        if (updated.ownerUid && sanitizeId(updated.ownerUid) === updated.ownerUid && !isBootstrapAdminEmail(emailLower)) {
          if (newRole === 'Admin') {
            await fsSet(
              `admins/${updated.ownerUid}`,
              {
                uid: updated.ownerUid,
                email: emailLower || 'admin@salmikkhang.org',
                grantedBy: auth.currentUser?.email || BOOTSTRAP_ADMIN_EMAIL,
              },
              OperationType.WRITE
            );
          } else {
            await fsDelete(`admins/${updated.ownerUid}`).catch(() => {});
          }
        }
        showToast(t(`Role updated to ${newRole}`, `নতুন পদবি ${newRole} নির্ধারণ করা হয়েছে`), 'success');
      } catch (err) {
        console.error('Failed to assign member role:', err);
        setMembers(prevMembers);
        setCurrentMember(prevCurrentMember);
        showToast(
          t(
            'Could not save role change to Firestore. Ensure latest firestore.rules are published in Firebase Console.',
            'ফায়ারস্টোরে পদবি সংরক্ষণ করা যায়নি। Firebase Console-এ সর্বশেষ firestore.rules প্রকাশ করা আছে কিনা পরীক্ষা করুন।'
          ),
          'warning'
        );
      }
    })();
  };

  const logFirestoreFailure = (err: unknown, op: OperationType, path: string | null) => {
    if (isFirestoreConnectivityOrQuotaError(err)) {
      console.warn(
        `Firestore operation skipped (offline/quota) at ${path}:`,
        err instanceof Error ? err.message : String(err)
      );
      return;
    }
    try {
      handleFirestoreError(err, op, path);
    } catch {
      // Structured FirestoreErrorInfo was already logged to console.error
    }
  };

  const notifyCloudSyncFailure = () => {
    showToast(
      t(
        'Could not sync change with cloud database. Please check your connection or permissions.',
        'ক্লাউড ডেটাবেসে তথ্য সংরক্ষণ করা যায়নি। ইন্টারনেট সংযোগ বা অনুমতি পরীক্ষা করুন।'
      ),
      'warning'
    );
  };

  // Village Public Records (Confidential to Members & Admin; Add/Edit by Admin & Data Collector)
  const addVillageResident = (data: Omit<VillageResident, 'id' | 'residentNo' | 'collectedDate'>): boolean => {
    if (!canCollectDataPermission()) {
      showToast(
        t('Access Denied: Only Admin or authorized Data Collector can add resident records.', 'অনুমতি নেই: শুধুমাত্র অ্যাডমিন বা দায়িত্বপ্রাপ্ত তথ্য সংগ্রাহক নাগরিক তথ্য যোগ করতে পারেন।'),
        'warning'
      );
      return false;
    }
    const newNo = nextSequentialCode('RES', villageResidents.map(r => r.residentNo));
    const uid = auth.currentUser?.uid || 'admin';
    const newResident: VillageResident = {
      ...data,
      id: `res-${Date.now()}`,
      residentNo: newNo,
      collectedDate: new Date().toISOString().split('T')[0],
      collectedBy: isAdminLoggedIn
        ? 'Admin Council'
        : currentMember?.name
        ? `${currentMember.name} (${currentMember.role})`
        : 'Data Collector',
      collectedByUid: uid,
    };
    const prevResidents = villageResidents;
    setVillageResidents(prev => [newResident, ...prev]);
    void (async () => {
      try {
        const rId = sanitizeId(newResident.id);
        await fsSet(`villageResidents/${rId}`, toResidentPublicPayload(newResident, uid), OperationType.CREATE);
        await fsSet(`villageResidents/${rId}/private/info`, toResidentPrivatePayload(newResident, uid), OperationType.CREATE);
        showToast(t(`Resident ${newResident.name} recorded into registry!`, `নাগরিক ${newResident.name}-এর তথ্য সফলভাবে সংরক্ষিত হয়েছে!`), 'success');
      } catch {
        setVillageResidents(prevResidents);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  const updateVillageResident = (id: string, updated: Partial<VillageResident>): boolean => {
    if (!canCollectDataPermission()) {
      showToast(
        t('Access Denied: Only Admin or authorized Data Collector can edit resident records.', 'অনুমতি নেই: শুধুমাত্র অ্যাডমিন বা দায়িত্বপ্রাপ্ত তথ্য সংগ্রাহক নাগরিক তথ্য এডিট করতে পারেন।'),
        'warning'
      );
      return false;
    }
    const existingRes = villageResidents.find(r => r.id === id);
    if (!existingRes) return false;
    const prevResidents = villageResidents;
    const merged: VillageResident = {
      ...existingRes,
      ...updated,
      updatedDate: new Date().toISOString().split('T')[0],
    };
    setVillageResidents(prev => prev.map(r => (r.id === id ? merged : r)));
    void (async () => {
      try {
        const rId = sanitizeId(id);
        await fsSet(`villageResidents/${rId}`, toResidentPublicPayload(merged), OperationType.UPDATE);
        await fsSet(`villageResidents/${rId}/private/info`, toResidentPrivatePayload(merged), OperationType.UPDATE);
        showToast(t('Resident record updated successfully', 'নাগরিক তথ্য সফলভাবে হালনাগাদ করা হয়েছে'), 'success');
      } catch {
        setVillageResidents(prevResidents);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  const deleteVillageResident = (id: string): boolean => {
    if (!isAdminLoggedIn) {
      showToast(
        t('Access Denied: Only Admin can delete resident records.', 'অনুমতি নেই: শুধুমাত্র অ্যাডমিন নাগরিক তথ্য মুছতে পারবেন।'),
        'warning'
      );
      return false;
    }
    const prevResidents = villageResidents;
    setVillageResidents(prev => prev.filter(r => r.id !== id));
    void (async () => {
      try {
        const rId = sanitizeId(id);
        await fsDelete(`villageResidents/${rId}/private/info`);
        await fsDelete(`villageResidents/${rId}`);
        showToast(t('Resident record deleted', 'তথ্যটি মুছে ফেলা হয়েছে'), 'info');
      } catch {
        setVillageResidents(prevResidents);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  // Funds Management (Admin, Cashier, Assistant Cashier Only)
  const addFundTransaction = (txn: Omit<FundTransaction, 'id'>): boolean => {
    if (!canManageFundsPermission()) {
      showToast(
        t('Access Denied: Only Cashier, Assistant Cashier, or Admin can manage funds.', 'অনুমতি নেই: শুধুমাত্র ক্যাশিয়ার, সহকারী ক্যাশিয়ার বা অ্যাডমিন তহবিল এন্ট্রি ও হিসাব পরিচালনা করতে পারেন।'),
        'warning'
      );
      return false;
    }
    const uid = auth.currentUser?.uid || 'admin';
    const voucherNo = txn.voucherNo || nextSequentialCode('VCH', funds.map(f => f.voucherNo));
    const recordedBy =
      txn.recordedBy ||
      (currentMember?.name
        ? `${currentMember.name} (${currentMember.role})`
        : isAdminLoggedIn
        ? 'Admin Council'
        : 'Treasury Desk');
    const newTxn: FundTransaction = {
      ...txn,
      id: `f-${Date.now()}`,
      voucherNo,
      recordedBy,
      recordedByUid: uid,
    };
    const prevFunds = funds;
    setFunds(prev => [newTxn, ...prev]);
    void (async () => {
      try {
        await fsSet(`funds/${sanitizeId(newTxn.id)}`, toFundPayload(newTxn, uid), OperationType.CREATE);
        showToast(t(`Voucher ${voucherNo} for ৳${txn.amount.toLocaleString()} recorded!`, `৳${txn.amount.toLocaleString()} টাকার ভাউচার ${voucherNo} সফলভাবে যুক্ত হয়েছে!`), 'success');
      } catch {
        setFunds(prevFunds);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  const deleteFundTransaction = (id: string): boolean => {
    if (!canManageFundsPermission()) {
      showToast(
        t('Access Denied: Only Cashier, Assistant Cashier, or Admin can delete transactions.', 'অনুমতি নেই: শুধুমাত্র ক্যাশিয়ার, সহকারী ক্যাশিয়ার বা অ্যাডমিন লেনদেন বাতিল করতে পারেন।'),
        'warning'
      );
      return false;
    }
    const prevFunds = funds;
    setFunds(prev => prev.filter(f => f.id !== id));
    void (async () => {
      try {
        await fsDelete(`funds/${sanitizeId(id)}`);
        showToast(t('Transaction voucher deleted from ledger', 'ভাউচারটি সফলভাবে বাতিল করা হয়েছে'), 'info');
      } catch {
        setFunds(prevFunds);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  const updateFundTransaction = (id: string, updated: Partial<FundTransaction>): boolean => {
    if (!canManageFundsPermission()) {
      showToast(
        t('Access Denied: Only Cashier, Assistant Cashier, or Admin can edit transactions.', 'অনুমতি নেই: শুধুমাত্র ক্যাশিয়ার, সহকারী ক্যাশিয়ার বা অ্যাডমিন লেনদেন এডিট করতে পারেন।'),
        'warning'
      );
      return false;
    }
    const existingTxn = funds.find(f => f.id === id);
    if (!existingTxn) return false;
    const prevFunds = funds;
    const merged = { ...existingTxn, ...updated };
    setFunds(prev => prev.map(f => (f.id === id ? merged : f)));
    void (async () => {
      try {
        await fsSet(`funds/${sanitizeId(id)}`, toFundPayload(merged), OperationType.UPDATE);
        showToast(t('Transaction record updated', 'লেনদেনের বিবরণ সফলভাবে হালনাগাদ করা হয়েছে'), 'success');
      } catch {
        setFunds(prevFunds);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  // Member Registration strictly by Admin
  const registerMemberByAdmin = (data: {
    name: string;
    email: string;
    phone: string;
    role: Member['role'];
    status?: Member['status'];
    village: string;
    bloodGroup: string;
    skills?: string[];
    interests?: string[];
    avatar?: string;
    bio?: string;
  }) => {
    if (!isAdminLoggedIn) {
      showToast(t('Only Admin can register members.', 'শুধুমাত্র অ্যাডমিন নতুন সদস্য নিবন্ধন করতে পারেন।'), 'warning');
      return;
    }
    const emailLower = data.email.trim().toLowerCase();
    const existingMember = members.find(
      m => (m.ownerEmail || m.email || '').trim().toLowerCase() === emailLower
    );
    if (emailLower && existingMember) {
      showToast(
        t(
          `"${emailLower}" is already registered as ${existingMember.name} (${existingMember.memberNo}).`,
          `"${emailLower}" ইতিমধ্যেই ${existingMember.name} (${existingMember.memberNo}) নামে নিবন্ধিত রয়েছে।`
        ),
        'warning'
      );
      return;
    }
    const newMember: Member = {
      id: `m-${Date.now()}`,
      memberNo: nextSequentialCode('SMK', members.map(m => m.memberNo)),
      name: data.name.trim(),
      email: emailLower,
      phone: data.phone.trim(),
      role: data.role || 'Member',
      status: normalizeMemberStatus(data.status),
      village: data.village || 'Gaira',
      bloodGroup: data.bloodGroup || 'O+',
      skills: data.skills && data.skills.length > 0 ? data.skills : ['Volunteering'],
      interests: data.interests && data.interests.length > 0 ? data.interests : ['Community Care'],
      joinDate: new Date().toISOString().split('T')[0],
      avatar: data.avatar || '',
      bio: data.bio || 'Registered youth member of Salmikkhang community.',
      ownerEmail: emailLower,
    };
    const prevMembers = members;
    setMembers(prev => [newMember, ...prev]);
    void (async () => {
      try {
        const mId = sanitizeId(newMember.id);
        await fsSet(`members/${mId}`, toMemberPublicPayload(newMember), OperationType.CREATE);
        await fsSet(`members/${mId}/private/contact`, toMemberPrivatePayload(newMember), OperationType.CREATE);
        await syncMemberRoleGrant(newMember);
        showToast(
          t(
            `Member ${newMember.name} registered! ID: ${newMember.memberNo}. They can sign in with Google (${emailLower}).`,
            `সদস্য ${newMember.name} নিবন্ধিত হয়েছেন! আইডি: ${newMember.memberNo}। Google (${emailLower}) দিয়ে লগইন করতে পারবেন।`
          ),
          'success'
        );
      } catch {
        setMembers(prevMembers);
        notifyCloudSyncFailure();
      }
    })();
  };

  // CRUD Actions
  const submitJoinRequest = (req: Omit<JoinRequest, 'id' | 'status' | 'date'>) => {
    const newReq: JoinRequest = {
      ...req,
      id: `jr-${Date.now()}`,
      status: 'Pending',
      date: new Date().toISOString().split('T')[0],
    };
    const prevRequests = joinRequests;
    setJoinRequests(prev => [newReq, ...prev]);
    void (async () => {
      try {
        await fsSet(`joinRequests/${sanitizeId(newReq.id)}`, toJoinRequestPayload(newReq), OperationType.CREATE);
        showToast(
          t('Application sent to Admin! The council will verify your information and register you.', 'আবেদনটি অ্যাডমিনের নিকট পাঠানো হয়েছে! তথ্যাদি যাচাই করে অ্যাডমিন আপনাকে নিবন্ধন করবেন।'),
          'success'
        );
      } catch {
        setJoinRequests(prevRequests);
        notifyCloudSyncFailure();
      }
    })();
  };

  const approveJoinRequest = (requestId: string, role: Member['role'] = 'Member') => {
    if (!isAdminLoggedIn) return;
    const req = joinRequests.find(r => r.id === requestId);
    if (!req || req.status === 'Approved') return;

    const emailLower = (req.email || '').trim().toLowerCase();
    const existingMember = emailLower
      ? members.find(m => (m.ownerEmail || m.email || '').trim().toLowerCase() === emailLower)
      : undefined;

    const prevMembers = members;
    const prevJoinRequests = joinRequests;
    const updatedReq: JoinRequest = { ...req, status: 'Approved' };
    setJoinRequests(prev => prev.map(r => (r.id === requestId ? updatedReq : r)));

    if (existingMember) {
      void (async () => {
        try {
          await fsSet(`joinRequests/${sanitizeId(requestId)}`, toJoinRequestPayload(updatedReq), OperationType.UPDATE);
          showToast(
            t(
              `${existingMember.name} is already registered (${existingMember.memberNo}). Application marked Approved.`,
              `${existingMember.name} ইতিমধ্যেই নিবন্ধিত (${existingMember.memberNo})। আবেদনটি অনুমোদিত হিসেবে চিহ্নিত হয়েছে।`
            ),
            'info'
          );
        } catch {
          setJoinRequests(prevJoinRequests);
          notifyCloudSyncFailure();
        }
      })();
      return;
    }

    const parsedSkills = parseTagList(req.skills);
    const parsedInterests = parseTagList(req.interests);
    const newMember: Member = {
      id: `m-${Date.now()}`,
      memberNo: nextSequentialCode('SMK', members.map(m => m.memberNo)),
      name: (req.name || '').trim(),
      email: emailLower,
      phone: (req.phone || '').trim(),
      role,
      status: 'Active',
      village: req.village || 'Gaira',
      bloodGroup: req.bloodGroup || 'O+',
      skills: parsedSkills.length > 0 ? parsedSkills : ['Volunteering'],
      interests: parsedInterests.length > 0 ? parsedInterests : ['Community Development'],
      joinDate: new Date().toISOString().split('T')[0],
      bio: req.reason || 'Active member of Salmikkhang Youth Community.',
      ownerEmail: emailLower,
    };

    setMembers(prev => [newMember, ...prev]);

    void (async () => {
      try {
        const mId = sanitizeId(newMember.id);
        await fsSet(`members/${mId}`, toMemberPublicPayload(newMember), OperationType.CREATE);
        await fsSet(`members/${mId}/private/contact`, toMemberPrivatePayload(newMember), OperationType.CREATE);
        await syncMemberRoleGrant(newMember);
        await fsSet(`joinRequests/${sanitizeId(requestId)}`, toJoinRequestPayload(updatedReq), OperationType.UPDATE);
        showToast(
          t(`${req.name} has been enrolled as an active member!`, `${req.name}-কে সদস্য হিসেবে নিবন্ধন করা হয়েছে!`),
          'success'
        );
      } catch {
        setMembers(prevMembers);
        setJoinRequests(prevJoinRequests);
        notifyCloudSyncFailure();
      }
    })();
  };

  const rejectJoinRequest = (requestId: string) => {
    if (!isAdminLoggedIn) return;
    const req = joinRequests.find(r => r.id === requestId);
    if (!req) return;
    const prevJoinRequests = joinRequests;
    const updatedReq: JoinRequest = { ...req, status: 'Rejected' };
    setJoinRequests(prev => prev.map(r => (r.id === requestId ? updatedReq : r)));
    void (async () => {
      try {
        await fsSet(`joinRequests/${sanitizeId(requestId)}`, toJoinRequestPayload(updatedReq), OperationType.UPDATE);
        showToast(t('Join request status updated to Rejected', 'আবেদনটি বাতিল হিসেবে চিহ্নিত হয়েছে'), 'info');
      } catch {
        setJoinRequests(prevJoinRequests);
        notifyCloudSyncFailure();
      }
    })();
  };

  const updateMember = (id: string, updated: Partial<Member>) => {
    const existingMember =
      members.find(m => m.id === id) ||
      (currentMember?.id === id ? currentMember : undefined);
    if (!existingMember) return;
    const isNewAuthRecord = !members.some(m => m.id === id) && id.startsWith('auth-');

    const userEmail = auth.currentUser?.email?.toLowerCase();
    const userUid = auth.currentUser?.uid;
    const isSelf = Boolean(
      (!previewMemberId && currentMember?.id === id && isMemberSessionUnlocked) ||
        (userUid && existingMember.ownerUid === userUid) ||
        (userEmail &&
          (existingMember.ownerEmail?.toLowerCase() === userEmail ||
            existingMember.email?.toLowerCase() === userEmail))
    );

    if (!isAdminLoggedIn && !isSelf) {
      showToast(
        t(
          'Permission denied! Only Admin can edit other members.',
          'অনুমতি নেই! শুধুমাত্র অ্যাডমিন অন্য সদস্যদের তথ্য পরিবর্তন করতে পারবেন।'
        ),
        'warning'
      );
      return;
    }

    const oldEmailLower = (existingMember.ownerEmail || existingMember.email || '').trim().toLowerCase();

    const safeUpdate: Partial<Member> = isAdminLoggedIn
      ? updated
      : {
          ...(updated.phone !== undefined ? { phone: updated.phone } : {}),
          ...(updated.village !== undefined ? { village: updated.village } : {}),
          ...(updated.bloodGroup !== undefined ? { bloodGroup: updated.bloodGroup } : {}),
          ...(updated.bio !== undefined ? { bio: updated.bio } : {}),
          ...(updated.avatar !== undefined ? { avatar: updated.avatar } : {}),
        };

    const nextEmailLower = (
      isAdminLoggedIn
        ? updated.email !== undefined
          ? updated.email
          : existingMember.ownerEmail || existingMember.email || ''
        : existingMember.ownerEmail || existingMember.email || ''
    )
      .trim()
      .toLowerCase();

    const merged: Member = {
      ...existingMember,
      ...safeUpdate,
      ...(nextEmailLower ? { email: nextEmailLower } : {}),
      ownerEmail: nextEmailLower,
    };

    const prevMembers = members;
    const prevCurrentMember = currentMember;
    setMembers(prev => (isNewAuthRecord ? [merged, ...prev] : prev.map(m => (m.id === id ? merged : m))));
    if (currentMember?.id === id) {
      setCurrentMember(merged);
    }
    if (isAdminLoggedIn && nextEmailLower && firebaseUser?.email?.toLowerCase() === nextEmailLower) {
      setGrantedRole(merged.role);
      if (!isBootstrapAdminEmail(nextEmailLower)) {
        setIsAdminLoggedIn(merged.role === 'Admin');
      }
    }

    const mId = sanitizeId(id);
    if (isAdminLoggedIn) {
      void (async () => {
        try {
          await fsSet(`members/${mId}`, toMemberPublicPayload(merged), OperationType.WRITE);
          await fsSet(`members/${mId}/private/contact`, toMemberPrivatePayload(merged), OperationType.WRITE);
          if (oldEmailLower && nextEmailLower && oldEmailLower !== nextEmailLower) {
            await removeMemberRoleGrant(oldEmailLower).catch(() => {});
          }
          await syncMemberRoleGrant(merged, permissionsConfig.memberOverrides[id]);
          if (merged.ownerUid && sanitizeId(merged.ownerUid) === merged.ownerUid && !isBootstrapAdminEmail(nextEmailLower)) {
            if (merged.role === 'Admin') {
              await fsSet(
                `admins/${merged.ownerUid}`,
                {
                  uid: merged.ownerUid,
                  email: nextEmailLower || 'admin@salmikkhang.org',
                  grantedBy: auth.currentUser?.email || BOOTSTRAP_ADMIN_EMAIL,
                },
                OperationType.WRITE
              );
            } else if (updated.role !== undefined) {
              await fsDelete(`admins/${merged.ownerUid}`).catch(() => {});
            }
          }
          showToast(t('Member details updated', 'সদস্যের তথ্য সফলভাবে হালনাগাদ করা হয়েছে'), 'success');
        } catch (err) {
          console.error('Failed to update member:', err);
          setMembers(prevMembers);
          setCurrentMember(prevCurrentMember);
          showToast(
            t(
              'Could not save update to Firestore. Ensure latest firestore.rules are published in Firebase Console.',
              'ফায়ারস্টোরে তথ্য সংরক্ষণ করা যায়নি। Firebase Console-এ সর্বশেষ firestore.rules প্রকাশ করা আছে কিনা পরীক্ষা করুন।'
            ),
            'warning'
          );
        }
      })();
    } else if (auth.currentUser?.uid) {
      const uid = auth.currentUser.uid;
      const phoneChanged =
        safeUpdate.phone !== undefined && safeUpdate.phone !== (existingMember.phone || '');
      const isAvatarOnly =
        safeUpdate.avatar !== undefined &&
        safeUpdate.phone === undefined &&
        safeUpdate.village === undefined &&
        safeUpdate.bloodGroup === undefined &&
        safeUpdate.bio === undefined;
      void (async () => {
        let publicSaved = false;
        try {
          await updateDoc(
            doc(db, 'members', mId),
            cleanObj({
              ...(safeUpdate.village !== undefined ? { village: clampStr(safeUpdate.village, 100) } : {}),
              ...(safeUpdate.bloodGroup !== undefined ? { bloodGroup: clampStr(safeUpdate.bloodGroup, 10) } : {}),
              ...(safeUpdate.bio !== undefined ? { bio: clampStr(safeUpdate.bio, 1000) } : {}),
              ...(safeUpdate.avatar !== undefined ? { avatar: clampStr(safeUpdate.avatar, 450000) } : {}),
              ...(!existingMember.ownerEmail && userEmail ? { ownerEmail: clampStr(userEmail, 160) } : {}),
              ownerUid: uid,
            })
          );
          publicSaved = true;

          if (phoneChanged) {
            await updateDoc(
              doc(db, 'members', mId, 'private', 'contact'),
              cleanObj({
                phone: clampStr(safeUpdate.phone, 40),
                ownerUid: uid,
              })
            );
          }
          showToast(
            isAvatarOnly
              ? t('Profile photo updated!', 'প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে!')
              : t('Member details updated', 'সদস্যের তথ্য সফলভাবে হালনাগাদ করা হয়েছে'),
            'success'
          );
        } catch (err) {
          if (!publicSaved) {
            setMembers(prevMembers);
            setCurrentMember(prevCurrentMember);
            logFirestoreFailure(err, OperationType.UPDATE, `members/${mId}`);
            showToast(
              t(
                'Could not upload profile update. Please check your connection and try again.',
                'প্রোফাইল আপডেট সংরক্ষণ করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
              ),
              'warning'
            );
          } else {
            // Public profile fields (including avatar) succeeded; revert only unsaved phone locally
            const withoutPhone = { ...merged, phone: existingMember.phone || '' };
            setMembers(prev => prev.map(m => (m.id === id ? withoutPhone : m)));
            if (currentMember?.id === id) {
              setCurrentMember(withoutPhone);
            }
            logFirestoreFailure(err, OperationType.UPDATE, `members/${mId}/private/contact`);
            showToast(
              t(
                'Profile photo/details saved, but phone number could not be updated in private contact.',
                'প্রোফাইল ও ছবি সংরক্ষিত হয়েছে, তবে ফোন নম্বর হালনাগাদ করা যায়নি।'
              ),
              'warning'
            );
          }
        }
      })();
    }
  };

  const deleteMember = (id: string) => {
    if (!isAdminLoggedIn) return;
    const target = members.find(m => m.id === id);
    const prevMembers = members;
    const prevCurrent = currentMember;
    setMembers(prev => prev.filter(m => m.id !== id));
    if (currentMember?.id === id) {
      setCurrentMember(null);
    }
    void (async () => {
      try {
        const mId = sanitizeId(id);
        await fsDelete(`members/${mId}/private/contact`);
        await fsDelete(`members/${mId}`);
        if (target?.email) await removeMemberRoleGrant(target.email);
        showToast(t('Member removed from directory', 'সদস্য তালিকা থেকে অপসারিত হয়েছে'), 'info');
      } catch {
        setMembers(prevMembers);
        setCurrentMember(prevCurrent);
        notifyCloudSyncFailure();
      }
    })();
  };

  const submitContactMessage = (msg: Omit<ContactMessage, 'id' | 'date' | 'status'>) => {
    const newMsg: ContactMessage = {
      ...msg,
      id: `msg-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      status: 'Unread',
    };
    const prevMessages = messages;
    setMessages(prev => [newMsg, ...prev]);
    void (async () => {
      try {
        await fsSet(`messages/${sanitizeId(newMsg.id)}`, toMessagePayload(newMsg), OperationType.CREATE);
        showToast(
          t('Your message has been sent to Salmikkhang organizers!', 'আপনার বার্তা সফলভাবে সালমিকখাং আয়োজকদের কাছে পাঠানো হয়েছে!'),
          'success'
        );
      } catch {
        setMessages(prevMessages);
        notifyCloudSyncFailure();
      }
    })();
  };

  const markMessageStatus = (id: string, status: ContactMessage['status']) => {
    if (!isAdminLoggedIn) return;
    const existingMsg = messages.find(m => m.id === id);
    if (!existingMsg) return;
    const prevMessages = messages;
    const merged: ContactMessage = { ...existingMsg, status };
    setMessages(prev => prev.map(m => (m.id === id ? merged : m)));
    void (async () => {
      try {
        await fsSet(`messages/${sanitizeId(id)}`, toMessagePayload(merged), OperationType.UPDATE);
      } catch {
        setMessages(prevMessages);
        notifyCloudSyncFailure();
      }
    })();
  };

  const deleteMessage = (id: string) => {
    if (!isAdminLoggedIn) return;
    const prevMessages = messages;
    setMessages(prev => prev.filter(m => m.id !== id));
    void (async () => {
      try {
        await fsDelete(`messages/${sanitizeId(id)}`);
        showToast(t('Message deleted', 'বার্তা মুছে ফেলা হয়েছে'), 'info');
      } catch {
        setMessages(prevMessages);
        notifyCloudSyncFailure();
      }
    })();
  };

  const toggleEventRsvp = (eventId: string, userNameOrEmail: string) => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) {
      showToast(
        t('Please sign in with Google to RSVP for community events.', 'অনুষ্ঠানে অংশগ্রহণ নিশ্চিত করতে অনুগ্রহ করে Google দিয়ে লগইন করুন।'),
        'info'
      );
      openModal('login');
      return;
    }

    const ev = events.find(e => e.id === eventId);
    if (!ev) return;

    const identifier = currentMember?.name || auth.currentUser.displayName || userNameOrEmail;
    const currentRsvps = Array.isArray(ev.rsvps) ? ev.rsvps : [];
    const exists = currentRsvps.includes(identifier);
    const updatedRsvps = exists ? currentRsvps.filter(u => u !== identifier) : [...currentRsvps, identifier];

    const prevEvents = events;
    setEvents(prev => prev.map(item => (item.id === eventId ? { ...item, rsvps: updatedRsvps } : item)));

    void (async () => {
      try {
        await updateDoc(doc(db, 'events', sanitizeId(eventId)), {
          rsvps: updatedRsvps.slice(0, 500),
        });
        showToast(
          exists
            ? t('You canceled your RSVP for this event.', 'আপনি এই ইভেন্টের অংশগ্রহণ বাতিল করেছেন।')
            : t('RSVP confirmed! See you at the event.', 'আপনার অংশগ্রহণ নিশ্চিত হয়েছে! অনুষ্ঠানে দেখা হবে।'),
          exists ? 'info' : 'success'
        );
      } catch (err) {
        setEvents(prevEvents);
        logFirestoreFailure(err, OperationType.UPDATE, `events/${eventId}`);
        notifyCloudSyncFailure();
      }
    })();
  };

  const addEvent = (event: Omit<CommunityEvent, 'id' | 'rsvps'>) => {
    if (!canManageEventsPermission()) return;
    const newEvent: CommunityEvent = {
      ...event,
      id: `ev-${Date.now()}`,
      rsvps: [],
    };
    const prevEvents = events;
    const prevNotifications = notifications;
    setEvents(prev => [newEvent, ...prev]);

    const notif: MemberNotification = {
      id: `notif-${Date.now()}`,
      title: `New Event: ${event.title}`,
      titleBn: `নতুন অনুষ্ঠান: ${event.titleBn || event.title}`,
      message: `${event.date} · ${event.location} (${event.visibility === 'members_only' ? 'Members Only' : 'Public'})`,
      messageBn: `${event.date} · ${event.locationBn || event.location}`,
      date: event.date,
      type: 'event',
      read: false,
    };
    setNotifications(prev => [notif, ...prev]);

    void (async () => {
      try {
        await fsSet(`events/${sanitizeId(newEvent.id)}`, toEventPayload(newEvent), OperationType.CREATE);
        await fsSet(`notifications/${sanitizeId(notif.id)}`, toNotificationPayload(notif), OperationType.CREATE);
        showToast(
          t('Event announced and notification sent to members', 'নতুন অনুষ্ঠান যুক্ত হয়েছে এবং সদস্যদের নোটিফিকেশন পাঠানো হয়েছে'),
          'success'
        );
        const appUrl =
          typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://salmikkhang.vercel.app/';
        void dispatchAutomaticEmailAlert(buildDraftFromEvent(newEvent, appUrl));
      } catch {
        setEvents(prevEvents);
        setNotifications(prevNotifications);
        notifyCloudSyncFailure();
      }
    })();
  };

  const updateEvent = (id: string, event: Partial<CommunityEvent>) => {
    if (!canManageEventsPermission()) return;
    const existingEv = events.find(e => e.id === id);
    if (!existingEv) return;
    const prevEvents = events;
    const merged = { ...existingEv, ...event };
    setEvents(prev => prev.map(e => (e.id === id ? merged : e)));
    void (async () => {
      try {
        await fsSet(`events/${sanitizeId(id)}`, toEventPayload(merged), OperationType.UPDATE);
        showToast(t('Event updated successfully', 'ইভেন্ট সফলভাবে হালনাগাদ হয়েছে'), 'success');
      } catch {
        setEvents(prevEvents);
        notifyCloudSyncFailure();
      }
    })();
  };

  const deleteEvent = (id: string) => {
    if (!canManageEventsPermission()) return;
    const prevEvents = events;
    setEvents(prev => prev.filter(e => e.id !== id));
    void (async () => {
      try {
        await fsDelete(`events/${sanitizeId(id)}`);
        showToast(t('Event removed', 'অনুষ্ঠানটি মুছে ফেলা হয়েছে'), 'info');
      } catch {
        setEvents(prevEvents);
        notifyCloudSyncFailure();
      }
    })();
  };

  // Independent Event Records & Attendance Archive (survives deleting events/notices)
  const addEventRecord = (
    record: Omit<EventRecord, 'id' | 'recordNo' | 'attendeeMemberIds' | 'recordedBy' | 'recordedByUid' | 'createdAt'>
  ): boolean => {
    if (!canManageEventRecordsPermission()) {
      showToast(
        t(
          'Access Denied: Only Admin or an authorized Event Record manager can add records.',
          'অনুমতি নেই: শুধুমাত্র অ্যাডমিন বা দায়িত্বপ্রাপ্ত ব্যক্তি ইভেন্ট রেকর্ড যুক্ত করতে পারবেন।'
        ),
        'warning'
      );
      return false;
    }

    const uid = auth.currentUser?.uid || 'admin';
    const recordNo = nextSequentialCode('EVR', eventRecords.map((r) => r.recordNo));
    const recordedBy = currentMember?.name
      ? `${currentMember.name} (${currentMember.role})`
      : isAdminLoggedIn
      ? 'Admin Council'
      : 'Event Coordinator';
    const attendees = Array.isArray(record.attendees) ? record.attendees : [];
    const presentIds = Array.from(
      new Set(
        attendees
          .filter((a) => a.status === 'Present' && a.memberId)
          .map((a) => sanitizeId(a.memberId))
      )
    );
    const newRecord: EventRecord = {
      ...record,
      id: `evr-${Date.now()}`,
      recordNo,
      attendees,
      attendeeMemberIds: presentIds,
      recordedBy,
      recordedByUid: uid,
      createdAt: new Date().toISOString(),
    };

    const prevRecords = eventRecords;
    setEventRecords((prev) => [newRecord, ...prev]);
    void (async () => {
      try {
        await fsSet(
          `eventRecords/${sanitizeId(newRecord.id)}`,
          toEventRecordPayload(newRecord, uid),
          OperationType.CREATE
        );
        showToast(
          t('Event record & attendance archived permanently!', 'ইভেন্ট রেকর্ড ও উপস্থিতি স্থায়ীভাবে সংরক্ষিত হয়েছে!'),
          'success'
        );
      } catch {
        setEventRecords(prevRecords);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  const updateEventRecord = (id: string, updated: Partial<EventRecord>): boolean => {
    if (!canManageEventRecordsPermission()) {
      showToast(
        t(
          'Access Denied: Only Admin or an authorized Event Record manager can update records.',
          'অনুমতি নেই: শুধুমাত্র অ্যাডমিন বা দায়িত্বপ্রাপ্ত ব্যক্তি ইভেন্ট রেকর্ড এডিট করতে পারবেন।'
        ),
        'warning'
      );
      return false;
    }
    const existingRec = eventRecords.find((r) => r.id === id);
    if (!existingRec) return false;

    const mergedAttendees = Array.isArray(updated.attendees) ? updated.attendees : existingRec.attendees;
    const presentIds = Array.from(
      new Set(
        mergedAttendees
          .filter((a) => a.status === 'Present' && a.memberId)
          .map((a) => sanitizeId(a.memberId))
      )
    );
    const merged: EventRecord = {
      ...existingRec,
      ...updated,
      id: existingRec.id,
      attendees: mergedAttendees,
      attendeeMemberIds: presentIds,
      updatedAt: new Date().toISOString(),
    };

    const prevRecords = eventRecords;
    setEventRecords((prev) => prev.map((r) => (r.id === id ? merged : r)));
    void (async () => {
      try {
        await fsSet(
          `eventRecords/${sanitizeId(id)}`,
          toEventRecordPayload(merged),
          OperationType.UPDATE
        );
        showToast(
          t('Event record & attendance updated!', 'ইভেন্ট রেকর্ড ও উপস্থিতি হালনাগাদ করা হয়েছে!'),
          'success'
        );
      } catch {
        setEventRecords(prevRecords);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  const deleteEventRecord = (id: string): boolean => {
    if (!canManageEventRecordsPermission()) {
      showToast(
        t(
          'Access Denied: Only Admin or an authorized Event Record manager can delete an event record.',
          'অনুমতি নেই: শুধুমাত্র অ্যাডমিন বা দায়িত্বপ্রাপ্ত ব্যক্তি সম্পূর্ণ ইভেন্ট রেকর্ড মুছতে পারবেন।'
        ),
        'warning'
      );
      return false;
    }
    const prevRecords = eventRecords;
    setEventRecords((prev) => prev.filter((r) => r.id !== id));
    void (async () => {
      try {
        await fsDelete(`eventRecords/${sanitizeId(id)}`);
        showToast(
          t('Entire event record permanently deleted.', 'সম্পূর্ণ ইভেন্ট রেকর্ড স্থায়ীভাবে মুছে ফেলা হয়েছে।'),
          'info'
        );
      } catch {
        setEventRecords(prevRecords);
        notifyCloudSyncFailure();
      }
    })();
    return true;
  };

  // Add Notice with PDF & Notification dispatch
  const addNewsItem = (item: Omit<NewsItem, 'id'>) => {
    if (!canManageNoticesPermission()) return;
    const newItem: NewsItem = {
      ...item,
      visibility: item.visibility || 'public',
      id: `n-${Date.now()}`,
    };
    const prevNews = news;
    const prevNotifications = notifications;
    setNews(prev => [newItem, ...prev]);

    const notif: MemberNotification = {
      id: `notif-${Date.now()}`,
      title: item.title,
      titleBn: item.titleBn,
      message: `${item.visibility === 'members_only' ? '[Members Only] ' : ''}${item.summary || (item.content || '').slice(0, 100)}`,
      messageBn: `${item.visibility === 'members_only' ? '[শুধুমাত্র সদস্য] ' : ''}${item.summaryBn || (item.contentBn || '').slice(0, 100)}`,
      date: item.date || new Date().toISOString().split('T')[0],
      type: 'notice',
      pdfAttachment: item.pdfAttachment,
      read: false,
    };
    setNotifications(prev => [notif, ...prev]);

    void (async () => {
      try {
        await fsSet(`news/${sanitizeId(newItem.id)}`, toNewsPayload(newItem), OperationType.CREATE);
        await fsSet(`notifications/${sanitizeId(notif.id)}`, toNotificationPayload(notif), OperationType.CREATE);
        showToast(
          item.visibility === 'members_only'
            ? t('Private Notice published for Members Only!', 'শুধুমাত্র সদস্যদের জন্য অভ্যন্তরীণ নোটিশ প্রকাশিত হয়েছে!')
            : item.pdfAttachment
            ? t('Public Notice & PDF document published! Notification dispatched to all members.', 'পাবলিক নোটিশ ও PDF প্রকাশিত হয়েছে! সকল সদস্যদের নোটিফিকেশন পাঠানো হয়েছে।')
            : t('Notice / News published!', 'খবর বা নোটিশ প্রকাশিত হয়েছে!'),
          'success'
        );
        const appUrl =
          typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://salmikkhang.vercel.app/';
        void dispatchAutomaticEmailAlert(buildDraftFromNews(newItem, appUrl));
      } catch {
        setNews(prevNews);
        setNotifications(prevNotifications);
        notifyCloudSyncFailure();
      }
    })();
  };

  const updateNewsItem = (id: string, item: Partial<NewsItem>) => {
    if (!canManageNoticesPermission()) return;
    const existingNews = news.find(n => n.id === id);
    if (!existingNews) return;
    const prevNews = news;
    const merged = { ...existingNews, ...item };
    setNews(prev => prev.map(n => (n.id === id ? merged : n)));
    void (async () => {
      try {
        await fsSet(`news/${sanitizeId(id)}`, toNewsPayload(merged), OperationType.UPDATE);
        showToast(t('News item updated', 'সংবাদটি হালনাগাদ করা হয়েছে'), 'success');
      } catch {
        setNews(prevNews);
        notifyCloudSyncFailure();
      }
    })();
  };

  const deleteNewsItem = (id: string) => {
    if (!canManageNoticesPermission()) return;
    const prevNews = news;
    setNews(prev => prev.filter(n => n.id !== id));
    void (async () => {
      try {
        await fsDelete(`news/${sanitizeId(id)}`);
        showToast(t('News item deleted', 'সংবাদটি মুছে ফেলা হয়েছে'), 'info');
      } catch {
        setNews(prevNews);
        notifyCloudSyncFailure();
      }
    })();
  };

  const markNotificationAsRead = (id: string) => {
    const prevNotifications = notifications;
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
    if (auth.currentUser?.emailVerified) {
      void (async () => {
        try {
          await updateDoc(doc(db, 'notifications', sanitizeId(id)), { read: true });
        } catch (err) {
          setNotifications(prevNotifications);
          logFirestoreFailure(err, OperationType.UPDATE, `notifications/${id}`);
        }
      })();
    }
  };

  const clearAllNotifications = () => {
    const ids = notifications.filter(n => !n.read).map(n => n.id);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    if (auth.currentUser?.emailVerified) {
      ids.forEach((id) => {
        void updateDoc(doc(db, 'notifications', sanitizeId(id)), { read: true }).catch((err) =>
          logFirestoreFailure(err, OperationType.UPDATE, `notifications/${id}`)
        );
      });
    }
    showToast(t('All notifications marked as read', 'সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত করা হয়েছে'), 'info');
  };

  const addProject = (proj: Omit<Project, 'id'>) => {
    if (!canManageProjectsPermission()) return;
    const newProj: Project = {
      ...proj,
      id: `p-${Date.now()}`,
    };
    const prevProjects = projects;
    const prevNotifications = notifications;
    const canAlsoNotifyFeed =
      isAdminLoggedIn || canManageNoticesPermission() || canManageEventsPermission();
    const projectNotif: MemberNotification = {
      id: `notif-${Date.now()}`,
      title: `New Project: ${proj.title}`,
      titleBn: `নতুন প্রকল্প: ${proj.titleBn || proj.title}`,
      message: `${proj.category} · ${proj.status} (${proj.progress || 0}%)`,
      messageBn: `${proj.categoryBn || proj.category} · ${proj.statusBn || proj.status}`,
      date: new Date().toISOString().split('T')[0],
      type: 'notice',
      read: false,
    };

    setProjects(prev => [newProj, ...prev]);
    if (canAlsoNotifyFeed) {
      setNotifications(prev => [projectNotif, ...prev]);
    }
    void (async () => {
      try {
        await fsSet(`projects/${sanitizeId(newProj.id)}`, toProjectPayload(newProj), OperationType.CREATE);
        if (canAlsoNotifyFeed) {
          await fsSet(
            `notifications/${sanitizeId(projectNotif.id)}`,
            toNotificationPayload(projectNotif),
            OperationType.CREATE
          ).catch(() => {});
        }
        showToast(t('Project added', 'নতুন উদ্যোগ যুক্ত হয়েছে'), 'success');
        const appUrl =
          typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://salmikkhang.vercel.app/';
        void dispatchAutomaticEmailAlert(buildDraftFromProject(newProj, appUrl));
      } catch {
        setProjects(prevProjects);
        setNotifications(prevNotifications);
        notifyCloudSyncFailure();
      }
    })();
  };

  const updateProject = (id: string, proj: Partial<Project>) => {
    if (!canManageProjectsPermission()) return;
    const existingProj = projects.find(p => p.id === id);
    if (!existingProj) return;
    const prevProjects = projects;
    const merged = { ...existingProj, ...proj };
    setProjects(prev => prev.map(p => (p.id === id ? merged : p)));
    void (async () => {
      try {
        await fsSet(`projects/${sanitizeId(id)}`, toProjectPayload(merged), OperationType.UPDATE);
        showToast(t('Project updated', 'প্রকল্প হালনাগাদ হয়েছে'), 'success');
      } catch {
        setProjects(prevProjects);
        notifyCloudSyncFailure();
      }
    })();
  };

  const deleteProject = (id: string) => {
    if (!canManageProjectsPermission()) return;
    const prevProjects = projects;
    setProjects(prev => prev.filter(p => p.id !== id));
    void (async () => {
      try {
        await fsDelete(`projects/${sanitizeId(id)}`);
        showToast(t('Project removed', 'উদ্যোগটি অপসারণ করা হয়েছে'), 'info');
      } catch {
        setProjects(prevProjects);
        notifyCloudSyncFailure();
      }
    })();
  };

  const addGalleryItem = (item: Omit<GalleryItem, 'id'>) => {
    if (!canManageGalleryPermission()) return;
    const newItem: GalleryItem = {
      ...item,
      id: `g-${Date.now()}`,
      visibility: 'public',
    };
    const prevGallery = gallery;
    setGallery(prev => [newItem, ...prev]);
    void (async () => {
      try {
        await fsSet(`gallery/${sanitizeId(newItem.id)}`, toGalleryPayload(newItem), OperationType.CREATE);
        showToast(t('Photo album item added', 'গ্যালারিতে নতুন ছবি যুক্ত হয়েছে'), 'success');
      } catch {
        setGallery(prevGallery);
        notifyCloudSyncFailure();
      }
    })();
  };

  const updateGalleryItem = (id: string, item: Partial<GalleryItem>) => {
    if (!canManageGalleryPermission()) return;
    const existingItem = gallery.find(g => g.id === id);
    if (!existingItem) return;
    const prevGallery = gallery;
    const merged: GalleryItem = {
      ...existingItem,
      ...item,
      id: existingItem.id,
      visibility: 'public',
    };
    setGallery(prev => prev.map(g => (g.id === id ? merged : g)));
    void (async () => {
      try {
        await fsSet(`gallery/${sanitizeId(id)}`, toGalleryPayload(merged), OperationType.UPDATE);
        showToast(t('Gallery photo updated', 'গ্যালারির ছবি হালনাগাদ হয়েছে'), 'success');
      } catch {
        setGallery(prevGallery);
        notifyCloudSyncFailure();
      }
    })();
  };

  const deleteGalleryItem = (id: string) => {
    if (!canManageGalleryPermission()) return;
    const prevGallery = gallery;
    setGallery(prev => prev.filter(g => g.id !== id));
    void (async () => {
      try {
        await fsDelete(`gallery/${sanitizeId(id)}`);
        showToast(t('Gallery photo deleted', 'ছবিটি মুছে ফেলা হয়েছে'), 'info');
      } catch {
        setGallery(prevGallery);
        notifyCloudSyncFailure();
      }
    })();
  };

  const addDiscussionPost = (text: string, category: DiscussionPost['category']) => {
    if (!auth.currentUser?.uid || !auth.currentUser.emailVerified) {
      showToast(t('Please sign in with Google to post.', 'পোস্ট করতে Google দিয়ে লগইন করুন।'), 'warning');
      return;
    }
    const uid = auth.currentUser.uid;
    const author = currentMember?.name || auth.currentUser.displayName || 'Village Member';
    const role = currentMember?.role || 'Member';
    const avatar = currentMember?.avatar || auth.currentUser.photoURL || undefined;
    const newPost: DiscussionPost = {
      id: `d-${Date.now()}`,
      authorUid: uid,
      authorName: author,
      authorRole: role,
      ...(avatar ? { authorAvatar: avatar } : {}),
      date: new Date().toISOString().split('T')[0],
      text,
      category,
      likes: 0,
      likedByMe: false,
      likedByUids: [],
      replies: [],
    };
    const prevDiscussions = discussions;
    setDiscussions(prev => sortDiscussionsNewestFirst([newPost, ...prev]));
    void (async () => {
      try {
        await fsSet(`discussions/${sanitizeId(newPost.id)}`, toDiscussionPayload(newPost, uid), OperationType.CREATE);
        showToast(t('Your thought has been posted on the Youth Wall!', 'আপনার বার্তাটি যুব ফোরামে যুক্ত হয়েছে!'), 'success');
      } catch {
        setDiscussions(prevDiscussions);
        notifyCloudSyncFailure();
      }
    })();
  };

  const likeDiscussionPost = (id: string) => {
    if (!auth.currentUser?.uid || !auth.currentUser.emailVerified) return;
    const uid = auth.currentUser.uid;
    const target = discussions.find(p => p.id === id);
    if (!target) return;

    const uids = Array.isArray(target.likedByUids) ? target.likedByUids : [];
    const alreadyLiked = uids.includes(uid);
    const updatedUids = alreadyLiked ? uids.filter(u => u !== uid) : [...uids, uid];
    const updatedLikes = alreadyLiked ? Math.max(0, target.likes - 1) : target.likes + 1;

    const prevDiscussions = discussions;
    setDiscussions(prev =>
      prev.map(p => (p.id === id ? { ...p, likedByMe: !alreadyLiked, likedByUids: updatedUids, likes: updatedLikes } : p))
    );

    void (async () => {
      try {
        await updateDoc(doc(db, 'discussions', sanitizeId(id)), {
          likes: updatedLikes,
          likedByUids: updatedUids.slice(0, 500),
        });
      } catch (err) {
        setDiscussions(prevDiscussions);
        logFirestoreFailure(err, OperationType.UPDATE, `discussions/${id}`);
        notifyCloudSyncFailure();
      }
    })();
  };

  const addDiscussionReply = (postId: string, text: string) => {
    if (!auth.currentUser?.uid || !auth.currentUser.emailVerified) return;
    const target = discussions.find(p => p.id === postId);
    if (!target) return;

    const author = currentMember?.name || auth.currentUser.displayName || 'Community Member';
    const role = currentMember?.role || 'Member';
    const replyItem = {
      id: `dr-${Date.now()}`,
      author,
      role,
      text,
      date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const updatedReplies = [...target.replies, replyItem].slice(0, 200);

    const prevDiscussions = discussions;
    setDiscussions(prev =>
      prev.map(p => (p.id === postId ? { ...p, replies: updatedReplies } : p))
    );

    void (async () => {
      try {
        await updateDoc(doc(db, 'discussions', sanitizeId(postId)), {
          replies: updatedReplies,
        });
        showToast(t('Reply added to discussion', 'মন্তব্য সফলভাবে যুক্ত হয়েছে'), 'success');
      } catch (err) {
        setDiscussions(prevDiscussions);
        logFirestoreFailure(err, OperationType.UPDATE, `discussions/${postId}`);
        notifyCloudSyncFailure();
      }
    })();
  };

  const deleteDiscussionPost = (id: string) => {
    const target = discussions.find(p => p.id === id);
    if (!target) return;
    const uid = auth.currentUser?.uid;
    if (!isAdminLoggedIn && (!uid || target.authorUid !== uid)) {
      showToast(
        t('Only Admin or the post author can delete this post.', 'শুধুমাত্র অ্যাডমিন বা পোস্টদাতা এটি মুছতে পারবেন।'),
        'warning'
      );
      return;
    }
    const prevDiscussions = discussions;
    setDiscussions(prev => prev.filter(p => p.id !== id));
    void (async () => {
      try {
        await fsDelete(`discussions/${sanitizeId(id)}`);
        showToast(t('Discussion post removed', 'ফোরাম পোস্টটি মুছে ফেলা হয়েছে'), 'info');
      } catch {
        setDiscussions(prevDiscussions);
        notifyCloudSyncFailure();
      }
    })();
  };

  const updateSettings = async (newSettings: Partial<CommunitySettings>): Promise<boolean> => {
    if (!isAdminLoggedIn) {
      showToast(t('Only Admin can update site settings.', 'শুধুমাত্র অ্যাডমিন সাইটের সেটিংস পরিবর্তন করতে পারবেন।'), 'warning');
      return false;
    }

    const prevHeroBgAsset = heroBgAsset;
    const prevSiteBgAsset = siteBgAsset;
    const prevSettingsMain = settingsMain;
    const hasHeroUpdate = Object.prototype.hasOwnProperty.call(newSettings, 'heroBackground');
    const hasSiteUpdate = Object.prototype.hasOwnProperty.call(newSettings, 'siteBackground');

    try {
      if (hasHeroUpdate) {
        const val = newSettings.heroBackground;
        if (val) {
          const clamped = clampStr(val, 580000);
          setHeroBgAsset(clamped);
          await fsSet('settings/heroBackground', { dataUrl: clamped, updatedAt: new Date().toISOString() }, OperationType.WRITE);
        } else {
          setHeroBgAsset(undefined);
          await fsDelete('settings/heroBackground');
        }
        if (settingsMain.heroBackground !== undefined) {
          const { heroBackground: _oldHb, siteBackground: _oldSb, ...cleanExisting } = settingsMain;
          setSettingsMain(cleanExisting);
          await fsSet('settings/main', toSettingsMainPayload(cleanExisting), OperationType.WRITE);
        }
      }

      if (hasSiteUpdate) {
        const val = newSettings.siteBackground;
        if (val) {
          const clamped = clampStr(val, 580000);
          setSiteBgAsset(clamped);
          await fsSet('settings/siteBackground', { dataUrl: clamped, updatedAt: new Date().toISOString() }, OperationType.WRITE);
        } else {
          setSiteBgAsset(undefined);
          await fsDelete('settings/siteBackground');
        }
        if (settingsMain.siteBackground !== undefined) {
          const { heroBackground: _oldHb, siteBackground: _oldSb, ...cleanExisting } = settingsMain;
          setSettingsMain(cleanExisting);
          await fsSet('settings/main', toSettingsMainPayload(cleanExisting), OperationType.WRITE);
        }
      }

      const { heroBackground: _hb, siteBackground: _sb, ...mainUpdates } = newSettings;
      if (Object.keys(mainUpdates).length > 0) {
        const { heroBackground: _oldHb, siteBackground: _oldSb, ...cleanExisting } = settingsMain;
        const mergedMain = { ...cleanExisting, ...mainUpdates };
        setSettingsMain(mergedMain);
        await fsSet('settings/main', toSettingsMainPayload(mergedMain), OperationType.WRITE);
      }

      if (!hasHeroUpdate && !hasSiteUpdate) {
        showToast(t('Community settings saved to cloud database', 'কমিউনিটির সেটিংস ক্লাউড ডেটাবেসে সংরক্ষিত হয়েছে'), 'success');
      }
      return true;
    } catch (err) {
      setHeroBgAsset(prevHeroBgAsset);
      setSiteBgAsset(prevSiteBgAsset);
      setSettingsMain(prevSettingsMain);
      throw err;
    }
  };

  const resetAllData = () => {
    if (!isAdminLoggedIn) return;
    void (async () => {
      try {
        const res = await purgeLegacyDemoFirestoreData();
        if (res.deleted) {
          safeStorage.set(LEGACY_DEMO_PURGED_KEY, '1');
          showToast(
            t(
              'All old demo data deleted. Only your uploaded records remain.',
              'পুরনো সব ডেমো ডাটা মুছে ফেলা হয়েছে। এখন শুধু আপনার আপলোড করা তথ্যই রয়েছে।'
            ),
            'success'
          );
        } else {
          notifyCloudSyncFailure();
        }
      } catch {
        notifyCloudSyncFailure();
      }
    })();
  };

  const restoreFromPreviousDatabase = async () => {
    if (!isAdminLoggedIn) {
      showToast(
        t('Only Admin can restore database records.', 'শুধুমাত্র অ্যাডমিন ডেটাবেসের তথ্য পুনরুদ্ধার করতে পারবেন।'),
        'warning'
      );
      return;
    }
    try {
      const snapshot = await fetchPreviousDbPublicSnapshot(
        ACTIVE_FIREBASE_PROJECT_ID === PREVIOUS_FIREBASE_PROJECT_ID
          ? 'force-read'
          : ACTIVE_FIREBASE_PROJECT_ID
      );
      if (!snapshot) {
        showToast(
          t(
            'Could not load any records from the previous database.',
            'আগের ডেটাবেস থেকে কোনো তথ্য পাওয়া যায়নি।'
          ),
          'warning'
        );
        return;
      }
      previousSnapshotRef.current = snapshot;
      setPreviousDbFallback(snapshot);
      const { settingsRestored, itemsRestored } = await restorePublicSnapshotToFirestore(snapshot, {
        overwriteExistingSettings: true,
      });
      await ensureBootstrapAdminDirectoryRecords();
      showToast(
        t(
          `Restored ${itemsRestored} public item(s)${settingsRestored ? ' and community settings' : ''} from the previous database!`,
          `আগের ডেটাবেস থেকে ${itemsRestored}টি পাবলিক তথ্য${settingsRestored ? ' ও কমিউনিটি সেটিংস' : ''} সফলভাবে সংরক্ষণ হয়েছে!`
        ),
        'success'
      );
    } catch {
      notifyCloudSyncFailure();
    }
  };

  const importDataJSON = async (file: File) => {
    if (!isAdminLoggedIn) {
      showToast(
        t('Only Admin can import backup JSON.', 'শুধুমাত্র অ্যাডমিন ব্যাকআপ JSON ইমপোর্ট করতে পারবেন।'),
        'warning'
      );
      return;
    }
    try {
      const text = await file.text();
      const parsedJson = JSON.parse(text) as unknown;
      const bundle = parseBackupImportBundle(parsedJson);
      if (!bundle) {
        showToast(
          t('Invalid Salmikkhang backup JSON file.', 'অকার্যকর Salmikkhang ব্যাকআপ JSON ফাইল।'),
          'warning'
        );
        return;
      }
      const { importedCount } = await importBackupBundleToFirestore(bundle);
      showToast(
        t(
          `Imported ${importedCount} record(s) into the cloud database!`,
          `ক্লাউড ডেটাবেসে ${importedCount}টি তথ্য সফলভাবে ইমপোর্ট হয়েছে!`
        ),
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
      if (err instanceof SyntaxError || msg.includes('json')) {
        showToast(
          t('The selected file is not a valid JSON file.', 'নির্বাচিত ফাইলটি সঠিক JSON ফরম্যাটে নেই।'),
          'warning'
        );
      } else if (msg.includes('permission') || msg.includes('missing or insufficient')) {
        showToast(
          t(
            'Cloud database denied backup import. Make sure you are signed in with an authorized Admin Gmail and latest firestore.rules are published.',
            'ক্লাউড ডেটাবেস ব্যাকআপ ইমপোর্টে অনুমতি দেয়নি। অনুমোদিত অ্যাডমিন Gmail দিয়ে লগইন ও firestore.rules প্রকাশ করা আছে কিনা পরীক্ষা করুন।'
          ),
          'warning'
        );
      } else {
        showToast(
          t('Could not import JSON backup file. Please check the file contents and database connection.', 'JSON ব্যাকআপ ফাইল ইমপোর্ট করা যায়নি। ফাইল ও ডেটাবেস সংযোগ পরীক্ষা করুন।'),
          'warning'
        );
      }
    }
  };

  const exportDataJSON = () => {
    const bundle = {
      settings,
      members,
      joinRequests,
      events: effectiveEvents,
      news: effectiveNews,
      notifications,
      projects: effectiveProjects,
      gallery: effectiveGallery,
      messages,
      discussions,
      funds,
      villageResidents,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salmikkhang-community-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('Data exported as JSON file', 'সকল তথ্য JSON ফাইলে রপ্তানি করা হয়েছে'), 'success');
  };

  // Automatic background email delivery to all active members (zero login popup or manual confirmation)
  const dispatchAutomaticEmailAlert = async (draft: GmailNotificationDraft): Promise<void> => {
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) return;

      const recipientInfo = collectNotificationRecipients({
        members: membersRef.current,
        messages,
        joinRequests,
        visibility: draft.visibility,
        excludeSenderEmail: DEFAULT_GMAIL_SENDER,
      });
      if (recipientInfo.allEmails.length === 0) return;

      const response = await fetch('/api/auto-notify', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipients: recipientInfo.allEmails,
          subject: buildDefaultSubject(draft),
          draft,
        }),
      });

      if (!response.ok) return;
      const data = (await response.json().catch(() => null)) as {
        configured?: boolean;
        sentCount?: number;
      } | null;

      if (data?.configured && typeof data.sentCount === 'number' && data.sentCount > 0) {
        showToast(
          t(
            `Automatic email notification delivered to ${data.sentCount} member(s).`,
            `সকল সদস্যকে (${data.sentCount} জন) স্বয়ংক্রিয়ভাবে ইমেইল পাঠানো হয়েছে।`
          ),
          'success'
        );
      }
    } catch {
      // Never block or disrupt notice/event/project publishing if email network is temporarily offline
    }
  };

  const enableDeviceAlerts = async (): Promise<boolean> => {
    const permission = await requestDeviceNotificationAccess();
    setDeviceNotificationPermission(permission);
    if (permission === 'granted') {
      setDeviceAlertsEnabled(true);
      await registerPeriodicBackgroundSync();
      void dispatchDeviceNotification(
        {
          id: `enabled-${Date.now()}`,
          kind: 'notice',
          title: t('Salmikkhang Notifications Enabled', 'সালমিকখাং নোটিফিকেশন চালু হয়েছে'),
          body: t(
            'You will now receive live notices, events, and community updates.',
            'এখন থেকে নতুন নোটিশ, অনুষ্ঠান ও কমিউনিটি আপডেট সাথে সাথে পাবেন।'
          ),
        },
        logoImg
      );
      showToast(
        t(
          'Phone & device background alerts enabled!',
          'ফোন ও ডিভাইস ব্যাকগ্রাউন্ড নোটিফিকেশন চালু হয়েছে!'
        ),
        'success'
      );
      return true;
    }
    setDeviceAlertsEnabled(false);
    showToast(
      permission === 'unsupported'
        ? t(
            'Browser alerts are not supported on this device.',
            'এই ব্রাউজারে সরাসরি নোটিফিকেশন সাপোর্ট নেই।'
          )
        : t(
            'Notification permission was blocked. Allow notifications in browser/phone settings.',
            'নোটিফিকেশন অনুমতি ব্লক করা আছে। ফোনের সেটিংস থেকে চালু করুন।'
          ),
      'warning'
    );
    return false;
  };

  const disableDeviceAlerts = () => {
    setDeviceAlertsPreference(false);
    setDeviceAlertsEnabled(false);
    showToast(
      t('Phone background alerts paused.', 'ফোন ব্যাকগ্রাউন্ড নোটিফিকেশন বন্ধ করা হয়েছে।'),
      'info'
    );
  };

  // Monitor live Firestore updates to trigger PWA/Device notifications & update App Badge
  useEffect(() => {
    const unreadCount = notifications.filter((n) => !n.read).length;
    updateAppUnreadBadge(unreadCount);

    const candidates: CommunityAlertCandidate[] = [
      ...effectiveNews.map((item) => ({
        id: `news:${item.id}`,
        kind: ((item.category || '').toLowerCase().includes('notice') ? 'notice' : 'news') as
          | 'notice'
          | 'news',
        title: `Salmikkhang: ${t(item.title, item.titleBn || item.title)}`,
        body: t(item.summary || item.content || '', item.summaryBn || item.contentBn || item.summary || ''),
      })),
      ...effectiveEvents.map((ev) => ({
        id: `event:${ev.id}`,
        kind: 'event' as const,
        title: `Salmikkhang Event: ${t(ev.title, ev.titleBn || ev.title)}`,
        body: `${ev.date} · ${t(ev.location, ev.locationBn || ev.location)}`,
      })),
      ...effectiveProjects.map((proj) => ({
        id: `project:${proj.id}`,
        kind: 'project' as const,
        title: `Salmikkhang Project: ${t(proj.title, proj.titleBn || proj.title)}`,
        body: t(proj.description || '', proj.descriptionBn || proj.description || ''),
      })),
    ];

    if (candidates.length === 0) return;

    // On first non-empty snapshot in this session, establish baseline so old items do not spam
    if (!alertsBaselineReadyRef.current) {
      alertsBaselineReadyRef.current = true;
      const baseline = detectNewCommunityUpdates(seenAlertIdsRef.current, candidates);
      seenAlertIdsRef.current = baseline.nextSeenIds;
      saveSeenAlertIds(baseline.nextSeenIds);
      return;
    }

    const { nextSeenIds, newAlerts } = detectNewCommunityUpdates(seenAlertIdsRef.current, candidates);
    seenAlertIdsRef.current = nextSeenIds;
    saveSeenAlertIds(nextSeenIds);

    if (deviceAlertsEnabled && deviceNotificationPermission === 'granted' && newAlerts.length > 0) {
      newAlerts.slice(0, 3).forEach((alert) => {
        void dispatchDeviceNotification(alert, logoImg);
      });
    }
  }, [effectiveNews, effectiveEvents, effectiveProjects, notifications, deviceAlertsEnabled, deviceNotificationPermission]);

  return (
    <CommunityContext.Provider
      value={{
        currentView,
        setCurrentView,
        language,
        setLanguage,
        toggleLanguage,
        t,
        theme,
        setTheme,
        firebaseUser,
        authLoading,
        authPopupPending,
        authPopupBlockedInFrame,
        authError,
        clearAuthError,
        memberAccessNotice,
        clearMemberAccessNotice,
        adminAccessWarning,
        clearAdminAccessWarning,
        loginWithGoogle,
        verifyExistingGoogleSession,
        logoutGoogle,
        currentMember,
        previewMemberId,
        isMemberSessionUnlocked,
        loginAsMember,
        logoutMember,
        quickSwitchMember,
        resetPreviewMember,
        isAdminLoggedIn,
        isAdminSessionUnlocked,
        canViewAdminPanel,
        isPresidentViewOnly,
        adminLogin,
        adminLogout,
        registerMemberByAdmin,
        permissionsConfig,
        canManageFundsPermission,
        canCollectDataPermission,
        canManageNoticesPermission,
        canManageEventsPermission,
        canManageProjectsPermission,
        canManageMembersPermission,
        canManageGalleryPermission,
        canManageEventRecordsPermission,
        assignMemberRole,
        toggleRolePermission,
        toggleMemberPermission,
        resetRolePermissions,
        resetMemberPermissions,
        resetAllPermissions,
        members,
        joinRequests,
        events: effectiveEvents,
        eventRecords,
        news: effectiveNews,
        notifications,
        markNotificationAsRead,
        clearAllNotifications,
        projects: effectiveProjects,
        gallery: effectiveGallery,
        messages,
        discussions,
        funds,
        villageResidents,
        settings,
        toast,
        showToast,
        activeModal,
        modalPayload,
        openModal,
        closeModal,
        submitJoinRequest,
        approveJoinRequest,
        rejectJoinRequest,
        updateMember,
        deleteMember,
        addVillageResident,
        updateVillageResident,
        deleteVillageResident,
        addFundTransaction,
        deleteFundTransaction,
        updateFundTransaction,
        submitContactMessage,
        markMessageStatus,
        deleteMessage,
        toggleEventRsvp,
        addEvent,
        updateEvent,
        deleteEvent,
        addEventRecord,
        updateEventRecord,
        deleteEventRecord,
        addNewsItem,
        updateNewsItem,
        deleteNewsItem,
        addProject,
        updateProject,
        deleteProject,
        addGalleryItem,
        updateGalleryItem,
        deleteGalleryItem,
        addDiscussionPost,
        likeDiscussionPost,
        addDiscussionReply,
        deleteDiscussionPost,
        updateSettings,
        restoreFromPreviousDatabase,
        importDataJSON,
        resetAllData,
        exportDataJSON,
        deviceAlertsEnabled,
        deviceNotificationPermission,
        enableDeviceAlerts,
        disableDeviceAlerts,
      }}
    >
      {children}
    </CommunityContext.Provider>
  );
};

export const useCommunity = () => {
  const ctx = useContext(CommunityContext);
  if (!ctx) throw new Error('useCommunity must be used within CommunityProvider');
  return ctx;
};
