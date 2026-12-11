// What a drive could give back to make room for a download, and doing it. Three kinds, all the store's own:
//   package  a PKG the console has already installed, still on the drive (ticked)
//   archive  an RAR/ZIP kept after extracting, for Re-extract (ticked)
//   game     a finished download's game, in a folder or an image the console mounts (listed, not ticked)
// Nothing here touches saves, and a game installed from a package is not offered: only the console removes that.
// Each item goes through the code that deletes it elsewhere (Files, the queue), so a game is let go of by
// ShadowMount before its files are removed.

import { deletionTargets, isPackage } from '../files/scan.js';

  var FINISHED = ["downloaded", "file-downloaded", "installer-required", "installed", "extraction-required", "extracted"];
  var KINDS_FIRST = { package: 0, archive: 0, game: 1 };
  // files: scanDrive(root); jobs: the queue's snapshot; installed: the title IDs the console has installed;
  // sizeOf(path): bytes on disk, 0 when it is gone.
  function spaceCandidates({ root, files, jobs, installed, sizeOf }) {
    const items = [];
    for (const file of files) {
      if (file.kind !== "packages" || file.isDirectory || !isPackage(file.name) || !file.titleId || !installed.has(file.titleId)) continue;
      items.push({ id: `package:${file.path}`, kind: "package", title: file.game?.title ?? file.name, size: file.size, ticked: true, paths: deletionTargets(file) });
    }
    for (const job of jobs) {
      if (job.root !== root) continue;
      if (job.keptArchive?.length && ["downloaded", "extracted"].includes(job.state)) {
        const size = job.keptArchive.reduce((sum, path) => sum + (sizeOf(path) || 0), 0);
        if (size > 0) items.push({ id: `archive:${job.id}`, kind: "archive", title: job.title, size, ticked: true, jobId: job.id });
      }
      if (FINISHED.includes(job.state) && job.artifact?.nextAction === "shadowmount" && job.total > 0) {
        items.push({ id: `game:${job.id}`, kind: "game", title: job.title, size: job.total, ticked: false, jobId: job.id });
      }
    }
    return items.sort((a, b) => KINDS_FIRST[a.kind] - KINDS_FIRST[b.kind] || b.size - a.size || a.title.localeCompare(b.title));
  }
  // The items are deleted one at a time, in order; one that fails is reported and the rest go on.
  async function freeUp(items, { removePaths, dropArchive, deleteGame, onProgress = () => {} }) {
    let freed = 0;
    const failed = [];
    for (const [index, item] of items.entries()) {
      onProgress({ item, index, count: items.length, freed });
      try {
        if (item.kind === "package") await removePaths(item.paths);
        else if (item.kind === "archive") await dropArchive(item.jobId);
        else await deleteGame(item.jobId);
        freed += item.size;
      } catch (error) {
        failed.push({ item, message: error?.message ?? String(error) });
      }
    }
    return { freed, failed };
  }

export { freeUp, spaceCandidates };
