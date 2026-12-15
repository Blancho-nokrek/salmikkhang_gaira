import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  auth,
  OperationType,
  handleFirestoreError,
  isFirestoreConnectivityOrQuotaError,
  BOOTSTRAP_ADMIN_EMAIL,
  ACTIVE_FIREBASE_PROJECT_ID,
} from './firebase';
import { encodeMemberStatusForFirestore } from './memberStatus';
import {
  sanitizeCustomPermissionsMap,
  sanitizeDynamicPermissionsConfig,
  type CustomPermissionsMap,
  type DynamicPermissionsConfig,
} from './permissions';
import {
  fetchPreviousDbPublicSnapshot,
  type BackupImportBundle,
  type PreviousDbPublicSnapshot,
} from './legacyDbSync';
import {
  LEGACY_DEMO_DISCUSSION_IDS,
  LEGACY_DEMO_EVENT_IDS,
  LEGACY_DEMO_FUND_IDS,
  LEGACY_DEMO_GALLERY_IDS,
  LEGACY_DEMO_JOIN_REQUEST_IDS,
  LEGACY_DEMO_MEMBER_ENTRIES,
  LEGACY_DEMO_MESSAGE_IDS,
  LEGACY_DEMO_NEWS_IDS,
  LEGACY_DEMO_NOTIFICATION_IDS,
  LEGACY_DEMO_PROJECT_IDS,
  LEGACY_DEMO_RESIDENT_IDS,
  isLegacyDemoMemberDoc,
} from './legacyDemoData';
import type {
  Member,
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
  MemberNotification,
  EventRecord,
  EventAttendanceEntry,
} from '../types';

export function cleanObj<T extends Record<string, any>>(obj: T): Partial<T> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

export function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).toString();
  return s.length > max ? s.slice(0, max) : s;
}

export function clampRequiredStr(val: string | undefined, max: number, fallback: string): string {
  const trimmed = (val ?? '').toString().trim();
  const s = trimmed.length > 0 ? trimmed : fallback;
  return s.length > max ? s.slice(0, max) : s;
}

export function sanitizeStringList(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map(item => (item ?? '').toString().trim())
    .filter(s => s.length > 0)
    .slice(0, maxItems)
    .map(s => (s.length > maxLen ? s.slice(0, maxLen) : s));
}

export function sanitizeId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return clean || `id-${Date.now()}`;
}

// ───────── Payload Builders matching firestore.rules allowlists ─────────
export function toSettingsMainPayload(s: CommunitySettings) {
  return cleanObj({
    name: clampRequiredStr(s.name, 160, 'Salmikkhang Village Youth Community'),
    nameBn: clampStr(s.nameBn, 200),
    village: clampRequiredStr(s.village, 120, 'Gaira, Jolchotro'),
    address: clampStr(s.address, 240),
    phone: clampStr(s.phone, 40),
    email: clampStr(s.email, 160),
    facebookUrl: clampStr(s.facebookUrl, 300),
    whatsapp: clampStr(s.whatsapp, 160),
    fontStyle: ['editorial', 'youthful', 'heritage', 'civic', 'classic', 'botanical'].includes(s.fontStyle || '')
      ? s.fontStyle
      : 'editorial',
    motto: clampStr(s.motto, 200),
    mottoBn: clampStr(s.mottoBn, 240),
    about: clampStr(s.about, 2000),
    aboutBn: clampStr(s.aboutBn, 2000),
    updatedAt: new Date().toISOString(),
  });
}

export function toPermissionsPayload(config: DynamicPermissionsConfig, updatedBy?: string) {
  const sanitized = sanitizeDynamicPermissionsConfig(config);
  return cleanObj({
    roleOverrides: sanitized.roleOverrides,
    memberOverrides: sanitized.memberOverrides,
    updatedAt: new Date().toISOString(),
    ...(updatedBy ? { updatedBy: clampStr(updatedBy, 160) } : {}),
  });
}

export function toMemberPublicPayload(m: Member) {
  const { firestoreStatus, encodedInterests } = encodeMemberStatusForFirestore(
    m.status,
    m.interests
  );
  return cleanObj({
    id: sanitizeId(m.id),
    memberNo: clampRequiredStr(m.memberNo, 40, 'SMK-2026-001'),
    name: clampRequiredStr(m.name, 120, 'Member'),
    role: clampRequiredStr(m.role, 80, 'Member'),
    status: firestoreStatus,
    village: clampRequiredStr(m.village, 100, 'Gaira'),
    bloodGroup: clampRequiredStr(m.bloodGroup, 10, 'O+'),
    skills: sanitizeStringList(m.skills, 20, 80),
    interests: sanitizeStringList(encodedInterests, 20, 80),
    joinDate: clampRequiredStr(m.joinDate, 40, new Date().toISOString().split('T')[0]),
    avatar: m.avatar ? clampStr(m.avatar, 450000) : '',
    bio: clampStr(m.bio, 1000),
    ownerEmail: clampStr((m.ownerEmail || m.email || '').toLowerCase(), 160),
    ...(m.ownerUid ? { ownerUid: clampStr(m.ownerUid, 128) } : {}),
  });
}

