// Checking and repairing a game folder on the console's /data, the way a player would do it by hand after the
// folder came from a dump or a copy: permissions the console can launch it with, a Unity module spelled the way
// the eboot asks for it, and file names written in a script in another letter case than the file on disk.
// The check changes nothing and returns a plan; the repair applies exactly that plan, so what the player
// confirmed is what happens. The same ideas as Orbit Store's "Verify & Repair" (GPL-3.0-or-later), written for
// this app: permissions are opened to 0777 (the extractor's own choice) and only unambiguous matches are fixed.

  // Unity (IL2CPP) games open "<app>/Modules/Il2CppUserAssemblies.prx"; some dumps ship "Il2cppUserAssemblies.prx".
  // Windows, exFAT and packages ignore letter case, a folder on /data does not, and the game jumps to address 0
  // a second after it starts (SIGSEGV, RIP 0x0). Only in a folder called Modules, and only when exactly one file
  // has that name in another case.
  var MODULE_SPELLINGS = ["Il2CppUserAssemblies.prx"];
  // Scripts that name files of the game; small text only.
  var SCRIPT = /\.(?:lua|json|ini|cfg|txt|xml|js)$/i;
  var REFERENCE = /\.(?:bin|prx|sprx|elf|self|lua|iso|cue)$/i;
  var SCRIPT_BYTES = 512 * 1024;
  var SCRIPT_LIMIT = 400;
  var ENTRY_LIMIT = 100000;
  var DEPTH = 24;
  var yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));
  var join = (dir, name) => `${dir}/${name}`;
  // Every file and folder under root, in a stable order (so the plan is the same twice), with how deep it is.
  function walk(fs, root) {
    const entries = [];
    let incomplete = false;
    const visit = (dir, depth) => {
      let listing;
      try {
        listing = fs.readDir(dir);
      } catch {
        return;
      }
      listing.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      for (const entry of listing) {
        if (entries.length >= ENTRY_LIMIT) {
          incomplete = true;
          return;
        }
        const path = join(dir, entry.name);
        entries.push({ path, dir, name: entry.name, isDirectory: entry.isDirectory, size: entry.size || 0 });
        if (entry.isDirectory && depth < DEPTH) visit(path, depth + 1);
      }
    };
    visit(root, 0);
    return { entries, incomplete };
  }
  // The renames that give the known modules their right spelling.
  function moduleRenames(entries) {
    const byDir = /* @__PURE__ */ new Map();
    for (const entry of entries) {
      if (entry.isDirectory || !/^modules$/i.test(entry.dir.slice(entry.dir.lastIndexOf("/") + 1))) continue;
      if (!byDir.has(entry.dir)) byDir.set(entry.dir, []);
      byDir.get(entry.dir).push(entry);
    }
    const renames = [];
    for (const [dir, files] of byDir) {
      for (const want of MODULE_SPELLINGS) {
        const same = files.filter((file) => file.name.toLowerCase() === want.toLowerCase());
        if (same.length === 1 && same[0].name !== want) renames.push({ from: same[0].path, to: join(dir, want) });
      }
    }
    return renames;
  }
  // Resolves "a/B/c.bin" against the listing: the real path when exactly one name matches in each step ignoring
  // case, "ambiguous" when several do, null when nothing does.
  function resolveReference(index, root, relative) {
    let dir = root;
    const parts = relative.split("/").filter((part) => part && part !== ".");
    for (const [i, part] of parts.entries()) {
      const names = index.get(dir);
      if (!names) return null;
      let exact = names.has(part) ? part : null;
      const loose = [...names.keys()].filter((name) => name.toLowerCase() === part.toLowerCase());
      if (!exact) {
        if (loose.length > 1) return "ambiguous";
        if (loose.length === 0) return null;
        exact = loose[0];
      }
      parts[i] = exact;
      dir = join(dir, exact);
      if (i < parts.length - 1 && !names.get(exact)) return null;
    }
    return parts.join("/");
  }
  // A quoted file name in a script ("data/Game.BIN"), outside comments being a concern: a name that does not
  // match a file at all is left alone, and so is a match that is already exact.
  function referenceEdits(fs, entries, root) {
    const index = /* @__PURE__ */ new Map();
    index.set(root, /* @__PURE__ */ new Map());
    for (const entry of entries) {
      if (!index.has(entry.dir)) index.set(entry.dir, /* @__PURE__ */ new Map());
      index.get(entry.dir).set(entry.name, entry.isDirectory);
      if (entry.isDirectory && !index.has(entry.path)) index.set(entry.path, /* @__PURE__ */ new Map());
    }
    const edits = [];
    const warnings = [];
    let scripts = 0;
    for (const entry of entries) {
      if (entry.isDirectory || !SCRIPT.test(entry.name) || entry.size > SCRIPT_BYTES) continue;
      if (++scripts > SCRIPT_LIMIT) break;
      let text;
      try {
        text = fs.readFile(entry.path);
      } catch {
        continue;
      }
      const found = [];
      for (const match of text.matchAll(/(["'])([^"'\n\\]{1,300})\1/g)) {
        const reference = match[2];
        if (!REFERENCE.test(reference)) continue;
        const plain = reference.startsWith("./") ? reference.slice(2) : reference;
        if (plain.startsWith("/") || plain.split("/").includes("..")) continue;
        // Relative to the game folder, or to the folder of the script that names it.
        const own = resolveReference(index, root, plain);
        const local = resolveReference(index, entry.dir, plain);
        const chosen = typeof own === "string" && own !== "ambiguous" ? { base: root, real: own } : typeof local === "string" && local !== "ambiguous" ? { base: entry.dir, real: local } : null;
        if (!chosen) {
          if (own === "ambiguous" || local === "ambiguous") warnings.push({ path: entry.path, reference, reason: "ambiguous" });
          continue;
        }
        const replacement = (reference.startsWith("./") ? "./" : "") + chosen.real;
        if (replacement !== reference) found.push({ index: match.index + 1, length: reference.length, reference, replacement });
      }
      if (found.length) edits.push({ path: entry.path, changes: found });
    }
    return { edits, warnings };
  }
  // The plan: nothing is changed. entries counts what the permission step will open.
  function checkFolder(fs, root) {
    const { entries, incomplete } = walk(fs, root);
    const renames = moduleRenames(entries);
    const { edits, warnings } = referenceEdits(fs, entries, root);
    return { root, entries: entries.length + 1, renames, edits, warnings, incomplete };
  }
  var hasWork = (plan) => plan.entries > 0;
  async function applyRepair(fs, plan, pause = yieldFrame) {
    const done = { opened: 0, renamed: 0, edited: 0, failed: [] };
    // Names and scripts first, then the permissions of what is left, so the new names are opened too.
    for (const { from, to } of plan.renames) {
      try {
        fs.rename(from, to);
        done.renamed++;
      } catch (error) {
        done.failed.push({ path: from, message: error.message });
      }
    }
    for (const { path, changes } of plan.edits) {
      try {
        let text = fs.readFile(path);
        // From the end, so an edit does not move the ones before it.
        for (const change of [...changes].sort((a, b) => b.index - a.index)) {
          if (text.slice(change.index, change.index + change.length) !== change.reference) throw new Error("the file changed since it was checked");
          text = text.slice(0, change.index) + change.replacement + text.slice(change.index + change.length);
        }
        // Written beside the file and renamed over it, so a script is never left half written.
        fs.writeFile(`${path}.fdlps-repair`, text, { sync: true });
        fs.rename(`${path}.fdlps-repair`, path);
        done.edited++;
      } catch (error) {
        done.failed.push({ path, message: error.message });
      }
    }
    let seen = 0;
    const open = async (dir) => {
      fs.chmod(dir, 511);
      done.opened++;
      for (const entry of fs.readDir(dir)) {
        if (++seen % 256 === 0) await pause();
        if (entry.isDirectory) await open(join(dir, entry.name));
        else {
          fs.chmod(join(dir, entry.name), 511);
          done.opened++;
        }
      }
    };
    try {
      await open(plan.root);
    } catch (error) {
      done.failed.push({ path: plan.root, message: error.message });
    }
    return done;
  }

export { MODULE_SPELLINGS, applyRepair, checkFolder, hasWork };
