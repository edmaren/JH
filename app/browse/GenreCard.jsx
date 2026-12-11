// ../pub-game-store/native/browse/GenreCard.jsx
// reconstructed from the esbuild bundle in eboot.bin

import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { memo } from 'react';
import { GENRE_ART } from './genre-art.js';
import { genreLabel } from '../state/catalog.js';
import { FocusFrame } from '../ui/FocusRing.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Shine } from '../ui/Shine.jsx';
import { colors } from '../ui/colors.js';
import { EASE_OUT } from '../ui/ease.js';
import { Image, Text, View, motion, useIsFocused } from '@ps5-react/core';

  var spread = { type: "tween", duration: 0.3, ease: EASE_OUT };
  // The sprite is drawn at the size it was baked at, centred in the space the covers take.
  var art = { position: "absolute", left: 78, top: 36, width: 144, height: 144 };
  var GenreCard = (0, memo)(function GenreCard2({ genre, index, active: active2, onToggle, onReach }) {
    return /* @__PURE__ */ (0, jsxs)(
      motion.View,
      {
        focusKey: `genre:${genre}`,
        onFocus: () => onReach?.(index),
        onPress: () => onToggle(genre),
        selected: active2,
        whileFocus: { y: -6 },
        transition: spread,
        style: (_state) => [{ width: 300, borderRadius: 18, backgroundColor: "#14161d", paddingHorizontal: 24, paddingBottom: 24, paddingTop: 216 }, active2 ? { backgroundColor: "#1b1f29" } : null, _state.focused ? { backgroundColor: "#1b1f29" } : null],
        children: [
          GENRE_ART[genre] ? /* @__PURE__ */ (0, jsx)(Image, { source: GENRE_ART[genre], resizeMode: "contain", style: art }) : null,
          active2 && /* @__PURE__ */ (0, jsx)(View, { style: { position: "absolute", right: 18, top: 18, zIndex: 20, width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 14999, backgroundColor: "#4da3f5" }, children: /* @__PURE__ */ (0, jsx)(Icon, { name: "check", size: 14, strokeWidth: 3, color: colors.accentFg }) }),
          /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 24, color: "#eeeeee", lineHeight: 36 }, children: genreLabel(genre) }),
          /* @__PURE__ */ (0, jsx)(Shine, { width: 200, round: "xl" }),
          /* @__PURE__ */ (0, jsx)(FocusFrame, { round: "xl" })
        ]
      }
    );
  });

export { GenreCard };
