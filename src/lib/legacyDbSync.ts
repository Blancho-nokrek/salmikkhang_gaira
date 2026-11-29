import { filterOutLegacyDemoItems } from './legacyDemoData';
import type {
  CommunityEvent,
  CommunitySettings,
  ContactMessage,
  DiscussionPost,
  FundTransaction,
  GalleryItem,
  JoinRequest,
  Member,
  MemberNotification,
  NewsItem,
  Project,
  VillageResident,
} from '../types';

export const PREVIOUS_FIREBASE_PROJECT_ID = 'fifth-chassis-zct7q';
export const PREVIOUS_FIREBASE_DATABASE_ID =
  'ai-studio-salmikkhanggaira-553f112d-8a98-4028-ba5f-1cdd71bd2af9';

export const PREVIOUS_FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${PREVIOUS_FIREBASE_PROJECT_ID}/databases/${PREVIOUS_FIREBASE_DATABASE_ID}/documents`;

export interface PreviousDbPublicSnapshot {
  settings: CommunitySettings | null;
  news: NewsItem[];
  events: CommunityEvent[];
  projects: Project[];
  gallery: GalleryItem[];
}

export interface BackupImportBundle {
  settings?: CommunitySettings;
  members: Member[];
  joinRequests: JoinRequest[];
  events: CommunityEvent[];
  news: NewsItem[];
  notifications: MemberNotification[];
  projects: Project[];
  gallery: GalleryItem[];
  messages: ContactMessage[];
  discussions: DiscussionPost[];
  funds: FundTransaction[];
  villageResidents: VillageResident[];
}

export function decodeFirestoreValue(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const v = raw as Record<string, any>;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    const values = Array.isArray(v.arrayValue?.values) ? v.arrayValue.values : [];
    return values.map((item: unknown) => decodeFirestoreValue(item));
  }
  if ('mapValue' in v) {
    const fields = v.mapValue?.fields;
    if (!fields || typeof fields !== 'object') return {};
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(val);
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreDocument<T extends Record<string, any>>(
  docJson: { name?: string; fields?: Record<string, unknown> } | null | undefined
): T | null {
  if (!docJson || !docJson.fields || typeof docJson.fields !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const [k, rawVal] of Object.entries(docJson.fields)) {
    const decoded = decodeFirestoreValue(rawVal);
    if (decoded !== undefined) {
      out[k] = decoded;
    }
  }
  if (!out.id && typeof docJson.name === 'string') {
    const docId = docJson.name.split('/').pop();
    if (docId) out.id = docId;
  }
  return out as T;
}

async function runPublicFirestoreQuery<T extends Record<string, any>>(
  collectionId: string,
  whereFilter: Record<string, unknown>,
  fetchImpl: typeof fetch
): Promise<T[]> {
  const res = await fetchImpl(`${PREVIOUS_FIRESTORE_BASE_URL}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: whereFilter,
      },
    }),
  });
  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{
    document?: { name?: string; fields?: Record<string, unknown> };
  }>;
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => decodeFirestoreDocument<T>(row.document))
    .filter((item): item is T => item !== null);
}

export async function fetchPreviousDbPublicSnapshot(
  currentProjectId: string,
  fetchImpl: typeof fetch = fetch
): Promise<PreviousDbPublicSnapshot | null> {
  if (!currentProjectId || currentProjectId === PREVIOUS_FIREBASE_PROJECT_ID) {
    return null;
  }

  try {
    const [settingsRes, newsRes, eventsRes, projectsRes, galleryRes] = await Promise.allSettled([
      fetchImpl(`${PREVIOUS_FIRESTORE_BASE_URL}/settings/main`).then(async (r) => {
        if (!r.ok) return null;
        const json = (await r.json()) as { name?: string; fields?: Record<string, unknown> };
        return decodeFirestoreDocument<CommunitySettings>(json);
      }),
      runPublicFirestoreQuery<NewsItem>(
        'news',
        {
          fieldFilter: {
            field: { fieldPath: 'visibility' },
            op: 'EQUAL',
            value: { stringValue: 'public' },
          },
        },
        fetchImpl
      ),
      runPublicFirestoreQuery<CommunityEvent>(
        'events',
        {
          fieldFilter: {
            field: { fieldPath: 'visibility' },
            op: 'EQUAL',
            value: { stringValue: 'public' },
          },
        },
        fetchImpl
      ),
      runPublicFirestoreQuery<Project>(
        'projects',
        {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'IN',
            value: {
              arrayValue: {
                values: [
                  { stringValue: 'Ongoing' },
                  { stringValue: 'Planning' },
                  { stringValue: 'Completed' },
                ],
              },
            },
          },
        },
        fetchImpl
      ),
      runPublicFirestoreQuery<GalleryItem>(
        'gallery',
        {
          fieldFilter: {
            field: { fieldPath: 'visibility' },
            op: 'EQUAL',
            value: { stringValue: 'public' },
          },
        },
        fetchImpl
      ),
    ]);

    const settings = settingsRes.status === 'fulfilled' ? settingsRes.value : null;
    const news = filterOutLegacyDemoItems(
      'news',
      newsRes.status === 'fulfilled' ? newsRes.value : []
    ).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const events = filterOutLegacyDemoItems(
      'events',
      eventsRes.status === 'fulfilled' ? eventsRes.value : []
    ).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const projects = filterOutLegacyDemoItems(
      'projects',
      projectsRes.status === 'fulfilled' ? projectsRes.value : []
    );
    const gallery = filterOutLegacyDemoItems(
      'gallery',
      galleryRes.status === 'fulfilled' ? galleryRes.value : []
    ).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    if (!settings && news.length === 0 && events.length === 0 && projects.length === 0 && gallery.length === 0) {
      return null;
    }

    return {
      settings,
      news,
      events,
      projects,
      gallery,
    };
  } catch {
    return null;
  }
}

export function parseBackupImportBundle(raw: unknown): BackupImportBundle | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const asArr = <T>(key: string): T[] => (Array.isArray(obj[key]) ? (obj[key] as T[]) : []);
  const settings =
    obj.settings && typeof obj.settings === 'object' && !Array.isArray(obj.settings)
      ? (obj.settings as CommunitySettings)
      : undefined;

  const bundle: BackupImportBundle = {
    ...(settings ? { settings } : {}),
    members: asArr<Member>('members'),
    joinRequests: asArr<JoinRequest>('joinRequests'),
    events: asArr<CommunityEvent>('events'),
    news: asArr<NewsItem>('news'),
    notifications: asArr<MemberNotification>('notifications'),
    projects: asArr<Project>('projects'),
    gallery: asArr<GalleryItem>('gallery'),
    messages: asArr<ContactMessage>('messages'),
    discussions: asArr<DiscussionPost>('discussions'),
    funds: asArr<FundTransaction>('funds'),
    villageResidents: asArr<VillageResident>('villageResidents'),
  };

  const hasAny =
    Boolean(bundle.settings) ||
    bundle.members.length > 0 ||
    bundle.joinRequests.length > 0 ||
    bundle.events.length > 0 ||
    bundle.news.length > 0 ||
    bundle.notifications.length > 0 ||
    bundle.projects.length > 0 ||
    bundle.gallery.length > 0 ||
    bundle.messages.length > 0 ||
    bundle.discussions.length > 0 ||
    bundle.funds.length > 0 ||
    bundle.villageResidents.length > 0;

  return hasAny ? bundle : null;
}
