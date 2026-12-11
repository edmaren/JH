import assert from 'node:assert/strict';
import test from 'node:test';

import { postArchiveSets } from './post-links.js';
import { releaseSets, volumeInfo } from './release-sets.js';
import { requirePart } from './viking-capture.js';

const name = (part) => `(javierhelicon.COM)-PPSA07433 zstd.part${part}.rar`;
const file = (part, host = 'datanodes.to') =>
  `https://${host}/abcdefghijkl/${encodeURIComponent(name(part))}`;
const first = file(1);
const second = file(2);

test('the filename identifies the archive and volume, including in encoded URLs', () => {
  assert.deepEqual(volumeInfo('Download', first), volumeInfo(name(1)));
  assert.equal(volumeInfo(name(1)).number, 1);
  assert.equal(volumeInfo(name(1)).base, volumeInfo(name(2)).base);
  assert.equal(volumeInfo('Part 1 Game zstd.part2.rar').number, 2);
  assert.throws(() => requirePart(1, 'Part 1 Game zstd.part2.rar'), /not part 1/);
});

test('post choices group complete numbered volumes in order for each host', () => {
  const other = file(2, 'akirabox.to');
  const sets = postArchiveSets([second, other, first]);
  assert.equal(sets.get(first), sets.get(second));
  assert.deepEqual(sets.get(first).parts.map(({ sources }) => sources[0].browserUrl), [first, second]);
  assert.equal(sets.has(other), false);
  assert.equal(postArchiveSets([first, file(3)]).size, 0);
  assert.equal(postArchiveSets([first, first + '?copy=1', second]).size, 0);
  assert.equal(postArchiveSets([first, second, second + '?copy=1']).size, 0);
});

test('opaque post links can be grouped by labels such as DataNodes - Part.01', () => {
  const links = ['https://datanodes.to/abcdefgh1234', 'https://datanodes.to/abcdefgh5678'];
  const labels = { [links[0]]: 'DataNodes - Part.01', [links[1]]: 'DataNodes - Part.02' };
  assert.equal(postArchiveSets(links, labels).get(links[0]).parts.length, 2);
});

test('archive sets retain more than two volumes in numeric order', () => {
  const ordered = Array.from({ length: 12 }, (_, index) => file(index + 1));
  const sets = postArchiveSets([...ordered].sort());
  assert.equal(sets.size, ordered.length);
  assert.deepEqual(
    sets.get(first).parts.map(({ sources }) => sources[0].browserUrl),
    ordered
  );
  assert.equal(postArchiveSets(ordered.filter((url) => url !== file(7))).size, 0);
});

test('catalog releases keep unrelated versions separate and reject missing volumes', () => {
  const releases = [1, 2].map((number) => ({
    id: String(number), provider: 'DataNodes', record: 'game/0',
    label: 'PPSA07433 ZSTD', volume: `part${number}`, browserUrl: file(number),
  }));
  const [set] = releaseSets(releases);
  assert.equal(set.parts.length, 2);
  assert.equal(set.unavailableReason, undefined);
  const split = releaseSets([releases[0], { ...releases[1], record: 'game/1' }]);
  assert.equal(split.length, 2);
  assert(split.every((release) => release.unavailableReason));
});