export function toMemberPrivatePayload(m: Member) {
  return cleanObj({
    email: clampStr((m.email || '').toLowerCase(), 160),
    phone: clampStr(m.phone, 40),
    ownerEmail: clampStr((m.ownerEmail || m.email || '').toLowerCase(), 160),
    ...(m.ownerUid ? { ownerUid: clampStr(m.ownerUid, 128) } : {}),
  });
}

const VALID_AID_STATUSES = [
  'General Resident',
  'Eligible for Aid',
  'Senior Citizen',
  'Student / Youth',
  'Medical Assistance',
  'Farmer / Daily Wage Earner',
] as const;

export function toResidentPublicPayload(r: VillageResident, uid?: string) {
  return cleanObj({
    id: sanitizeId(r.id),
    residentNo: clampRequiredStr(r.residentNo, 40, 'RES-2026-001'),
    name: clampRequiredStr(r.name, 120, 'Resident'),
    nameBn: clampStr(r.nameBn, 160),
    village: clampRequiredStr(r.village, 100, 'Gaira'),
    para: clampStr(r.para, 100),
    occupation: clampStr(r.occupation, 120, 'Citizen'),
    familyMembersCount: Math.max(1, Math.min(100, Number(r.familyMembersCount) || 1)),
    bloodGroup: clampStr(r.bloodGroup, 10, 'O+'),
    aidStatus: VALID_AID_STATUSES.includes(r.aidStatus as any) ? r.aidStatus : 'General Resident',
    aidStatusBn: clampStr(r.aidStatusBn, 100),
    notes: clampStr(r.notes, 1000),
    collectedBy: clampStr(r.collectedBy, 120, 'Admin Council'),
    collectedByUid: clampStr(r.collectedByUid || uid || auth.currentUser?.uid || 'admin', 128),
    collectedDate: clampStr(r.collectedDate, 40, new Date().toISOString().split('T')[0]),
    ...(r.updatedDate ? { updatedDate: clampStr(r.updatedDate, 40) } : {}),
  });
}

export function toResidentPrivatePayload(r: VillageResident, uid?: string) {
  return cleanObj({
    guardianName: clampStr(r.guardianName, 120),
    phone: clampStr(r.phone, 40),
    nidOrBirthCert: clampStr(r.nidOrBirthCert, 80),
    collectedByUid: clampStr(r.collectedByUid || uid || auth.currentUser?.uid || 'admin', 128),
  });
}

export function toNewsPayload(n: NewsItem) {
  const payload: Record<string, any> = {
    id: sanitizeId(n.id),
    title: clampRequiredStr(n.title, 240, 'Notice'),
    titleBn: clampStr(n.titleBn, 300),
    category: clampRequiredStr(n.category, 80, 'Notice'),
    categoryBn: clampStr(n.categoryBn, 80),
    date: clampStr(n.date, 40, new Date().toISOString().split('T')[0]),
    summary: clampStr(n.summary, 1000),
    summaryBn: clampStr(n.summaryBn, 1200),
    content: clampStr(n.content, 10000),
    contentBn: clampStr(n.contentBn, 12000),
    image: clampStr(n.image, 450000),
    tagColor: ['green', 'blue', 'purple', 'amber'].includes(n.tagColor) ? n.tagColor : 'green',
    status: n.status === 'Draft' ? 'Draft' : 'Published',
    visibility: n.visibility === 'members_only' ? 'members_only' : 'public',
  };
  if (n.pdfAttachment?.dataUrl) {
    payload.pdfAttachment = cleanObj({
      fileName: clampRequiredStr(n.pdfAttachment.fileName, 200, 'document.pdf'),
      fileSize: clampStr(n.pdfAttachment.fileSize, 40),
      dataUrl: clampStr(n.pdfAttachment.dataUrl, 700000),
    });
  }
  return payload;
}

