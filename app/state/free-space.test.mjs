import assert from 'node:assert/strict';
import test from 'node:test';

const { freeUp, spaceCandidates } = await import('./free-space.js');

const file = (name, size, extra = {}) => ({ kind: 'packages', path: `/data/downloads/packages/${name}`, name, isDirectory: false, size, titleId: 'PPSA11111', ...extra });
const job = (id, extra = {}) => ({ id, title: `Game ${id}`, root: '/data', state: 'extracted', total: 0, ...extra });
const base = { root: '/data', installed: new Set(['PPSA11111']), sizeOf: (path) => ({ '/a.rar': 700, '/b.rar': 300 })[path] ?? 0 };

test('installed packages, kept archives and finished games are offered, the store\'s leftovers ticked', () => {
  const items = spaceCandidates({
    ...base,
    files: [file('one.pkg', 5000), file('other.pkg', 100, { titleId: 'PPSA22222' }), file('notes.txt', 9), { ...file('dir', 1), isDirectory: true }],
    jobs: [
      job('a', { keptArchive: ['/a.rar', '/b.rar'] }),
      job('g', { total: 9000, artifact: { nextAction: 'shadowmount' } }),
      job('elsewhere', { root: '/user/usb0', keptArchive: ['/a.rar'] }),
      job('running', { state: 'downloading', total: 5000, artifact: { nextAction: 'shadowmount' } }),
    ],
  });
  assert.deepEqual(items.map((item) => [item.id, item.kind, item.size, item.ticked]), [
    ['package:/data/downloads/packages/one.pkg', 'package', 5000, true],
    ['archive:a', 'archive', 1000, true],
    ['game:g', 'game', 9000, false],
  ]);
  // A package's sidecars go with it.
  assert.ok(items[0].paths.includes('/data/downloads/packages/one.pkg.complete'));
});

test('an archive already gone from the disk is not offered', () => {
  const items = spaceCandidates({ ...base, files: [], jobs: [job('a', { keptArchive: ['/missing.rar'] })] });
  assert.deepEqual(items, []);
});

test('freeUp deletes each item its own way, counts what it freed and reports what failed', async () => {
  const calls = [];
  const items = [
    { id: 'p', kind: 'package', title: 'p', size: 10, paths: ['/p', '/p.complete'] },
    { id: 'a', kind: 'archive', title: 'a', size: 20, jobId: 'ja' },
    { id: 'g', kind: 'game', title: 'g', size: 40, jobId: 'jg' },
    { id: 'h', kind: 'game', title: 'h', size: 80, jobId: 'jh' },
  ];
  const progress = [];
  const result = await freeUp(items, {
    removePaths: async (paths) => { calls.push(['paths', paths]); },
    dropArchive: async (id) => { calls.push(['archive', id]); },
    deleteGame: async (id) => { calls.push(['game', id]); if (id === 'jg') throw new Error('ShadowMount still has it mounted'); },
    onProgress: ({ index, freed }) => progress.push([index, freed]),
  });
  assert.deepEqual(calls, [['paths', ['/p', '/p.complete']], ['archive', 'ja'], ['game', 'jg'], ['game', 'jh']]);
  assert.equal(result.freed, 10 + 20 + 80);
  assert.deepEqual(result.failed.map(({ item, message }) => [item.id, message]), [['g', 'ShadowMount still has it mounted']]);
  assert.deepEqual(progress, [[0, 0], [1, 10], [2, 30], [3, 30]]);
});
