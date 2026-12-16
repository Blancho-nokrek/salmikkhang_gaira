import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ClipboardCheck,
  Plus,
  Search,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  Edit3,
  ChevronDown,
  ChevronUp,
  FileText,
  Printer,
  ShieldCheck,
  Lock,
  Sparkles,
  X,
  Check,
  Archive,
  AlertTriangle,
} from 'lucide-react';
import { useCommunity } from '../context/CommunityContext';
import { EVENT_CATEGORIES } from '../data/eventCategories';
import { NoticePrintModal, type PrintableNoticeInput } from './NoticePrintModal';
import type { EventAttendanceEntry, EventAttendanceStatus, EventRecord } from '../types';

interface EventRecordsManagerProps {
  isAdmin?: boolean;
  readOnly?: boolean;
}

const ATTENDANCE_LABELS: Record<
  EventAttendanceStatus,
  { en: string; bn: string; pill: string; activeBtn: string }
> = {
  Present: {
    en: 'Present',
    bn: 'উপস্থিত',
    pill: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    activeBtn: 'bg-emerald-600 text-white border-emerald-500 shadow-sm',
  },
  Excused: {
    en: 'Excused',
    bn: 'ছুটি / অনুমোদিত',
    pill: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    activeBtn: 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm',
  },
  Absent: {
    en: 'Absent',
    bn: 'অনুপস্থিত',
    pill: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    activeBtn: 'bg-rose-600 text-white border-rose-500 shadow-sm',
  },
};