export function toEventPayload(ev: CommunityEvent) {
  return cleanObj({
    id: sanitizeId(ev.id),
    title: clampRequiredStr(ev.title, 240, 'Event'),
    titleBn: clampStr(ev.titleBn, 300),
    date: clampStr(ev.date, 40, new Date().toISOString().split('T')[0]),
    time: clampStr(ev.time, 80),
    timeBn: clampStr(ev.timeBn, 100),
    location: clampStr(ev.location, 200),
    locationBn: clampStr(ev.locationBn, 240),
    category: clampRequiredStr(ev.category, 80, 'Meeting'),
    categoryBn: clampStr(ev.categoryBn, 80),
    description: clampStr(ev.description, 4000),
    descriptionBn: clampStr(ev.descriptionBn, 5000),
    image: clampStr(ev.image, 450000),
    status: ['Upcoming', 'Past', 'Planning'].includes(ev.status) ? ev.status : 'Upcoming',
    visibility: ev.visibility === 'members_only' ? 'members_only' : 'public',
    rsvps: sanitizeStringList(ev.rsvps, 500, 160),
  });
}

export function toEventRecordPayload(record: EventRecord, uid?: string) {
  const safeAttendees: EventAttendanceEntry[] = Array.isArray(record.attendees)
    ? record.attendees
        .filter((a) => a && typeof a.memberId === 'string' && a.memberId.trim().length > 0)
        .slice(0, 500)
        .map((a) =>
          cleanObj({
            memberId: sanitizeId(a.memberId),
            memberNo: clampStr(a.memberNo, 40),
            name: clampRequiredStr(a.name, 120, 'Member'),
            role: clampStr(a.role, 80, 'Member'),
            status:
              a.status === 'Absent' || a.status === 'Excused' ? a.status : 'Present',
            ...(a.note && a.note.trim() ? { note: clampStr(a.note.trim(), 200) } : {}),
          }) as EventAttendanceEntry
        )
    : [];

  const presentMemberIds = Array.from(
    new Set(
      safeAttendees
        .filter((a) => a.status === 'Present')
        .map((a) => a.memberId)
    )
  ).slice(0, 500);

  return cleanObj({
    id: sanitizeId(record.id),
    recordNo: clampRequiredStr(record.recordNo, 40, `EVR-${new Date().getFullYear()}-001`),
    ...(record.sourceEventId ? { sourceEventId: sanitizeId(record.sourceEventId) } : {}),
    title: clampRequiredStr(record.title, 240, 'Event Record'),
    titleBn: clampStr(record.titleBn, 300),
    date: clampStr(record.date, 40, new Date().toISOString().split('T')[0]),
    location: clampStr(record.location, 200),
    locationBn: clampStr(record.locationBn, 240),
    category: clampRequiredStr(record.category, 80, 'Meeting'),
    categoryBn: clampStr(record.categoryBn, 80),
    ...(record.noticeTitle ? { noticeTitle: clampStr(record.noticeTitle, 240) } : {}),
    ...(record.noticeTitleBn ? { noticeTitleBn: clampStr(record.noticeTitleBn, 300) } : {}),
    ...(record.noticeBody ? { noticeBody: clampStr(record.noticeBody, 8000) } : {}),
    ...(record.noticeBodyBn ? { noticeBodyBn: clampStr(record.noticeBodyBn, 10000) } : {}),
    attendees: safeAttendees,
    attendeeMemberIds: presentMemberIds,
    recordedBy: clampRequiredStr(record.recordedBy, 120, 'Admin Council'),
    recordedByUid: clampStr(record.recordedByUid || uid || auth.currentUser?.uid || 'admin', 128),
    createdAt: clampStr(record.createdAt, 60, new Date().toISOString()),
    ...(record.updatedAt ? { updatedAt: clampStr(record.updatedAt, 60) } : {}),
  });
}

export function toProjectPayload(p: Project) {
  return cleanObj({
    id: sanitizeId(p.id),
    title: clampRequiredStr(p.title, 200, 'Project'),
    titleBn: clampStr(p.titleBn, 240),
    category: clampStr(p.category, 80, 'Community'),
    categoryBn: clampStr(p.categoryBn, 100),
    status: ['Ongoing', 'Planning', 'Completed'].includes(p.status) ? p.status : 'Ongoing',
    statusBn: clampStr(p.statusBn, 80),
    progress: Math.max(0, Math.min(100, Number(p.progress) || 0)),
    description: clampStr(p.description, 4000),
    descriptionBn: clampStr(p.descriptionBn, 5000),
    image: clampStr(p.image, 450000),
    volunteersNeeded: Math.max(0, Number(p.volunteersNeeded) || 0),
    volunteersEnrolled: Math.max(0, Number(p.volunteersEnrolled) || 0),
  });
}

