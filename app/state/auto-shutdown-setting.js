import { useEffect, useState } from 'react';
import { loadList, saveList } from './saved.js';

  // Whether the console is turned off once the downloads are done (state/auto-shutdown.js). Off by default.
  // Kept in settings.json beside the other choices as autoShutdown, only while it is on.
  var SETTINGS = "settings.json";
  var on = loadList(SETTINGS, "settings").autoShutdown === true;
  var listeners = /* @__PURE__ */ new Set();
  var autoShutdownOn = () => on;
  function setAutoShutdown(value) {
    on = value === true;
    const { autoShutdown: _old, ...settings } = loadList(SETTINGS, "settings");
    saveList(SETTINGS, "settings", on ? { ...settings, autoShutdown: true } : settings);
    for (const listener of listeners) listener(on);
  }
  function useAutoShutdown() {
    const [value, setValue] = (0, useState)(on);
    (0, useEffect)(() => {
      listeners.add(setValue);
      return () => {
        listeners.delete(setValue);
      };
    }, []);
    return value;
  }

export { autoShutdownOn, setAutoShutdown, useAutoShutdown };
