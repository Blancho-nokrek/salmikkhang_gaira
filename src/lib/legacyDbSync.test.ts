import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeFirestoreDocument,
  decodeFirestoreValue,
  fetchPreviousDbPublicSnapshot,
  parseBackupImportBundle,
  PREVIOUS_FIREBASE_PROJECT_ID,
} from './legacyDbSync';

test('decodeFirestoreValue decodes string, integer, boolean, array, and map fields', () => {
  assert.equal(decodeFirestoreValue({ stringValue: 'Salmikkhang' }), 'Salmikkhang');
  assert.equal(decodeFirestoreValue({ integerValue: '60' }), 60);
  assert.equal(decodeFirestoreValue({ doubleValue: 12.5 }), 12.5);
  assert.equal(decodeFirestoreValue({ booleanValue: true }), true);
  assert.deepEqual(
    decodeFirestoreValue({
      arrayValue: {
        values: [{ stringValue: 'Blancho Nokrek' }],
      },
    }),
    ['Blancho Nokrek']
  );
  assert.deepEqual(
    decodeFirestoreValue({
      mapValue: {
        fields: {
          fileName: { stringValue: 'notice.pdf' },
          dataUrl: { stringValue: 'data:application/pdf;base64,AAA' },
        },
      },
    }),
    { fileName: 'notice.pdf', dataUrl: 'data:application/pdf;base64,AAA' }
  );
});

test('decodeFirestoreDocument extracts fields and falls back to doc path id', () => {
  const decoded = decodeFirestoreDocument<{ id: string; title: string; progress: number }>({
    name: 'projects/fifth-chassis-zct7q/databases/db/documents/projects/p-123',
    fields: {
      title: { stringValue: 'Church Decoration' },
      progress: { integerValue: '60' },
    },
  });
  assert.deepEqual(decoded, {
    id: 'p-123',
    title: 'Church Decoration',
    progress: 60,
  });
});

test('fetchPreviousDbPublicSnapshot skips when already connected to fifth-chassis-zct7q', async () => {
  let called = false;
  const result = await fetchPreviousDbPublicSnapshot(PREVIOUS_FIREBASE_PROJECT_ID, async () => {
    called = true;
    throw new Error('should not fetch');
  });
  assert.equal(result, null);
  assert.equal(called, false);
});

test('fetchPreviousDbPublicSnapshot decodes public docs and filters legacy demo ids', async () => {
  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/settings/main')) {
      return new Response(
        JSON.stringify({
          fields: {
            name: { stringValue: 'Salmikkhang Village Youth Community' },
            village: { stringValue: 'Gaira, Jolchotro' },
            phone: { stringValue: '+880 1314863189' },
            email: { stringValue: 'salmikkhang@gmail.com' },
          },
        }),
        { status: 200 }
      );
    }

    const body = JSON.parse(String(init?.body || '{}'));
    const col = body?.structuredQuery?.from?.[0]?.collectionId;
    if (col === 'news') {
      return new Response(
        JSON.stringify([
          { document: { fields: { id: { stringValue: 'n-1' }, title: { stringValue: 'Demo' }, date: { stringValue: '2026-01-01' } } } },
          { document: { fields: { id: { stringValue: 'n-real-1' }, title: { stringValue: 'Tower Move' }, date: { stringValue: '2026-11-14' } } } },
        ]),
        { status: 200 }
      );
    }
    if (col === 'gallery') {
      return new Response(
        JSON.stringify([
          { document: { fields: { id: { stringValue: 'g-1' }, title: { stringValue: 'Demo Pic' }, date: { stringValue: '2026-01-01' } } } },
          { document: { fields: { id: { stringValue: 'g-real-1' }, title: { stringValue: 'Green tea' }, date: { stringValue: '2026-11-26' } } } },
        ]),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify([]), { status: 200 });
  };

  const snap = await fetchPreviousDbPublicSnapshot('gen-lang-client-0215704460', mockFetch);
  assert.ok(snap);
  assert.equal(snap?.settings?.phone, '+880 1314863189');
  assert.equal(snap?.news.length, 1);
  assert.equal(snap?.news[0].id, 'n-real-1');
  assert.equal(snap?.gallery.length, 1);
  assert.equal(snap?.gallery[0].id, 'g-real-1');
});

test('parseBackupImportBundle validates JSON export structure', () => {
  assert.equal(parseBackupImportBundle(null), null);
  assert.equal(parseBackupImportBundle({}), null);

  const parsed = parseBackupImportBundle({
    settings: { name: 'Salmikkhang', village: 'Gaira' },
    funds: [{ id: 'f-100', amount: 56 }],
  });
  assert.ok(parsed);
  assert.equal(parsed?.settings?.name, 'Salmikkhang');
  assert.equal(parsed?.funds.length, 1);
  assert.equal(parsed?.members.length, 0);
});