export function toGalleryPayload(g: GalleryItem) {
  return cleanObj({
    id: sanitizeId(g.id),
    title: clampRequiredStr(g.title, 200, 'Photo'),
    titleBn: clampStr(g.titleBn, 240),
    category: clampStr(g.category, 80, 'Community'),
    categoryBn: clampStr(g.categoryBn, 100),
    image: clampRequiredStr(g.image, 450000, 'placeholder'),
    date: clampStr(g.date, 40, new Date().toISOString().split('T')[0]),
    visibility: 'public',
  });
}

export function toFundPayload(f: FundTransaction, uid?: string) {
  return cleanObj({
    id: sanitizeId(f.id),
    date: clampStr(f.date, 40, new Date().toISOString().split('T')[0]),
    type: f.type === 'Outflow' ? 'Outflow' : 'Inflow',
    amount: Math.max(1, Math.min(100000000, Number(f.amount) || 1)),
    title: clampRequiredStr(f.title, 240, 'Transaction'),
    titleBn: clampStr(f.titleBn, 300),
    donorOrBeneficiary: clampStr(f.donorOrBeneficiary, 160, 'Community'),
    category: clampStr(f.category, 80, 'Community Welfare'),
    recordedBy: clampStr(f.recordedBy, 120),
    recordedByUid: clampStr(f.recordedByUid || uid || auth.currentUser?.uid || 'admin', 128),
    voucherNo: clampStr(f.voucherNo, 60),
    notes: clampStr(f.notes, 1000),
  });
}

export function toDiscussionPayload(d: DiscussionPost, uid?: string) {
  return cleanObj({
    id: sanitizeId(d.id),
    authorUid: clampRequiredStr(d.authorUid || uid || auth.currentUser?.uid, 128, 'admin'),
    authorName: clampRequiredStr(d.authorName, 120, 'Member'),
    authorRole: clampStr(d.authorRole, 80, 'Member'),
    ...(d.authorAvatar ? { authorAvatar: clampStr(d.authorAvatar, 450000) } : {}),
    date: clampStr(d.date, 40, new Date().toISOString().split('T')[0]),
    text: clampRequiredStr(d.text, 3000, 'Post'),
    category: ['General', 'Project Idea', 'Question', 'Event Prep'].includes(d.category) ? d.category : 'General',
    likes: Math.max(0, Number(d.likes) || 0),
    likedByUids: sanitizeStringList(d.likedByUids, 500, 128),
    replies: Array.isArray(d.replies) ? d.replies.slice(0, 200) : [],
  });
}

export function toNotificationPayload(n: MemberNotification) {
  const payload: Record<string, any> = {
    id: sanitizeId(n.id),
    title: clampRequiredStr(n.title, 240, 'Notification'),
    titleBn: clampStr(n.titleBn, 300),
    message: clampStr(n.message, 1500),
    messageBn: clampStr(n.messageBn, 1500),
    date: clampStr(n.date, 40, new Date().toISOString().split('T')[0]),
    type: ['notice', 'event', 'system'].includes(n.type) ? n.type : 'notice',
    read: Boolean(n.read),
  };
  if (n.pdfAttachment?.dataUrl) {
    payload.pdfAttachment = cleanObj({
      fileName: clampRequiredStr(n.pdfAttachment.fileName, 200, 'document.pdf'),
      fileSize: clampStr(n.pdfAttachment.fileSize, 40),
      dataUrl: clampStr(n.pdfAttachment.dataUrl, 700000),
    });
  }
  return payload;
}

export function toJoinRequestPayload(r: JoinRequest) {
  const safePhone = (r.phone || '').trim();
  const safeName = (r.name || '').trim();
  const safeVillage = (r.village || '').trim();
  const safeReason = (r.reason || '').trim();
  return cleanObj({
    id: sanitizeId(r.id),
    name: clampRequiredStr(safeName, 120, 'Applicant'),
    email: clampStr((r.email || '').trim().toLowerCase(), 160),
    phone: clampRequiredStr(safePhone.length >= 4 ? safePhone : '0000', 40, '0000'),
    village: clampRequiredStr(safeVillage, 100, 'Gaira'),
    bloodGroup: clampStr(r.bloodGroup, 10, 'O+'),
    skills: clampStr(r.skills, 400),
    interests: clampStr(r.interests, 400),
    reason: clampRequiredStr(safeReason, 1500, 'Interested in volunteering'),
    status: ['Pending', 'Approved', 'Rejected'].includes(r.status) ? r.status : 'Pending',
    date: clampStr(r.date, 40, new Date().toISOString().split('T')[0]),
  });
}

