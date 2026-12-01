import test from 'node:test';
import assert from 'node:assert/strict';
import { sortDiscussionsNewestFirst } from './discussionSort';

test('sortDiscussionsNewestFirst puts newer dates above older dates', () => {
  const posts = [
    { id: 'd-1000000000000', date: '2026-11-28' },
    { id: 'd-2000000000000', date: '2026-11-30' },
    { id: 'd-1500000000000', date: '2026-11-29' },
  ];

  const sorted = sortDiscussionsNewestFirst(posts);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ['d-2000000000000', 'd-1500000000000', 'd-1000000000000']
  );
});

test('sortDiscussionsNewestFirst puts newer same-day posts at the top using d-<timestamp> id', () => {
  const posts = [
    { id: 'd-1764500001000', date: '2026-11-30' },
    { id: 'd-1764500005000', date: '2026-11-30' },
    { id: 'd-1764500003000', date: '2026-11-30' },
  ];

  const sorted = sortDiscussionsNewestFirst(posts);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ['d-1764500005000', 'd-1764500003000', 'd-1764500001000']
  );
});

test('sortDiscussionsNewestFirst handles ISO datetime strings and does not mutate input', () => {
  const posts = [
    { id: 'disc-old', date: '2026-11-30T08:00:00Z' },
    { id: 'disc-new', date: '2026-11-30T14:30:00Z' },
  ];
  const originalOrder = posts.map((p) => p.id);

  const sorted = sortDiscussionsNewestFirst(posts);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ['disc-new', 'disc-old']
  );
  assert.deepEqual(
    posts.map((p) => p.id),
    originalOrder
  );
});
