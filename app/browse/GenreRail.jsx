// ../pub-game-store/native/browse/GenreRail.jsx
// reconstructed from the esbuild bundle in eboot.bin

import { jsx, jsxs } from 'react/jsx-runtime';
import { useState } from 'react';
import { GenreCard } from './GenreCard.jsx';
import { GENRE_ART } from './genre-art.js';
import { RowCard, useRowWindow } from './near.js';
import { useT } from '../i18n/index.js';
import { genres } from '../state/catalog.js';
import { useStoreActions, useStoreState } from '../state/store.jsx';
import { SectionHeader } from '../ui/SectionHeader.jsx';
import { FocusScope, ScrollView, View } from '@ps5-react/core';

  // The genres of the site's sidebar, each with its illustration (genre-art.js).
  var RAIL = genres.map((genre) => ({ genre }));
  function GenreRail() {
    const t2 = useT();
    const { filters } = useStoreState();
    const { toggleFilter } = useStoreActions();
    const [toggleGenre] = (0, useState)(() => (genre) => toggleFilter("genre", genre));
    // Three covers a card: the cards far from where focus rests let theirs go.
    const row = useRowWindow();
    return /* @__PURE__ */ (0, jsxs)(View, { scrollAnchor: true, children: [
      /* @__PURE__ */ (0, jsx)(SectionHeader, { title: t2("browse.popularGenres") }),
      /* @__PURE__ */ (0, jsxs)(View, { style: { position: "relative", marginHorizontal: -9, marginVertical: -30 }, children: [
        // A row scope, like GameRail: Left and Right stop at the rail's ends.
        /* @__PURE__ */ (0, jsx)(FocusScope, { row: true, children: /* @__PURE__ */ (0, jsx)(ScrollView, { style: [{ flexDirection: "row", gap: 18, paddingHorizontal: 9, paddingVertical: 30 }, { direction: "ltr" }], children: RAIL.map(
          ({ genre }, index) => /* @__PURE__ */ (0, jsx)(RowCard, { far: row.far(index), children: /* @__PURE__ */ (0, jsx)(
            GenreCard,
            {
              genre,
              index,
              active: filters.genre.includes(genre),
              onToggle: toggleGenre,
              onReach: row.reached
            }
          ) }, genre)
        ) }) }),
        /* @__PURE__ */ (0, jsx)(View, { style: { position: "absolute", top: 0, bottom: 0, right: 0, width: 96, backgroundGradient: { type: "linear", to: "right", stops: [{ color: "transparent", offset: 0 }, { color: "#0c0e13", offset: 1 }] } } })
      ] })
    ] });
  }

export { GenreRail };
