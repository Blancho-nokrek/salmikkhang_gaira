import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import {
  buildAutoNotificationEmail,
  resolveSmtpConfig,
  validateAutoNotifyPayload,
} from './autoEmail.ts';
import { chunkRecipients, MAX_BCC_PER_BATCH } from './gmailNotifications.ts';
import { resolveDatabaseIdForProject } from './firebaseTransport.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOOTSTRAP_ADMIN_EMAILS = new Set([
  'salmikkhang@gmail.com',
  'blanchonokreksk@gmail.com',
]);

interface FirestoreTarget {
  projectId: string;
  databaseId: string;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  projectId: string;
}

export interface AutoNotifyHttpResult {
  status: number;
  body: Record<string, unknown>;
}

function loadAllowedFirebaseProjects(env: Record<string, string | undefined>): {
  projectIds: Set<string>;
  firestoreTargets: FirestoreTarget[];
} {
  const projectIds = new Set<string>();
  const firestoreTargets: FirestoreTarget[] = [];

  if (env.VITE_FIREBASE_PROJECT_ID) {
    const envProjectId = env.VITE_FIREBASE_PROJECT_ID.trim();
    const envDatabaseId =
      resolveDatabaseIdForProject(envProjectId, env.VITE_FIREBASE_DATABASE_ID) || '(default)';
    projectIds.add(envProjectId);
    firestoreTargets.push({
      projectId: envProjectId,
      databaseId: envDatabaseId,
    });
  }

  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '../../firebase-applet-config.json'),
  ];

  for (const configPath of candidatePaths) {
    if (!fs.existsSync(configPath)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (raw.projectId) {
        projectIds.add(raw.projectId);
        if (!firestoreTargets.some((t) => t.projectId === raw.projectId)) {
          firestoreTargets.push({
            projectId: raw.projectId,
            databaseId: raw.firestoreDatabaseId || '(default)',
          });
        }
      }
      break;
    } catch {
      // Try next candidate path
    }
  }

  return { projectIds, firestoreTargets };
}

// Cache Google's public Firebase SecureToken X.509 certificates in memory
let cachedCerts: Record<string, string> | null = null;
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Could not fetch Firebase signing certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiresAt = now + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const json = Buffer.from(padded, 'base64').toString('utf-8');
  return JSON.parse(json) as T;
}

