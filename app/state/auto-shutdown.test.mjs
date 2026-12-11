import assert from 'node:assert/strict';
import test from 'node:test';

const { createAutoShutdown } = await import('./auto-shutdown.js');

const job = (id, state) => ({ id, state });
const look = (schedule, jobs, seconds, enabled = true) => schedule.update({ enabled, jobs, seconds });

test('turning it on with the console idle, or with old finished downloads, never shuts it down', () => {
  const schedule = createAutoShutdown({ grace: 60 });
  assert.equal(look(schedule, [job('old', 'extracted')], 0).phase, 'waiting');
  assert.equal(look(schedule, [job('old', 'extracted')], 1000).phase, 'waiting');
  assert.equal(look(schedule, [job('old', 'extracted')], 5000).phase, 'waiting');
  assert.equal(look(createAutoShutdown({ grace: 60 }), [], 0).phase, 'waiting');
});

test('a download that finishes after it was armed starts the countdown, then fires once', () => {
  const schedule = createAutoShutdown({ grace: 60 });
  assert.equal(look(schedule, [job('a', 'downloading')], 0).phase, 'waiting');
  assert.deepEqual(look(schedule, [job('a', 'extracted')], 10), { phase: 'countdown', secondsLeft: 60 });
  assert.deepEqual(look(schedule, [job('a', 'extracted')], 40), { phase: 'countdown', secondsLeft: 30 });
  assert.equal(look(schedule, [job('a', 'extracted')], 70).phase, 'fire');
  // Fired: not again until something else finishes.
  assert.equal(look(schedule, [job('a', 'extracted')], 75).phase, 'waiting');
});

test('more work, a paused download or one waiting for the player holds the countdown off', () => {
  for (const state of ['queued', 'downloading', 'extracting', 'paused', 'awaiting-browser']) {
    const schedule = createAutoShutdown({ grace: 60 });
    look(schedule, [job('a', 'downloading')], 0);
    assert.equal(look(schedule, [job('a', 'extracted'), job('b', state)], 10).phase, 'waiting', state);
  }
  // A failed download is not the player's to finish: it does not hold the console on.
  const schedule = createAutoShutdown({ grace: 60 });
  look(schedule, [job('a', 'downloading')], 0);
  assert.equal(look(schedule, [job('a', 'extracted'), job('f', 'failed')], 10).phase, 'countdown');
});

test('new work during the countdown cancels it, and it starts over when that finishes', () => {
  const schedule = createAutoShutdown({ grace: 60 });
  look(schedule, [job('a', 'downloading')], 0);
  assert.equal(look(schedule, [job('a', 'extracted')], 10).secondsLeft, 60);
  assert.equal(look(schedule, [job('a', 'extracted'), job('b', 'queued')], 30).phase, 'waiting');
  assert.deepEqual(look(schedule, [job('a', 'extracted'), job('b', 'extracted')], 100), { phase: 'countdown', secondsLeft: 60 });
});

test('the player cancelling stops it until another download finishes', () => {
  const schedule = createAutoShutdown({ grace: 60 });
  look(schedule, [job('a', 'downloading')], 0);
  assert.equal(look(schedule, [job('a', 'extracted')], 10).phase, 'countdown');
  schedule.cancel([job('a', 'extracted')]);
  assert.equal(look(schedule, [job('a', 'extracted')], 20).phase, 'waiting');
  assert.equal(look(schedule, [job('a', 'extracted'), job('b', 'downloading')], 30).phase, 'waiting');
  assert.equal(look(schedule, [job('a', 'extracted'), job('b', 'extracted')], 40).phase, 'countdown');
});

test('turning the setting off forgets everything', () => {
  const schedule = createAutoShutdown({ grace: 60 });
  look(schedule, [job('a', 'downloading')], 0);
  assert.equal(look(schedule, [job('a', 'extracted')], 10).phase, 'countdown');
  assert.equal(look(schedule, [job('a', 'extracted')], 20, false).phase, 'off');
  // Turned on again with that download already finished: it is old now.
  assert.equal(look(schedule, [job('a', 'extracted')], 30).phase, 'waiting');
});
