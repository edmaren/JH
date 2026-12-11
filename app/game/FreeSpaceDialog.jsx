// Free up space: what the drive could give back so the download fits (state/free-space.js). The store's own
// leftovers (installed PKGs, archives kept after extracting) come ticked, the finished games unticked. The
// player confirms; each item is deleted the way Files and Downloads delete it, and the page's button turns
// into Download by itself once the drive has room (it reads the free space every few seconds).

import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { useEffect, useMemo, useState } from 'react';
import { installedTitles } from '../files/useFiles.js';
import { scanDrive } from '../files/scan.js';
import { useT } from '../i18n/index.js';
import { downloadQueue, driveName, freeBytes } from '../state/downloads.js';
import { freeUp, spaceCandidates } from '../state/free-space.js';
import { useNavActions } from '../state/nav.jsx';
import { formatBytes } from '../state/size.js';
import { FocusRing } from '../ui/FocusRing.jsx';
import { Icon } from '../ui/Icon.jsx';
import { SideSheet } from '../ui/SideSheet.jsx';
import { colors } from '../ui/colors.js';
import { FileSystem, Text, View } from '@ps5-react/core';

  var TEXT = { fontFamily: "Inter-Regular" };
  var sizeOf = (path) => {
    try {
      return FileSystem.stat(path)?.size ?? 0;
    } catch {
      return 0;
    }
  };
  function Row({ item, on, kindLabel, onPress }) {
    return /* @__PURE__ */ (0, jsxs)(View, { focusKey: `space:${item.id}`, onPress, style: (state) => [{ position: "relative", minHeight: 84, flexDirection: "row", alignItems: "center", gap: 18, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12 }, state.focused ? { backgroundColor: "#1b1f29" } : null], children: [
      /* @__PURE__ */ (0, jsx)(FocusRing, {}),
      /* @__PURE__ */ (0, jsx)(View, { style: { width: 30, height: 30, alignItems: "center", justifyContent: "center", borderRadius: 7, borderWidth: 2, borderColor: on ? colors.fg : colors.subtle }, children: on ? /* @__PURE__ */ (0, jsx)(Icon, { name: "check", size: 18, color: colors.fg }) : null }),
      /* @__PURE__ */ (0, jsxs)(View, { style: { flex: 1, gap: 3 }, children: [
        /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 430, fontSize: 23, fontWeight: 600, color: "#eeeeee", numberOfLines: 2, ellipsizeMode: "tail", lineHeight: 30 }, children: item.title }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 430, fontSize: 20, color: colors.muted, numberOfLines: 2, ellipsizeMode: "tail", lineHeight: 28 }, children: kindLabel })
      ] }),
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 110, fontSize: 21, textAlign: "end", color: colors.muted }, children: formatBytes(item.size) })
    ] });
  }
  function FreeSpaceDialog({ game, root, need, onClose }) {
    const t2 = useT();
    const { focusLater } = useNavActions();
    const items = useMemo(() => spaceCandidates({
      root,
      files: scanDrive(FileSystem, root).map((file) => ({ ...file, game: null })),
      jobs: downloadQueue().snapshot(),
      installed: installedTitles(),
      sizeOf
    }), [root]);
    const [chosen, setChosen] = useState(() => new Set(items.filter((item) => item.ticked).map((item) => item.id)));
    const [running, setRunning] = useState(null);
    const [result, setResult] = useState(null);
    const free = freeBytes(root) ?? 0;
    const missing = Math.max(0, need - free);
    const selected = items.filter((item) => chosen.has(item.id));
    const total = selected.reduce((sum, item) => sum + item.size, 0);
    useEffect(() => {
      focusLater(items.length ? `space:${items[0].id}` : "space:close");
    }, []);
    const toggle = (id) => setChosen((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    const go = async () => {
      if (running || !selected.length) return;
      const queue = downloadQueue();
      setRunning({ index: 0, count: selected.length });
      const outcome = await freeUp(selected, {
        removePaths: async (paths) => {
          for (const path of paths) if (FileSystem.exists(path)) await FileSystem.removeAsync(path);
        },
        dropArchive: (id) => queue.dropKeptArchive(id),
        deleteGame: (id) => queue.deleteFromDisk(id),
        onProgress: ({ index, count }) => setRunning({ index, count })
      });
      console.log(`[free-space] freed ${outcome.freed} bytes, ${outcome.failed.length} failed`);
      for (const { item, message } of outcome.failed) console.log(`[free-space] ${item.id}: ${message}`);
      setRunning(null);
      if (!outcome.failed.length) {
        onClose();
        return;
      }
      setResult(outcome);
    };
    const kindLabel = (item) => t2(`space.kind.${item.kind}`);
    return /* @__PURE__ */ (0, jsx)(SideSheet, { title: t2("space.title"), subtitle: game.title, onClose, children: /* @__PURE__ */ (0, jsxs)(View, { style: { gap: 24, padding: 9, paddingBottom: 48 }, children: [
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 684, fontSize: 21, color: colors.muted, lineHeight: 30 }, children: t2("space.need", { size: formatBytes(missing), drive: driveName(root) }) }),
      items.length ? /* @__PURE__ */ (0, jsx)(View, { style: { gap: 6 }, children: items.map((item) => /* @__PURE__ */ (0, jsx)(Row, { item, on: chosen.has(item.id), kindLabel: kindLabel(item), onPress: () => toggle(item.id) }, item.id)) }) : /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 684, fontSize: 22, color: "#eeeeee", lineHeight: 32 }, children: t2("space.nothing") }),
      result ? /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 684, fontSize: 20, color: colors.warn, lineHeight: 30 }, children: t2("space.failed", { count: result.failed.length, message: result.failed[0].message }) }) : null,
      /* @__PURE__ */ (0, jsxs)(View, { focusKey: "space:go", onPress: go, style: (state) => [{ position: "relative", height: 72, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: selected.length ? colors.accent : colors.surface2, opacity: selected.length || running ? 1 : 0.5 }, state.focused ? { backgroundColor: selected.length ? colors.accent : colors.surface3 } : null], children: [
        /* @__PURE__ */ (0, jsx)(FocusRing, {}),
        /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, fontSize: 23, fontWeight: 600, color: "#0b0e14" }, children: running ? t2("space.working", { index: running.index + 1, count: running.count }) : t2("space.go", { size: formatBytes(total) }) })
      ] }),
      /* @__PURE__ */ (0, jsxs)(View, { focusKey: "space:close", onPress: onClose, style: (state) => [{ position: "relative", height: 60, alignItems: "center", justifyContent: "center", borderRadius: 12 }, state.focused ? { backgroundColor: "#1b1f29" } : null], children: [
        /* @__PURE__ */ (0, jsx)(FocusRing, {}),
        /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, fontSize: 21, color: colors.muted }, children: t2("space.close") })
      ] })
    ] }) });
  }

export { FreeSpaceDialog };
