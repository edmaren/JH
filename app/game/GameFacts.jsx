// ../pub-game-store/native/game/GameFacts.jsx
// reconstructed from the esbuild bundle in eboot.bin
// MODIFIED: the fact labels stay in English; Title ID and the minimum firmware are added.

import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { formatDetail, inferFormat, preferredRelease, requiredFirmware } from './sources.js';
import { useT } from '../i18n/index.js';
import en from '../i18n/locales/en.json';
import { formatBytes, formatSize } from '../state/size.js';
import { PlatformBadge } from '../ui/PlatformBadge.jsx';
import { Text, View } from '@ps5-react/core';

  // A label gets 144 px beside its 264 px value, and every translation but English runs longer
  // (“Dimensione del download” is 253 px), pushing the value out of the panel. The labels stay
  // in English, the shortest; the title and the values (dates, sizes) follow the language.
  var label = (key) => en[key];
  function GameFacts({ game }) {
    const t2 = useT();
    const releases = game.releases || [];
    const preferred = releases[preferredRelease(releases)];
    const bytes = preferred?.sizeBytes;
    // The firmware the recommended source needs (issue #13); shown only where its label names one.
    const firmware = preferred ? requiredFirmware(preferred) : null;
    const size = bytes ? [label("game.facts.downloadSize"), formatBytes(bytes)] : [label("game.facts.installSize"), game.sizeGb ? formatSize(game.sizeGb) : "\u2014"];
    const platform = /* @__PURE__ */ (0, jsx)(PlatformBadge, { platforms: game.platforms });
    const rows = [
      [label("game.facts.platform"), platform],
      [label("game.facts.titleId"), game.titleId],
      [label("game.facts.releaseDate"), game.year ? String(game.year) : "\u2014"],
      firmware === null ? null : [label("game.facts.firmware"), `${firmware}.xx`],
      preferred ? [label("game.facts.format"), formatDetail(inferFormat(preferred))] : null,
      size
    ].filter(Boolean);
    return /* @__PURE__ */ (0, jsxs)(View, { style: { width: 432 }, children: [
      /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 30, fontWeight: 600, color: "#eeeeee", lineHeight: 42, letterSpacing: -0.75 }, children: t2("game.details") }),
      /* @__PURE__ */ (0, jsx)(View, { style: { marginTop: 24, borderBottomWidth: 1, borderColor: "#4da3f533" }, children: rows.map(
        ([label, value]) => /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", justifyContent: "space-between", gap: 24, borderTopWidth: 1, borderColor: "#4da3f533", paddingVertical: 18 }, children: [
          /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 21, color: "#667084", lineHeight: 30 }, children: label }),
          typeof value === "string" ? /* @__PURE__ */ (0, jsx)(Text, { style: { width: 264, fontFamily: "Inter-Regular", fontSize: 21, color: "#eeeeee", textAlign: "end", numberOfLines: 1, ellipsizeMode: "tail", lineHeight: 30 }, children: value }) : value
        ] }, label)
      ) })
    ] });
  }

export { GameFacts };