export const EventRecordsManager: React.FC<EventRecordsManagerProps> = ({
  isAdmin = false,
  readOnly = false,
}) => {
  const {
    t,
    language,
    members,
    events,
    news,
    eventRecords,
    currentMember,
    isAdminLoggedIn,
    isPresidentViewOnly,
    canManageEventRecordsPermission,
    canManageNoticesPermission,
    addEventRecord,
    updateEventRecord,
    deleteEventRecord,
  } = useCommunity();

  const canManage = !readOnly && (isAdmin || canManageEventRecordsPermission());
  const canViewAll = canManage || isPresidentViewOnly || (isAdmin && !readOnly);
  const canPrintNotice = isAdmin || canManage || canManageNoticesPermission();

  // Filters & UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rosterFilter, setRosterFilter] = useState<'All' | EventAttendanceStatus>('All');
  const [printingNotice, setPrintingNotice] = useState<PrintableNoticeInput | null>(null);
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState<EventRecord | null>(null);

  // Create / Edit Modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [sourceEventId, setSourceEventId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [location, setLocation] = useState('Gaira Village Center');
  const [locationBn, setLocationBn] = useState('গাইরা গ্রাম কেন্দ্র');
  const [category, setCategory] = useState(EVENT_CATEGORIES[0]?.value || 'Meeting');
  const [categoryBn, setCategoryBn] = useState(EVENT_CATEGORIES[0]?.labelBn || 'সভা');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeTitleBn, setNoticeTitleBn] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeBodyBn, setNoticeBodyBn] = useState('');
  const [attendanceMap, setAttendanceMap] = useState<Record<string, EventAttendanceStatus>>({});
  const [attendanceNotes, setAttendanceNotes] = useState<Record<string, string>>({});
  const [memberSearch, setMemberSearch] = useState('');

  // Scope visible records cleanly:
  // - Managers / Admin / President see all archived event records
  // - Regular Members strictly see ONLY events where THEY were Present
  const scopedRecords = useMemo(() => {
    if (canViewAll) return eventRecords;
    const selfId = currentMember?.id;
    if (!selfId) return [];
    return eventRecords.filter(
      (rec) =>
        (Array.isArray(rec.attendeeMemberIds) && rec.attendeeMemberIds.includes(selfId)) ||
        (Array.isArray(rec.attendees) &&
          rec.attendees.some((a) => a.memberId === selfId && a.status === 'Present'))
    );
  }, [canViewAll, eventRecords, currentMember?.id]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRecords.filter((rec) => {
      const catMatch = categoryFilter === 'All' || rec.category === categoryFilter;
      if (!catMatch) return false;
      if (!q) return true;
      const inMeta =
        (rec.title || '').toLowerCase().includes(q) ||
        (rec.titleBn || '').toLowerCase().includes(q) ||
        (rec.recordNo || '').toLowerCase().includes(q) ||
        (rec.location || '').toLowerCase().includes(q) ||
        (rec.locationBn || '').toLowerCase().includes(q) ||
        (rec.date || '').toLowerCase().includes(q);
      if (inMeta) return true;
      if (canViewAll) {
        return (rec.attendees || []).some(
          (a) =>
            (a.name || '').toLowerCase().includes(q) ||
            (a.memberNo || '').toLowerCase().includes(q)
        );
      }
      return false;
    });
  }, [scopedRecords, searchQuery, categoryFilter, canViewAll]);

  // Summary metrics
  const stats = useMemo(() => {
    const totalEvents = scopedRecords.length;
    let totalPresent = 0;
    for (const rec of scopedRecords) {
      const count = Array.isArray(rec.attendees)
        ? rec.attendees.filter((a) => a.status === 'Present').length
        : (rec.attendeeMemberIds || []).length;
      totalPresent += count;
    }
    const avgAttendance = totalEvents > 0 ? Math.round(totalPresent / totalEvents) : 0;
    const latestDate = scopedRecords[0]?.date || '—';
    return { totalEvents, totalPresent, avgAttendance, latestDate };
  }, [scopedRecords]);

  // Active members sorted for the attendance register
  const activeMembers = useMemo(
    () =>
      [...members]
        .filter((m) => m.status !== 'Inactive')
        .sort((a, b) => (a.memberNo || '').localeCompare(b.memberNo || '')),
    [members]
  );

  const filteredFormMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return activeMembers;
    return activeMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.memberNo || '').toLowerCase().includes(q) ||
        (m.role || '').toLowerCase().includes(q) ||
        (m.village || '').toLowerCase().includes(q)
    );
  }, [activeMembers, memberSearch]);

  const formCounts = useMemo(() => {
    let present = 0;
    let excused = 0;
    let absent = 0;
    for (const status of Object.values(attendanceMap)) {
      if (status === 'Present') present += 1;
      else if (status === 'Excused') excused += 1;
      else if (status === 'Absent') absent += 1;
    }
    return { present, excused, absent };
  }, [attendanceMap]);

  const resetForm = () => {
    setEditingRecordId(null);
    setSourceEventId('');
    setTitle('');
    setTitleBn('');
    setDate(new Date().toISOString().split('T')[0]);
    setLocation('Gaira Village Center');
    setLocationBn('গাইরা গ্রাম কেন্দ্র');
    setCategory(EVENT_CATEGORIES[0]?.value || 'Meeting');
    setCategoryBn(EVENT_CATEGORIES[0]?.labelBn || 'সভা');
    setNoticeTitle('');
    setNoticeTitleBn('');
    setNoticeBody('');
    setNoticeBodyBn('');
    setAttendanceMap({});
    setAttendanceNotes({});
    setMemberSearch('');
  };

  const openCreateModal = () => {
    resetForm();
    setShowFormModal(true);
  };

  const openEditModal = (rec: EventRecord) => {
    setEditingRecordId(rec.id);
    setSourceEventId(rec.sourceEventId || '');
    setTitle(rec.title || '');
    setTitleBn(rec.titleBn || '');
    setDate(rec.date || new Date().toISOString().split('T')[0]);
    setLocation(rec.location || '');
    setLocationBn(rec.locationBn || '');
    setCategory(rec.category || 'Meeting');
    setCategoryBn(rec.categoryBn || rec.category || 'সভা');
    setNoticeTitle(rec.noticeTitle || '');
    setNoticeTitleBn(rec.noticeTitleBn || '');
    setNoticeBody(rec.noticeBody || '');
    setNoticeBodyBn(rec.noticeBodyBn || '');

    const nextMap: Record<string, EventAttendanceStatus> = {};
    const nextNotes: Record<string, string> = {};
    for (const entry of rec.attendees || []) {
      nextMap[entry.memberId] = entry.status;
      if (entry.note) nextNotes[entry.memberId] = entry.note;
    }
    setAttendanceMap(nextMap);
    setAttendanceNotes(nextNotes);
    setMemberSearch('');
    setShowFormModal(true);
  };

  const handleImportEvent = (evId: string) => {
    setSourceEventId(evId);
    const ev = events.find((e) => e.id === evId);
    if (!ev) return;
    setTitle(ev.title || '');
    setTitleBn(ev.titleBn || ev.title || '');
    setDate(ev.date || new Date().toISOString().split('T')[0]);
    setLocation(ev.location || '');
    setLocationBn(ev.locationBn || ev.location || '');
    setCategory(ev.category || 'Meeting');
    setCategoryBn(ev.categoryBn || ev.category || '');
    if (!noticeTitle && ev.title) setNoticeTitle(ev.title);
    if (!noticeTitleBn && ev.titleBn) setNoticeTitleBn(ev.titleBn);
    if (!noticeBody && ev.description) setNoticeBody(ev.description);
    if (!noticeBodyBn && ev.descriptionBn) setNoticeBodyBn(ev.descriptionBn);

    // Pre-mark members who RSVP'd as Present
    if (Array.isArray(ev.rsvps) && ev.rsvps.length > 0) {
      const rsvpSet = new Set(ev.rsvps.map((r) => r.trim().toLowerCase()));
      const nextMap: Record<string, EventAttendanceStatus> = {};
      for (const m of activeMembers) {
        const matched =
          rsvpSet.has(m.name.trim().toLowerCase()) ||
          (m.email && rsvpSet.has(m.email.trim().toLowerCase())) ||
          (m.ownerEmail && rsvpSet.has(m.ownerEmail.trim().toLowerCase()));
        if (matched) {
          nextMap[m.id] = 'Present';
        }
      }
      setAttendanceMap(nextMap);
    }
  };

  const handleImportNotice = (newsId: string) => {
    const item = news.find((n) => n.id === newsId);
    if (!item) return;
    setNoticeTitle(item.title || '');
    setNoticeTitleBn(item.titleBn || item.title || '');
    setNoticeBody(item.content || item.summary || '');
    setNoticeBodyBn(item.contentBn || item.summaryBn || item.content || '');
  };

  const toggleMemberStatus = (memberId: string, status: EventAttendanceStatus) => {
    setAttendanceMap((prev) => {
      const next = { ...prev };
      if (next[memberId] === status) {
        delete next[memberId];
      } else {
        next[memberId] = status;
      }
      return next;
    });
  };

  const markAllMembers = (status: EventAttendanceStatus | null) => {
    if (!status) {
      setAttendanceMap({});
      return;
    }
    const next: Record<string, EventAttendanceStatus> = {};
    for (const m of activeMembers) {
      next[m.id] = status;
    }
    setAttendanceMap(next);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || titleBn.trim();
    if (!cleanTitle) return;

    // Build attendee entries from activeMembers + any previously recorded members who might have left
    const memberLookup = new Map(members.map((m) => [m.id, m]));
    const existingRecord = editingRecordId
      ? eventRecords.find((r) => r.id === editingRecordId)
      : undefined;
    const prevEntryLookup = new Map(
      (existingRecord?.attendees || []).map((a) => [a.memberId, a])
    );

    const attendees: EventAttendanceEntry[] = [];
    for (const [mId, status] of Object.entries(attendanceMap)) {
      const m = memberLookup.get(mId);
      const prev = prevEntryLookup.get(mId);
      attendees.push({
        memberId: mId,
        memberNo: m?.memberNo || prev?.memberNo || '',
        name: m?.name || prev?.name || 'Member',
        role: m?.role || prev?.role || 'Member',
        status,
        ...(attendanceNotes[mId]?.trim() ? { note: attendanceNotes[mId].trim() } : {}),
      });
    }

    const payload = {
      ...(sourceEventId ? { sourceEventId } : {}),
      title: cleanTitle,
      titleBn: titleBn.trim() || cleanTitle,
      date: date || new Date().toISOString().split('T')[0],
      location: location.trim() || 'Gaira Village',
      locationBn: locationBn.trim() || location.trim() || 'গাইরা গ্রাম',
      category: category || 'Meeting',
      categoryBn: categoryBn || category || 'সভা',
      ...(noticeTitle.trim() ? { noticeTitle: noticeTitle.trim() } : {}),
      ...(noticeTitleBn.trim() ? { noticeTitleBn: noticeTitleBn.trim() } : {}),
      ...(noticeBody.trim() ? { noticeBody: noticeBody.trim() } : {}),
      ...(noticeBodyBn.trim() ? { noticeBodyBn: noticeBodyBn.trim() } : {}),
      attendees,
    };

    const ok = editingRecordId
      ? updateEventRecord(editingRecordId, payload)
      : addEventRecord(payload);

    if (ok) {
      setShowFormModal(false);
      resetForm();
    }
  };

  const openArchivedNoticePrint = (rec: EventRecord) => {
    if (!canPrintNotice) return;
    setPrintingNotice({
      id: rec.id,
      refNo: rec.recordNo,
      title: rec.noticeTitle || rec.title,
      titleBn: rec.noticeTitleBn || rec.titleBn || rec.noticeTitle || rec.title,
      category: rec.category,
      categoryBn: rec.categoryBn || rec.category,
      date: rec.date,
      content:
        rec.noticeBody ||
        `${rec.title}\nDate: ${rec.date}\nLocation: ${rec.location}`,
      contentBn:
        rec.noticeBodyBn ||
        rec.noticeBody ||
        `${rec.titleBn || rec.title}\nতারিখ: ${rec.date}\nস্থান: ${rec.locationBn || rec.location}`,
      visibility: 'public',
      issuedBy: rec.recordedBy,
    });
  };

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    for (const c of EVENT_CATEGORIES) set.add(c.value);
    for (const rec of scopedRecords) {
      if (rec.category) set.add(rec.category);
    }
    return ['All', ...Array.from(set)];
  }, [scopedRecords]);

  return (
    <div className="space-y-6">
      {/* Header Banner — Unified Permission Panel Theme */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-purple-950/90 to-emerald-950 text-white p-6 sm:p-7 shadow-xl border border-white/15">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#c988d6]/25 blur-3xl"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-purple-200">
              {canViewAll ? (
                <>
                  <Archive className="w-3.5 h-3.5 text-[#c988d6]" />
                  <span>
                    {t(
                      'Protected Permanent Archive · All Members Attendance',
                      'স্থায়ী সংরক্ষিত আর্কাইভ · সকল সদস্যের উপস্থিতি'
                    )}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#c988d6]" />
                  <span>
                    {t(
                      'Personal Attendance History · Private to You',
                      'আপনার ব্যক্তিগত উপস্থিতির রেকর্ড'
                    )}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
              <ClipboardCheck className="w-7 h-7 text-[#c988d6] shrink-0" />
              <span>
                {canViewAll
                  ? t('Event Records & Attendance', 'ইভেন্ট রেকর্ড ও উপস্থিতি')
                  : t('My Event Attendance Record', 'আমার ইভেন্ট উপস্থিতির রেকর্ড')}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-purple-100/80 max-w-2xl">
              {canViewAll
                ? t(
                    'Permanent archive of events, notices, and who attended. Deleting an event or notice from the notice board will never erase these attendance records. Only Admin or authorized Event Record managers can edit or delete a full record.',
                    'সকল ইভেন্ট, নোটিশ ও কে কে উপস্থিত ছিলেন তার স্থায়ী রেকর্ড। নোটিশ বোর্ড বা ইভেন্ট তালিকা থেকে মুছে ফেললেও এখানকার উপস্থিতি বা নোটিশ ডিলিট হবে না। শুধুমাত্র অ্যাডমিন বা দায়িত্বপ্রাপ্ত ব্যক্তি সম্পূর্ণ ইভেন্ট রেকর্ড এডিট বা ডিলিট করতে পারবেন।'
                  )
                : t(
                    'Here you can see only the community events where you were marked Present, along with their archived notice details.',
                    'এখানে শুধুমাত্র আপনি যে সকল ইভেন্টে উপস্থিত ছিলেন, তার তালিকা ও সংরক্ষিত নোটিশ দেখতে পাবেন।'
                  )}
            </p>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#c988d6] hover:bg-[#d79ce3] text-slate-950 font-extrabold text-sm shadow-lg transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Add Event Record', 'নতুন ইভেন্ট রেকর্ড')}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className={`grid gap-3 ${canViewAll ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'}`}>
        <div className="glass-card rounded-2xl p-4 border border-purple-500/20">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {canViewAll
              ? t('Archived Events', 'সংরক্ষিত ইভেন্ট')
              : t('Events You Attended', 'আপনার উপস্থিত ইভেন্ট')}
          </div>
          <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {stats.totalEvents}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-emerald-500/20">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {canViewAll
              ? t('Total Present Marks', 'মোট উপস্থিতি নথি')
              : t('Latest Attended Date', 'সর্বশেষ উপস্থিতির তারিখ')}
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-700 dark:text-emerald-300">
            {canViewAll ? stats.totalPresent : stats.latestDate}
          </div>
        </div>

        {canViewAll && (
          <>
            <div className="glass-card rounded-2xl p-4 border border-purple-500/20">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Avg. Attendance / Event', 'গড় উপস্থিতি / ইভেন্ট')}
              </div>
              <div className="mt-1 text-2xl font-black text-purple-700 dark:text-purple-300">
                {stats.avgAttendance}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-4 border border-slate-500/20">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Latest Record Date', 'সর্বশেষ রেকর্ডের তারিখ')}
              </div>
              <div className="mt-1 text-xl font-black text-slate-900 dark:text-white">
                {stats.latestDate}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Search & Category Filter */}
      <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              canViewAll
                ? t('Search event title, record no, location, or member name...', 'ইভেন্টের নাম, নম্বর, স্থান বা সদস্যের নাম খুঁজুন...')
                : t('Search your attended events...', 'আপনার উপস্থিত ইভেন্ট খুঁজুন...')
            }
            className="w-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white rounded-xl"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3.5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 rounded-xl sm:w-52"
        >
          {uniqueCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? t('All Categories', 'সকল বিভাগ') : cat}
            </option>
          ))}
        </select>
      </div>

      {/* Event Records List */}
      {filteredRecords.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3 border border-dashed border-purple-400/30">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-500/10 border border-purple-400/25 flex items-center justify-center">
            <ClipboardCheck className="w-7 h-7 text-purple-600 dark:text-purple-300" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {canViewAll
              ? t('No event records archived yet', 'এখনো কোনো ইভেন্ট রেকর্ড সংরক্ষিত হয়নি')
              : t('No attended events recorded for you yet', 'আপনার কোনো ইভেন্ট উপস্থিতি এখনো রেকর্ড হয়নি')}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            {canViewAll
              ? t(
                  'Create your first Event Record to permanently archive attendance and notices—even if the original event or notice is later removed.',
                  'প্রথম ইভেন্ট রেকর্ড তৈরি করুন যাতে মূল ইভেন্ট বা নোটিশ মুছে ফেললেও উপস্থিতি ও নোটিশ স্থায়ীভাবে সংরক্ষিত থাকে।'
                )
              : t(
                  'When Admin or an Event Coordinator marks you Present at an event, it will appear here automatically.',
                  'অ্যাডমিন বা দায়িত্বপ্রাপ্ত ব্যক্তি কোনো ইভেন্টে আপনার উপস্থিতি যুক্ত করলে তা এখানে স্বয়ংক্রিয়ভাবে দেখাবে।'
                )}
          </p>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-md hover:opacity-95"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Record First Event', 'প্রথম ইভেন্ট রেকর্ড করুন')}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((rec) => {
            const isExpanded = expandedId === rec.id;
            const presentList = (rec.attendees || []).filter((a) => a.status === 'Present');
            const excusedList = (rec.attendees || []).filter((a) => a.status === 'Excused');
            const absentList = (rec.attendees || []).filter((a) => a.status === 'Absent');
            const selfEntry = currentMember
              ? (rec.attendees || []).find((a) => a.memberId === currentMember.id)
              : undefined;

            const visibleAttendees =
              rosterFilter === 'All'
                ? rec.attendees || []
                : (rec.attendees || []).filter((a) => a.status === rosterFilter);

            const hasArchivedNotice = Boolean(
              rec.noticeTitle || rec.noticeTitleBn || rec.noticeBody || rec.noticeBodyBn
            );

            return (
              <div
                key={rec.id}
                className="glass-card rounded-2xl border border-purple-500/20 overflow-hidden transition-all"
              >
                <div className="p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-extrabold bg-purple-500/15 text-purple-800 dark:text-purple-200 border border-purple-400/30">
                          {rec.recordNo}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-slate-200/80 dark:bg-white/10 text-slate-800 dark:text-slate-200">
                          {t(rec.category, rec.categoryBn || rec.category)}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{t('Permanent Archive', 'স্থায়ী রেকর্ড')}</span>
                        </span>
                        {!canViewAll && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-emerald-600 text-white">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t('You Attended (Present)', 'আপনি উপস্থিত ছিলেন')}</span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                        {t(rec.title, rec.titleBn || rec.title)}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-purple-500" />
                          {rec.date}
                        </span>
                        {rec.location && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                            {t(rec.location, rec.locationBn || rec.location)}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t('Recorded by:', 'রেকর্ডকারী:')} {rec.recordedBy}
                        </span>
                      </div>
                    </div>

                    {/* Right Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canPrintNotice && (
                        <button
                          type="button"
                          onClick={() => openArchivedNoticePrint(rec)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/15 hover:bg-purple-600/25 text-purple-800 dark:text-purple-200 border border-purple-400/30 text-xs font-bold transition-colors"
                          title={t('Print A4 Official Notice PDF', 'A4 অফিসিয়াল নোটিশ PDF প্রিন্ট')}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{t('A4 PDF', 'A4 PDF')}</span>
                        </button>
                      )}

                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 text-xs font-bold transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t('Edit', 'এডিট')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRecord(rec)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-xs font-bold transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t('Delete Event', 'ডিলিট')}</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setExpandedId(isExpanded ? null : rec.id);
                          setRosterFilter('All');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-200/70 dark:bg-white/10 hover:bg-slate-300/70 dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors"
                      >
                        <span>
                          {isExpanded
                            ? t('Hide Details', 'সংকুচিত করুন')
                            : canViewAll
                            ? t('View Attendance', 'উপস্থিতি দেখুন')
                            : t('View Notice', 'নোটিশ দেখুন')}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Attendance Summary Strip — Only visible to Managers / Admin / President */}
                  {canViewAll ? (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t('Present:', 'উপস্থিত:')} {presentList.length}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                        <Clock className="w-3.5 h-3.5" />
                        {t('Excused:', 'ছুটি:')} {excusedList.length}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25">
                        <XCircle className="w-3.5 h-3.5" />
                        {t('Absent:', 'অনুপস্থিত:')} {absentList.length}
                      </span>
                      {hasArchivedNotice && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-700 dark:text-purple-200 border border-purple-500/25">
                          <FileText className="w-3.5 h-3.5" />
                          {t('Archived Notice Included', 'সংরক্ষিত নোটিশ যুক্ত আছে')}
                        </span>
                      )}
                    </div>
                  ) : (
                    selfEntry?.note && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-bold">{t('Note:', 'মন্তব্য:')}</span> {selfEntry.note}
                      </div>
                    )
                  )}
                </div>

                {/* Expanded Details Drawer */}
                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-purple-500/15 bg-purple-50/40 dark:bg-slate-950/45 space-y-5">
                    {/* Preserved Archived Notice Snapshot */}
                    {hasArchivedNotice && (
                      <div className="rounded-2xl p-4 bg-white/80 dark:bg-slate-900/75 border border-purple-400/25 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-purple-800 dark:text-purple-300">
                            <FileText className="w-3.5 h-3.5" />
                            <span>
                              {t(
                                'Preserved Notice Snapshot (Protected from Notice Deletion)',
                                'সংরক্ষিত নোটিশ (নোটিশ বোর্ড থেকে ডিলিট করলেও অক্ষত থাকবে)'
                              )}
                            </span>
                          </div>
                          {canPrintNotice && (
                            <button
                              type="button"
                              onClick={() => openArchivedNoticePrint(rec)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shadow-sm hover:opacity-95"
                            >
                              <Printer className="w-3 h-3" />
                              <span>{t('Print A4 PDF', 'A4 PDF প্রিন্ট')}</span>
                            </button>
                          )}
                        </div>
                        {(rec.noticeTitle || rec.noticeTitleBn) && (
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {t(
                              rec.noticeTitle || rec.noticeTitleBn || '',
                              rec.noticeTitleBn || rec.noticeTitle || ''
                            )}
                          </h4>
                        )}
                        {(rec.noticeBody || rec.noticeBodyBn) && (
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                            {t(
                              rec.noticeBody || rec.noticeBodyBn || '',
                              rec.noticeBodyBn || rec.noticeBody || ''
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Full Attendee Roster — ONLY visible to Admin, Authorized Managers, or President */}
                    {canViewAll ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                            <Users className="w-4 h-4 text-purple-500" />
                            <span>
                              {t('Full Attendance Register', 'সকল সদস্যের উপস্থিতির তালিকা')} (
                              {(rec.attendees || []).length})
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                            {(['All', 'Present', 'Excused', 'Absent'] as const).map((tab) => (
                              <button
                                key={tab}
                                type="button"
                                onClick={() => setRosterFilter(tab)}
                                className={`px-2.5 py-1 rounded-lg border transition-colors ${
                                  rosterFilter === tab
                                    ? 'bg-purple-700 text-white border-purple-500'
                                    : 'bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-300/60 dark:border-white/10'
                                }`}
                              >
                                {tab === 'All'
                                  ? t('All', 'সবাই')
                                  : t(ATTENDANCE_LABELS[tab].en, ATTENDANCE_LABELS[tab].bn)}
                              </button>
                            ))}
                          </div>
                        </div>

                        {visibleAttendees.length === 0 ? (
                          <div className="text-xs text-slate-500 dark:text-slate-400 italic py-3">
                            {t('No members in this status filter.', 'এই তালিকায় কোনো সদস্য নেই।')}
                          </div>
                        ) : (
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {visibleAttendees.map((att) => {
                              const meta = ATTENDANCE_LABELS[att.status] || ATTENDANCE_LABELS.Present;
                              return (
                                <div
                                  key={att.memberId}
                                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-white/10"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                      {att.name}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {att.memberNo ? `${att.memberNo} · ` : ''}
                                      {att.role}
                                    </div>
                                    {att.note && (
                                      <div className="text-[10px] text-purple-700 dark:text-purple-300 mt-0.5 truncate">
                                        {att.note}
                                      </div>
                                    )}
                                  </div>
                                  <span
                                    className={`shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${meta.pill}`}
                                  >
                                    {language === 'bn' ? meta.bn : meta.en}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl p-3.5 bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {t(
                            'Your presence for this event is officially verified in the permanent archive. Individual attendance lists of other members remain private to Admin and authorized coordinators.',
                            'এই ইভেন্টে আপনার উপস্থিতি স্থায়ী আর্কাইভে নিশ্চিত করা আছে। অন্যান্য সদস্যদের তালিকা শুধুমাত্র অ্যাডমিন ও দায়িত্বপ্রাপ্ত ব্যক্তিরা দেখতে পারবেন।'
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Event Record Modal */}
      {showFormModal &&
        canManage &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowFormModal(false);
            }}
          >
            <div className="w-full max-w-4xl my-auto rounded-3xl bg-white dark:bg-slate-900 border border-purple-400/30 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-emerald-950 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#c988d6]/25 border border-[#c988d6]/40 flex items-center justify-center">
                    <ClipboardCheck className="w-5 h-5 text-[#f3e8ff]" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold">
                      {editingRecordId
                        ? t('Edit Event Record & Attendance', 'ইভেন্ট রেকর্ড ও উপস্থিতি সম্পাদনা')
                        : t('Create New Event Record & Attendance', 'নতুন ইভেন্ট রেকর্ড ও উপস্থিতি যুক্ত করুন')}
                    </h3>
                    <p className="text-[11px] text-purple-200/80">
                      {t(
                        'Saved independently so deleting events or notices never erases this record.',
                        'আলাদা আর্কাইভে সংরক্ষিত হবে—ইভেন্ট বা নোটিশ ডিলিট করলেও এটি মুছবে না।'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveRecord} className="overflow-y-auto p-5 space-y-5 flex-1">
                {/* Quick Import Helpers */}
                {!editingRecordId && (events.length > 0 || news.length > 0) && (
                  <div className="grid sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-purple-500/10 border border-purple-400/25">
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-purple-900 dark:text-purple-200 mb-1.5">
                        <Sparkles className="w-3 h-3 inline mr-1" />
                        {t('Import from Existing Event (Optional)', 'বিদ্যমান ইভেন্ট থেকে কপি করুন (ঐচ্ছিক)')}
                      </label>
                      <select
                        value={sourceEventId}
                        onChange={(e) => handleImportEvent(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-semibold rounded-xl text-slate-900 dark:text-white"
                      >
                        <option value="">
                          {t('-- Select an event to auto-fill --', '-- অটো-ফিল করতে ইভেন্ট বাছুন --')}
                        </option>
                        {events.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.date} · {t(ev.title, ev.titleBn || ev.title)} ({ev.rsvps.length} RSVP)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-purple-900 dark:text-purple-200 mb-1.5">
                        <FileText className="w-3 h-3 inline mr-1" />
                        {t('Copy Notice Snapshot (Optional)', 'নোটিশ বোর্ড থেকে নোটিশ কপি করুন (ঐচ্ছিক)')}
                      </label>
                      <select
                        defaultValue=""
                        onChange={(e) => handleImportNotice(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-semibold rounded-xl text-slate-900 dark:text-white"
                      >
                        <option value="">
                          {t('-- Select a notice to archive --', '-- সংরক্ষণের জন্য নোটিশ বাছুন --')}
                        </option>
                        {news.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.date} · {t(n.title, n.titleBn || n.title)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Event Details */}
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Event Title (English)', 'ইভেন্টের শিরোনাম (ইংরেজি)')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Annual Village Tree Plantation"
                      className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Event Title (Bengali)', 'ইভেন্টের শিরোনাম (বাংলা)')}
                    </label>
                    <input
                      type="text"
                      value={titleBn}
                      onChange={(e) => setTitleBn(e.target.value)}
                      placeholder="যেমন: বার্ষিক বৃক্ষরোপণ কর্মসূচি"
                      className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Event Date', 'তারিখ')} *
                    </label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Category', 'বিভাগ')}
                    </label>
                    <select
                      value={category}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCategory(val);
                        const found = EVENT_CATEGORIES.find((c) => c.value === val);
                        setCategoryBn(found?.labelBn || val);
                      }}
                      className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-white rounded-xl"
                    >
                      {EVENT_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {t(c.labelEn, c.labelBn)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Location (English)', 'স্থান (ইংরেজি)')}
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Location (Bengali)', 'স্থান (বাংলা)')}
                    </label>
                    <input
                      type="text"
                      value={locationBn}
                      onChange={(e) => setLocationBn(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                </div>

                {/* Archived Notice Snapshot Fields */}
                <div className="rounded-2xl p-4 bg-slate-100/70 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-purple-800 dark:text-purple-300 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span>
                      {t('Archived Notice Text (Preserved Permanently)', 'সংরক্ষিত নোটিশ (স্থায়ীভাবে থাকবে)')}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder={t('Notice headline (EN)', 'নোটিশের শিরোনাম (ইংরেজি)')}
                      className="w-full px-3 py-2 text-xs text-slate-900 dark:text-white rounded-xl"
                    />
                    <input
                      type="text"
                      value={noticeTitleBn}
                      onChange={(e) => setNoticeTitleBn(e.target.value)}
                      placeholder={t('Notice headline (BN)', 'নোটিশের শিরোনাম (বাংলা)')}
                      className="w-full px-3 py-2 text-xs text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <textarea
                      rows={3}
                      value={noticeBody}
                      onChange={(e) => setNoticeBody(e.target.value)}
                      placeholder={t('Notice details / minutes (English)...', 'নোটিশের বিবরণ (ইংরেজি)...')}
                      className="w-full px-3 py-2 text-xs text-slate-900 dark:text-white rounded-xl"
                    />
                    <textarea
                      rows={3}
                      value={noticeBodyBn}
                      onChange={(e) => setNoticeBodyBn(e.target.value)}
                      placeholder={t('Notice details / minutes (Bengali)...', 'নোটিশের বিবরণ (বাংলা)...')}
                      className="w-full px-3 py-2 text-xs text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                </div>

                {/* Interactive Attendance Sheet */}
                <div className="rounded-2xl p-4 bg-purple-50/60 dark:bg-slate-950/60 border border-purple-400/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-purple-600 dark:text-purple-300" />
                        <span>{t('Member Attendance Sheet', 'সদস্য উপস্থিতি তালিকা')}</span>
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-bold">
                        <span className="text-emerald-700 dark:text-emerald-300">
                          {t('Present:', 'উপস্থিত:')} {formCounts.present}
                        </span>
                        <span className="text-amber-700 dark:text-amber-300">
                          {t('Excused:', 'ছুটি:')} {formCounts.excused}
                        </span>
                        <span className="text-rose-700 dark:text-rose-300">
                          {t('Absent:', 'অনুপস্থিত:')} {formCounts.absent}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => markAllMembers('Present')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold border border-emerald-500/30"
                      >
                        {t('All Present', 'সবাই উপস্থিত')}
                      </button>
                      <button
                        type="button"
                        onClick={() => markAllMembers('Absent')}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 text-rose-800 dark:text-rose-200 text-[11px] font-bold border border-rose-500/30"
                      >
                        {t('All Absent', 'সবাই অনুপস্থিত')}
                      </button>
                      <button
                        type="button"
                        onClick={() => markAllMembers(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-bold"
                      >
                        {t('Clear', 'মুছুন')}
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder={t('Filter members by name, ID, or role...', 'নাম, আইডি বা পদবি দিয়ে সদস্য খুঁজুন...')}
                      className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                    {filteredFormMembers.length === 0 ? (
                      <div className="text-xs text-center text-slate-500 py-4">
                        {t('No matching members found.', 'কোনো সদস্য পাওয়া যায়নি।')}
                      </div>
                    ) : (
                      filteredFormMembers.map((m) => {
                        const currentStatus = attendanceMap[m.id];
                        return (
                          <div
                            key={m.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-white/10"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                {m.name}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {m.memberNo} · {m.role} · {m.village}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {(['Present', 'Excused', 'Absent'] as const).map((st) => {
                                const active = currentStatus === st;
                                const cfg = ATTENDANCE_LABELS[st];
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => toggleMemberStatus(m.id, st)}
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold transition-all cursor-pointer ${
                                      active
                                        ? cfg.activeBtn
                                        : 'bg-slate-100/80 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-white/10 hover:border-purple-400/50'
                                    }`}
                                  >
                                    {active && <Check className="w-3 h-3 inline mr-0.5" />}
                                    {language === 'bn' ? cfg.bn : cfg.en}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-slate-200 text-xs font-bold"
                  >
                    {t('Cancel', 'বাতিল')}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold shadow-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {editingRecordId
                        ? t('Save Changes', 'পরিবর্তন সংরক্ষণ করুন')
                        : t('Save Event Record', 'ইভেন্ট রেকর্ড সংরক্ষণ করুন')}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Permanent Delete Confirmation Modal (Admin or Authorized Event Record Manager Only) */}
      {confirmDeleteRecord &&
        canManage &&
        createPortal(
          <div
            className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmDeleteRecord(null);
            }}
          >
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-rose-500/35 shadow-2xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {t('Delete Entire Event Record?', 'সম্পূর্ণ ইভেন্ট রেকর্ড মুছে ফেলবেন?')}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {t(
                      `This will permanently delete "${confirmDeleteRecord.title}" (${confirmDeleteRecord.recordNo}) along with all recorded attendance and archived notice text.`,
                      `এটি "${confirmDeleteRecord.titleBn || confirmDeleteRecord.title}" (${confirmDeleteRecord.recordNo})-এর সম্পূর্ণ উপস্থিতির তালিকা ও সংরক্ষিত নোটিশ স্থায়ীভাবে মুছে ফেলবে।`
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteRecord(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-slate-200 text-xs font-bold"
                >
                  {t('Cancel', 'বাতিল')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteEventRecord(confirmDeleteRecord.id);
                    setConfirmDeleteRecord(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('Delete Permanently', 'স্থায়ীভাবে মুছুন')}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* A4 Notice Print Modal */}
      {canPrintNotice && (
        <NoticePrintModal notice={printingNotice} onClose={() => setPrintingNotice(null)} />
      )}

      {/* Hidden Admin indicator reference to keep strict unused check clean */}
      {isAdminLoggedIn && null}
    </div>
  );
};