export function toMessagePayload(m: ContactMessage) {
  return cleanObj({
    id: sanitizeId(m.id),
    name: clampRequiredStr(m.name, 120, 'Visitor'),
    contact: clampStr(m.contact, 160, 'Not specified'),
    message: clampRequiredStr(m.message, 2000, 'Hello'),
    date: clampStr(m.date, 40, new Date().toISOString().split('T')[0]),
    status: ['Unread', 'Read', 'Replied'].includes(m.status) ? m.status : 'Unread',
  });
}

// ───────── Firestore CRUD Helpers with Mandatory Error Context ─────────
export async function fsSet(path: string, data: Record<string, any>, op: OperationType = OperationType.WRITE) {
  try {
    const parts = path.split('/').filter(Boolean);
    await setDoc(doc(db, parts[0], ...parts.slice(1)), data);
  } catch (err) {
    if (isFirestoreConnectivityOrQuotaError(err)) {
      console.warn(`Firestore write skipped (offline/quota) at ${path}:`, err instanceof Error ? err.message : String(err));
      throw err;
    }
    handleFirestoreError(err, op, path);
  }
}

export async function fsDelete(path: string) {
  try {
    const parts = path.split('/').filter(Boolean);
    await deleteDoc(doc(db, parts[0], ...parts.slice(1)));
  } catch (err) {
    if (isFirestoreConnectivityOrQuotaError(err)) {
      console.warn(`Firestore delete skipped (offline/quota) at ${path}:`, err instanceof Error ? err.message : String(err));
      throw err;
    }
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function buildBootstrapMemberRecord(
  email: string,
  options?: {
    id?: string;
    memberNo?: string;
    uid?: string;
    displayName?: string;
    avatar?: string;
  }
): Member {
  const emailLower = email.trim().toLowerCase();
  const safeSlug = sanitizeId(emailLower.split('@')[0] || 'admin').toLowerCase();
  const id = options?.id || `m-admin-${safeSlug}`;
  return {
    id,
    memberNo: options?.memberNo || 'SMK-2026-001',
    name: options?.displayName?.trim() || 'Blancho Nokrek',
    email: emailLower,
    phone: '',
    role: 'Admin',
    status: 'Active',
    village: 'Gaira',
    bloodGroup: 'O+',
    skills: ['Community Leadership', 'Organization'],
    interests: ['Village Development', 'Youth Empowerment'],
    joinDate: '2026-01-01',
    avatar: options?.avatar || '',
    bio: 'Verified Salmikkhang Youth Council Administrator.',
    ownerEmail: emailLower,
    ...(options?.uid ? { ownerUid: options.uid } : {}),
  };
}

export async function restorePublicSnapshotToFirestore(
  snapshot: PreviousDbPublicSnapshot,
  options?: { overwriteExistingSettings?: boolean }
): Promise<{ settingsRestored: boolean; itemsRestored: number }> {
  let settingsRestored = false;
  let itemsRestored = 0;

  if (snapshot.settings) {
    let shouldWriteSettings = Boolean(options?.overwriteExistingSettings);
    if (!shouldWriteSettings) {
      const existingSettings = await getDoc(doc(db, 'settings', 'main'));
      shouldWriteSettings = !existingSettings.exists();
    }
    if (shouldWriteSettings) {
      await fsSet('settings/main', toSettingsMainPayload(snapshot.settings), OperationType.WRITE);
      settingsRestored = true;
    }
  }

  for (const item of snapshot.news) {
    const id = sanitizeId(item.id);
    const existing = await getDoc(doc(db, 'news', id));
    if (!existing.exists()) {
      await fsSet(`news/${id}`, toNewsPayload({ ...item, id }), OperationType.CREATE);
      itemsRestored += 1;
    }
  }

  for (const ev of snapshot.events) {
    const id = sanitizeId(ev.id);
    const existing = await getDoc(doc(db, 'events', id));
    if (!existing.exists()) {
      await fsSet(`events/${id}`, toEventPayload({ ...ev, id }), OperationType.CREATE);
      itemsRestored += 1;
    }
  }

  for (const proj of snapshot.projects) {
    const id = sanitizeId(proj.id);
    const existing = await getDoc(doc(db, 'projects', id));
    if (!existing.exists()) {
      await fsSet(`projects/${id}`, toProjectPayload({ ...proj, id }), OperationType.CREATE);
      itemsRestored += 1;
    }
  }

  for (const photo of snapshot.gallery) {
    const id = sanitizeId(photo.id);
    const existing = await getDoc(doc(db, 'gallery', id));
    if (!existing.exists()) {
      await fsSet(`gallery/${id}`, toGalleryPayload({ ...photo, id }), OperationType.CREATE);
      itemsRestored += 1;
    }
  }

  return { settingsRestored, itemsRestored };
}

export async function importBackupBundleToFirestore(
  bundle: BackupImportBundle
): Promise<{ importedCount: number }> {
  let importedCount = 0;

  if (bundle.settings) {
    const { heroBackground, siteBackground, ...mainOnly } = bundle.settings;
    await fsSet('settings/main', toSettingsMainPayload(mainOnly), OperationType.WRITE);
    importedCount += 1;
    if (heroBackground) {
      await fsSet(
        'settings/heroBackground',
        { dataUrl: clampStr(heroBackground, 580000), updatedAt: new Date().toISOString() },
        OperationType.WRITE
      );
      importedCount += 1;
    }
    if (siteBackground) {
      await fsSet(
        'settings/siteBackground',
        { dataUrl: clampStr(siteBackground, 580000), updatedAt: new Date().toISOString() },
        OperationType.WRITE
      );
      importedCount += 1;
    }
  }

  for (const m of bundle.members) {
    const id = sanitizeId(m.id);
    await fsSet(`members/${id}`, toMemberPublicPayload({ ...m, id }), OperationType.WRITE);
    await fsSet(`members/${id}/private/contact`, toMemberPrivatePayload({ ...m, id }), OperationType.WRITE);
    await syncMemberRoleGrant({ ...m, id });
    importedCount += 1;
  }

  for (const r of bundle.villageResidents) {
    const id = sanitizeId(r.id);
    await fsSet(`villageResidents/${id}`, toResidentPublicPayload({ ...r, id }), OperationType.WRITE);
    await fsSet(`villageResidents/${id}/private/info`, toResidentPrivatePayload({ ...r, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const n of bundle.news) {
    const id = sanitizeId(n.id);
    await fsSet(`news/${id}`, toNewsPayload({ ...n, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const ev of bundle.events) {
    const id = sanitizeId(ev.id);
    await fsSet(`events/${id}`, toEventPayload({ ...ev, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const p of bundle.projects) {
    const id = sanitizeId(p.id);
    await fsSet(`projects/${id}`, toProjectPayload({ ...p, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const g of bundle.gallery) {
    const id = sanitizeId(g.id);
    await fsSet(`gallery/${id}`, toGalleryPayload({ ...g, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const f of bundle.funds) {
    const id = sanitizeId(f.id);
    await fsSet(`funds/${id}`, toFundPayload({ ...f, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const d of bundle.discussions) {
    const id = sanitizeId(d.id);
    await fsSet(`discussions/${id}`, toDiscussionPayload({ ...d, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const notif of bundle.notifications) {
    const id = sanitizeId(notif.id);
    await fsSet(`notifications/${id}`, toNotificationPayload({ ...notif, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const jr of bundle.joinRequests) {
    const id = sanitizeId(jr.id);
    await fsSet(`joinRequests/${id}`, toJoinRequestPayload({ ...jr, id }), OperationType.WRITE);
    importedCount += 1;
  }

  for (const msg of bundle.messages) {
    const id = sanitizeId(msg.id);
    await fsSet(`messages/${id}`, toMessagePayload({ ...msg, id }), OperationType.WRITE);
    importedCount += 1;
  }

  return { importedCount };
}

export async function seedInitialFirestoreIfEmpty(seed: {
  settings: CommunitySettings;
  previousSnapshot?: PreviousDbPublicSnapshot | null;
}): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  try {
    const existingSettings = await getDoc(doc(db, 'settings', 'main'));
    if (existingSettings.exists()) return false;

    const snapshot =
      seed.previousSnapshot !== undefined
        ? seed.previousSnapshot
        : await fetchPreviousDbPublicSnapshot(ACTIVE_FIREBASE_PROJECT_ID);

    const resolvedSettings: CommunitySettings = {
      ...seed.settings,
      ...(snapshot?.settings || {}),
    };

    const currentEmail = (auth.currentUser?.email || BOOTSTRAP_ADMIN_EMAIL).toLowerCase();
    const primaryAdminMember = buildBootstrapMemberRecord('salmikkhang@gmail.com', {
      id: 'm-0',
      memberNo: 'SMK-2026-000',
      uid: currentEmail === 'salmikkhang@gmail.com' ? uid : undefined,
      displayName:
        currentEmail === 'salmikkhang@gmail.com'
          ? auth.currentUser?.displayName || 'Salmikkhang Council'
          : 'Salmikkhang Council',
      avatar:
        currentEmail === 'salmikkhang@gmail.com'
          ? auth.currentUser?.photoURL || ''
          : '',
    });
    const blanchoMember = buildBootstrapMemberRecord('blanchonokreksk@gmail.com', {
      id: 'm-admin-blanchonokreksk',
      memberNo: 'SMK-2026-001',
      uid: currentEmail === 'blanchonokreksk@gmail.com' ? uid : undefined,
      displayName:
        currentEmail === 'blanchonokreksk@gmail.com'
          ? auth.currentUser?.displayName || 'Blancho Nokrek'
          : 'Blancho Nokrek',
      avatar:
        currentEmail === 'blanchonokreksk@gmail.com'
          ? auth.currentUser?.photoURL || ''
          : '',
    });

    const batch = writeBatch(db);
    batch.set(doc(db, 'settings', 'main'), toSettingsMainPayload(resolvedSettings));
    batch.set(doc(db, 'admins', uid), {
      uid,
      email: currentEmail,
      grantedBy: 'bootstrap',
    });

    for (const adminMember of [primaryAdminMember, blanchoMember]) {
      batch.set(doc(db, 'members', adminMember.id), toMemberPublicPayload(adminMember));
      batch.set(
        doc(db, 'members', adminMember.id, 'private', 'contact'),
        toMemberPrivatePayload(adminMember)
      );
      batch.set(doc(db, 'roleGrants', adminMember.email), {
        email: adminMember.email,
        role: 'Admin',
        memberId: adminMember.id,
        memberName: adminMember.name,
        status: 'Active',
        updatedAt: new Date().toISOString(),
      });
    }

    await batch.commit();

    if (snapshot) {
      await restorePublicSnapshotToFirestore(
        { ...snapshot, settings: null },
        { overwriteExistingSettings: false }
      ).catch((err) => {
        console.warn('Partial restore of previous public items:', err);
      });
    }

    return true;
  } catch (err) {
    if (isFirestoreConnectivityOrQuotaError(err)) {
      console.warn('Skipped initial Firestore bootstrap (client offline or daily quota reached).');
      return false;
    }
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialFirestoreIfEmpty');
  }
}

export async function ensureBootstrapAdminDirectoryRecords(options?: {
  activeUid?: string;
  activeEmail?: string;
  displayName?: string;
  avatar?: string;
}): Promise<boolean> {
  const uid = options?.activeUid || auth.currentUser?.uid;
  if (!uid) return false;
  const activeEmail = (options?.activeEmail || auth.currentUser?.email || '').trim().toLowerCase();

  const bootstrapSpecs = [
    {
      targetEmail: 'salmikkhang@gmail.com',
      memberId: 'm-0',
      memberNo: 'SMK-2026-000',
      defaultName: 'Salmikkhang Council',
    },
    {
      targetEmail: 'blanchonokreksk@gmail.com',
      memberId: 'm-admin-blanchonokreksk',
      memberNo: 'SMK-2026-001',
      defaultName: 'Blancho Nokrek',
    },
  ];

  let anyCreated = false;

  try {
    for (const spec of bootstrapSpecs) {
      const memberRef = doc(db, 'members', spec.memberId);
      const existingMember = await getDoc(memberRef);
      const isTargetActive = activeEmail === spec.targetEmail;

      if (!existingMember.exists()) {
        const record = buildBootstrapMemberRecord(spec.targetEmail, {
          id: spec.memberId,
          memberNo: spec.memberNo,
          uid: isTargetActive ? uid : undefined,
          displayName: isTargetActive ? options?.displayName || spec.defaultName : spec.defaultName,
          avatar: isTargetActive ? options?.avatar || '' : '',
        });
        const batch = writeBatch(db);
        batch.set(memberRef, toMemberPublicPayload(record));
        batch.set(doc(db, 'members', spec.memberId, 'private', 'contact'), toMemberPrivatePayload(record));
        batch.set(doc(db, 'roleGrants', spec.targetEmail), {
          email: spec.targetEmail,
          role: 'Admin',
          memberId: spec.memberId,
          memberName: record.name,
          status: 'Active',
          updatedAt: new Date().toISOString(),
        });
        await batch.commit();
        anyCreated = true;
        continue;
      }

      const existingGrant = await getDoc(doc(db, 'roleGrants', spec.targetEmail));
      if (!existingGrant.exists()) {
        const data = existingMember.data();
        await setDoc(doc(db, 'roleGrants', spec.targetEmail), {
          email: spec.targetEmail,
          role: clampStr(data?.role, 80, 'Admin'),
          memberId: spec.memberId,
          memberName: clampStr(data?.name, 120, spec.defaultName),
          status: data?.status === 'Inactive' ? 'Inactive' : 'Active',
          updatedAt: new Date().toISOString(),
        });
      }
    }
    return anyCreated;
  } catch (err) {
    if (isFirestoreConnectivityOrQuotaError(err)) {
      return false;
    }
    console.warn('Could not ensure bootstrap admin directory record:', err);
    return false;
  }
}

/**
 * Deletes any leftover legacy starter/demo documents from Firestore while
 * preserving 100% of real user-uploaded records. Must only be called by an Admin.
 */
export async function purgeLegacyDemoFirestoreData(): Promise<{ deleted: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { deleted: false };

  try {
    const batch = writeBatch(db);

    for (const id of LEGACY_DEMO_EVENT_IDS) {
      batch.delete(doc(db, 'events', id));
    }
    for (const id of LEGACY_DEMO_NEWS_IDS) {
      batch.delete(doc(db, 'news', id));
    }
    for (const id of LEGACY_DEMO_NOTIFICATION_IDS) {
      batch.delete(doc(db, 'notifications', id));
    }
    for (const id of LEGACY_DEMO_PROJECT_IDS) {
      batch.delete(doc(db, 'projects', id));
    }
    for (const id of LEGACY_DEMO_GALLERY_IDS) {
      batch.delete(doc(db, 'gallery', id));
    }
    for (const id of LEGACY_DEMO_JOIN_REQUEST_IDS) {
      batch.delete(doc(db, 'joinRequests', id));
    }
    for (const id of LEGACY_DEMO_MESSAGE_IDS) {
      batch.delete(doc(db, 'messages', id));
    }
    for (const id of LEGACY_DEMO_DISCUSSION_IDS) {
      batch.delete(doc(db, 'discussions', id));
    }
    for (const id of LEGACY_DEMO_FUND_IDS) {
      batch.delete(doc(db, 'funds', id));
    }
    for (const id of LEGACY_DEMO_RESIDENT_IDS) {
      batch.delete(doc(db, 'villageResidents', id));
      batch.delete(doc(db, 'villageResidents', id, 'private', 'info'));
    }

    // Verify each legacy member doc before removing so real member accounts are never touched
    for (const entry of LEGACY_DEMO_MEMBER_ENTRIES) {
      try {
        const snap = await getDoc(doc(db, 'members', entry.id));
        if (snap.exists()) {
          const ownerEmail = (snap.data()?.ownerEmail as string | undefined) || entry.email;
          if (isLegacyDemoMemberDoc(entry.id, ownerEmail)) {
            batch.delete(doc(db, 'members', entry.id));
            batch.delete(doc(db, 'members', entry.id, 'private', 'contact'));
            batch.delete(doc(db, 'roleGrants', entry.email.toLowerCase()));
          }
        } else {
          // Still clean up any orphaned fake @example.com roleGrant
          batch.delete(doc(db, 'roleGrants', entry.email.toLowerCase()));
        }
      } catch {
        // Skip unreadable member check and continue cleaning other legacy records
      }
    }

    await batch.commit();
    return { deleted: true };
  } catch (err) {
    if (isFirestoreConnectivityOrQuotaError(err)) {
      console.warn('Skipped legacy demo cleanup (client offline or daily quota reached).');
      return { deleted: false };
    }
    handleFirestoreError(err, OperationType.DELETE, 'purgeLegacyDemoFirestoreData');
  }
}

export async function syncMemberRoleGrant(
  member: Member,
  customPermissions?: CustomPermissionsMap
) {
  const emailKey = (member.ownerEmail || member.email || '').trim().toLowerCase();
  if (!emailKey) return;
  const cleanedPerms = customPermissions ? sanitizeCustomPermissionsMap(customPermissions) : undefined;
  const payload: Record<string, any> = {
    email: emailKey,
    role: clampStr(member.role, 80, 'Member'),
    memberId: sanitizeId(member.id),
    memberName: clampStr(member.name, 120),
    status: member.status === 'Inactive' ? 'Inactive' : 'Active',
    updatedAt: new Date().toISOString(),
  };
  if (cleanedPerms && Object.keys(cleanedPerms).length > 0) {
    payload.customPermissions = cleanedPerms;
  }
  await fsSet(`roleGrants/${emailKey}`, payload, OperationType.WRITE);
}

export async function removeMemberRoleGrant(email?: string) {
  const emailKey = (email || '').trim().toLowerCase();
  if (!emailKey) return;
  await fsDelete(`roleGrants/${emailKey}`);
}
