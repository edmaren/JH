// ../pub-game-store/native/game/useFreeSpace.js
// reconstructed from the esbuild bundle in eboot.bin

import { useEffect, useRef, useState } from 'react';
import { freeBytes } from '../state/downloads.js';

  var EVERY_MS = 3e3;
  function useFreeSpace(roots, status, watching) {
    const [snapshot, setSnapshot] = (0, useState)(() => ({ roots, free: roots.map(freeBytes) }));
    const mounted = (0, useRef)(false);
    (0, useEffect)(() => {
      const read = () => setSnapshot((previous) => {
        const next = roots.map(freeBytes);
        return roots === previous.roots && next.every((value, i) => value === previous.free[i])
          ? previous
          : { roots, free: next };
      });
      if (!mounted.current) mounted.current = true;
      else read();
      if (!watching) return void 0;
      const id = setInterval(read, EVERY_MS);
      return () => clearInterval(id);
    }, [roots, status, watching]);
    return snapshot.roots === roots ? snapshot.free : roots.map(freeBytes);
  }

export { useFreeSpace };
