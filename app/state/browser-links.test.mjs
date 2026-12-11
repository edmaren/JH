import assert from 'node:assert/strict';
import test from 'node:test';

import { matchingLink, otherSourceLink } from './browser-links.js';

test('the selected mirror filters foreign links and allows a shared gateway', () => {
  const page = 'https://datanodes.to/abcdefghijkl/game.rar';
  assert.equal(otherSourceLink('https://vikingfile.com/download/PPSA04114.rar', page), true);
  const gateway = 'https://tunnel5.dlproxy.uk/Ab3dE6gH/0123456789abcdef0123456789abcdef?sig=example';
  assert.equal(otherSourceLink(gateway, page), false);
  assert.equal(matchingLink(gateway, 'PPSA04114'), true);
});