async function verifyFirebaseIdToken(
  idToken: string,
  allowedProjectIds: Set<string>
): Promise<VerifiedFirebaseToken | null> {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeBase64UrlJson<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) return null;
    if (!payload.aud || !allowedProjectIds.has(payload.aud)) return null;
    if (payload.iss !== `https://securetoken.google.com/${payload.aud}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string') return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (payload.iat && payload.iat > nowSec + 300) return null;

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();

    const sigBuf = Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    const validSig = verifier.verify(cert, sigBuf);
    if (!validSig) return null;

    const email = (payload.email || '').trim().toLowerCase();
    return {
      uid: payload.sub,
      email,
      emailVerified: payload.email_verified === true,
      projectId: payload.aud,
    };
  } catch {
    return null;
  }
}

const AUTHORIZED_DISPATCH_ROLES = new Set([
  'Admin',
  'President',
  'Vice President',
  'General Secretary',
  'Joint Secretary',
  'Organizing Secretary',
  'Publicity Secretary',
  'Sports & Cultural Secretary',
  'Social Welfare Secretary',
  'Education & Library Secretary',
  'Youth Coordinator',
]);

async function verifyCallerCanDispatch(
  verified: VerifiedFirebaseToken,
  idToken: string,
  firestoreTargets: FirestoreTarget[]
): Promise<boolean> {
  if (!verified.emailVerified || !verified.email) return false;
  if (BOOTSTRAP_ADMIN_EMAILS.has(verified.email)) return true;

  const target =
    firestoreTargets.find((t) => t.projectId === verified.projectId) || firestoreTargets[0];
  if (!target) return false;

  try {
    // Prefer roleGrants/{email} so delegated customPermissions (notices/events/projects) are honored too
    const grantUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      target.projectId
    )}/databases/${encodeURIComponent(target.databaseId)}/documents/roleGrants/${encodeURIComponent(
      verified.email
    )}`;

    const grantRes = await fetch(grantUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });

    if (grantRes.ok) {
      const docData = (await grantRes.json()) as {
        fields?: {
          status?: { stringValue?: string };
          role?: { stringValue?: string };
          customPermissions?: {
            mapValue?: {
              fields?: Record<string, { booleanValue?: boolean }>;
            };
          };
        };
      };
      const fields = docData.fields;
      if (fields && (fields.status?.stringValue || 'Active') !== 'Inactive') {
        const role = fields.role?.stringValue || '';
        const customPerms = fields.customPermissions?.mapValue?.fields || {};
        const hasDelegated =
          customPerms.notices?.booleanValue === true ||
          customPerms.events?.booleanValue === true ||
          customPerms.projects?.booleanValue === true;
        if (AUTHORIZED_DISPATCH_ROLES.has(role) || hasDelegated) {
          return true;
        }
      }
    }

    const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      target.projectId
    )}/databases/${encodeURIComponent(target.databaseId)}/documents:runQuery`;

    const res = await fetch(queryUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'members' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'ownerEmail' },
              op: 'EQUAL',
              value: { stringValue: verified.email },
            },
          },
          limit: 5,
        },
      }),
    });

    if (!res.ok) return false;
    const rows = (await res.json()) as Array<{
      document?: {
        fields?: {
          status?: { stringValue?: string };
          role?: { stringValue?: string };
        };
      };
    }>;

    return rows.some((row) => {
      const fields = row.document?.fields;
      if (!fields) return false;
      const status = fields.status?.stringValue || 'Active';
      const role = fields.role?.stringValue || '';
      return status !== 'Inactive' && AUTHORIZED_DISPATCH_ROLES.has(role);
    });
  } catch {
    return false;
  }
}

// Per-user in-memory rate limit: max 20 automatic dispatches per 10 minutes
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(uid) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(uid, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(uid, timestamps);
  return true;
}

export function getAutoNotifyStatus(
  env: Record<string, string | undefined> = process.env
): { configured: boolean } {
  const smtp = resolveSmtpConfig(env);
  return { configured: smtp.configured };
}

export async function handleAutoNotifyRequest(params: {
  authorizationHeader?: string;
  rawBody: unknown;
  env?: Record<string, string | undefined>;
}): Promise<AutoNotifyHttpResult> {
  const env = params.env || process.env;
  const authHeader = params.authorizationHeader || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch) {
    return { status: 401, body: { ok: false, error: 'Authentication required.' } };
  }

  const { projectIds, firestoreTargets } = loadAllowedFirebaseProjects(env);
  const idToken = bearerMatch[1].trim();
  const verified = await verifyFirebaseIdToken(idToken, projectIds);
  if (!verified) {
    return { status: 401, body: { ok: false, error: 'Invalid or expired authentication token.' } };
  }

  const authorized = await verifyCallerCanDispatch(verified, idToken, firestoreTargets);
  if (!authorized) {
    return {
      status: 403,
      body: { ok: false, error: 'Only verified active community officers can dispatch alerts.' },
    };
  }

  if (!checkRateLimit(verified.uid)) {
    return {
      status: 429,
      body: { ok: false, error: 'Rate limit exceeded. Please wait before sending more alerts.' },
    };
  }

  const validated = validateAutoNotifyPayload(params.rawBody);
  if (!validated.ok) {
    return { status: 400, body: { ok: false, error: validated.error } };
  }

  const smtp = resolveSmtpConfig(env);
  if (!smtp.configured) {
    return {
      status: 200,
      body: {
        ok: false,
        configured: false,
        sentCount: 0,
        totalRecipients: validated.payload.recipients.length,
        message: 'Automatic email SMTP credentials are not configured on the server yet.',
      },
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    const emailContent = buildAutoNotificationEmail(
      validated.payload,
      smtp.user,
      smtp.fromName
    );
    const batches = chunkRecipients(validated.payload.recipients, MAX_BCC_PER_BATCH);

    let sentCount = 0;
    let failedRecipients = 0;

    for (const bccBatch of batches) {
      try {
        await transporter.sendMail({
          from: emailContent.from,
          to: smtp.user,
          bcc: bccBatch,
          subject: emailContent.subject,
          text: emailContent.text,
          html: emailContent.html,
        });
        sentCount += bccBatch.length;
      } catch (batchErr) {
        console.error('[auto-notify] SMTP batch error:', batchErr);
        failedRecipients += bccBatch.length;
      }
    }

    return {
      status: 200,
      body: {
        ok: sentCount > 0 && failedRecipients === 0,
        configured: true,
        sentCount,
        failedRecipients,
        totalRecipients: validated.payload.recipients.length,
      },
    };
  } catch (err) {
    console.error('[auto-notify] SMTP dispatch failure:', err);
    return {
      status: 502,
      body: {
        ok: false,
        configured: true,
        sentCount: 0,
        error: 'Automatic email service could not reach the SMTP mail server.',
      },
    };
  }
}
