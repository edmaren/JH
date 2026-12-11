import { useEffect, useState } from 'react';
import { loadList, saveList } from './saved.js';

  // Whether an archive (RAR, ZIP, 7z) stays on disk once it has been extracted. Off by default: a game
  // archive is as big as the game's download. While it is on, a finished download can be extracted again
  // from the Downloads page without fetching it again. Kept in settings.json beside the other choices
  // as keepArchives, only while it is on.
  var SETTINGS = "settings.json";
  var keep = loadList(SETTINGS, "settings").keepArchives === true;
  var listeners = /* @__PURE__ */ new Set();
  var keepsArchives = () => keep;
  function setKeepArchives(on) {
    keep = on === true;
    const { keepArchives: _old, ...settings } = loadList(SETTINGS, "settings");
    saveList(SETTINGS, "settings", keep ? { ...settings, keepArchives: true } : settings);
    for (const listener of listeners) listener(keep);
  }
  function useKeepArchives() {
    const [on, setOn] = (0, useState)(keep);
    (0, useEffect)(() => {
      listeners.add(setOn);
      return () => {
        listeners.delete(setOn);
      };
    }, []);
    return on;
  }

export { keepsArchives, setKeepArchives, useKeepArchives };
