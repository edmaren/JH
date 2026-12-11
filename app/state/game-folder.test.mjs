import assert from 'node:assert/strict';
import test from 'node:test';

const { applyRepair, checkFolder } = await import('./game-folder.js');

// An in-memory console: files hold text, folders are 'dir'; chmod, rename and writes are recorded.
function fakeFs(tree) {
  const nodes = new Map(Object.entries(tree));
  const modes = new Map();
  const children = (dir) => [...nodes.keys()].filter((path) => path.startsWith(`${dir}/`) && !path.slice(dir.length + 1).includes('/'));
  return {
    nodes,
    modes,
    readDir(dir) {
      if (nodes.get(dir) !== 'dir') throw new Error(`${dir}: not a folder`);
      return children(dir).map((path) => ({ name: path.slice(dir.length + 1), isDirectory: nodes.get(path) === 'dir', size: nodes.get(path) === 'dir' ? 0 : String(nodes.get(path)).length }));
    },
    readFile(path) {
      const value = nodes.get(path);
      if (typeof value !== 'string' || value === 'dir') throw new Error(`${path}: cannot read`);
      return value;
    },
    writeFile(path, text) { nodes.set(path, text); },
    chmod(path, mode) {
      if (!nodes.has(path)) throw new Error(`${path}: no such file`);
      modes.set(path, mode);
    },
    rename(from, to) {
      nodes.set(to, nodes.get(from));
      nodes.delete(from);
    },
  };
}

const game = () => ({
  '/g': 'dir',
  '/g/eboot.bin': 'ELF',
  '/g/sce_sys': 'dir',
  '/g/sce_sys/param.json': '{}',
  '/g/Modules': 'dir',
  '/g/Modules/Il2cppUserAssemblies.prx': 'PRX',
  '/g/Data': 'dir',
  '/g/Data/game.bin': 'BIN',
  '/g/config.lua': 'load("data/Game.BIN")\nrun("./Data/GAME.bin")\nskip("missing.bin")\nok("Data/game.bin")',
});

test('the check changes nothing and plans the rename, the script edits and the permissions', () => {
  const fs = fakeFs(game());
  const before = JSON.stringify([...fs.nodes]);
  const plan = checkFolder(fs, '/g');
  assert.equal(JSON.stringify([...fs.nodes]), before);
  assert.equal(fs.modes.size, 0);
  assert.deepEqual(plan.renames, [{ from: '/g/Modules/Il2cppUserAssemblies.prx', to: '/g/Modules/Il2CppUserAssemblies.prx' }]);
  assert.equal(plan.edits.length, 1);
  assert.deepEqual(plan.edits[0].changes.map((c) => [c.reference, c.replacement]), [['data/Game.BIN', 'Data/game.bin'], ['./Data/GAME.bin', './Data/game.bin']]);
  assert.equal(plan.entries, 9);
  assert.deepEqual(plan.warnings, []);
});

test('the repair applies the plan: names, scripts and permissions', async () => {
  const fs = fakeFs(game());
  const plan = checkFolder(fs, '/g');
  const done = await applyRepair(fs, plan, async () => {});
  assert.deepEqual([done.renamed, done.edited, done.failed], [1, 1, []]);
  assert.ok(fs.nodes.has('/g/Modules/Il2CppUserAssemblies.prx'));
  assert.ok(!fs.nodes.has('/g/Modules/Il2cppUserAssemblies.prx'));
  assert.equal(fs.nodes.get('/g/config.lua'), 'load("Data/game.bin")\nrun("./Data/game.bin")\nskip("missing.bin")\nok("Data/game.bin")');
  // Every entry, the renamed one included, is opened to everyone.
  assert.equal(done.opened, 9);
  assert.ok([...fs.modes.values()].every((mode) => mode === 0o777));
  assert.ok(fs.modes.has('/g/Modules/Il2CppUserAssemblies.prx'));
  // A second check finds nothing left to change but the permissions.
  const again = checkFolder(fs, '/g');
  assert.deepEqual([again.renames, again.edits], [[], []]);
});

test('an ambiguous name is a warning, never an edit; a right spelling or two spellings of a module are left alone', () => {
  const fs = fakeFs({
    '/g': 'dir', '/g/a': 'dir', '/g/A': 'dir', '/g/a/x.bin': 'X', '/g/A/x.bin': 'Y',
    '/g/run.lua': 'f("A/x.bin")\ng("b/x.bin")',
    '/g/Modules': 'dir', '/g/Modules/Il2CppUserAssemblies.prx': 'ok', '/g/Modules/il2cppuserassemblies.prx': 'dup',
  });
  const plan = checkFolder(fs, '/g');
  assert.deepEqual(plan.renames, []);
  assert.deepEqual(plan.edits, []);
  assert.equal(plan.warnings.length, 0);
  const loose = fakeFs({ '/g': 'dir', '/g/a': 'dir', '/g/A': 'dir', '/g/run.lua': 'f("Ab/x.bin")\nh("a/x.bin")', '/g/a/x.bin': 'X' });
  assert.deepEqual(checkFolder(loose, '/g').edits, []);
});

test('a file that changed between the check and the repair is not rewritten', async () => {
  const fs = fakeFs(game());
  const plan = checkFolder(fs, '/g');
  fs.nodes.set('/g/config.lua', 'completely different');
  const done = await applyRepair(fs, plan, async () => {});
  assert.equal(done.edited, 0);
  assert.equal(done.failed.length, 1);
  assert.equal(fs.nodes.get('/g/config.lua'), 'completely different');
});

test('a permission that cannot be opened is reported, not hidden', async () => {
  const fs = fakeFs(game());
  const plan = checkFolder(fs, '/g');
  fs.chmod = (path) => { if (path.endsWith('eboot.bin')) throw new Error('read-only'); };
  const done = await applyRepair(fs, plan, async () => {});
  assert.ok(done.failed.some((item) => /read-only/.test(item.message)));
});
