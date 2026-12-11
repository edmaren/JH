// "Recently added": the newest games of javierhelicon.com (state/catalog.js newestGames), so a player sees
// the library grow. Its title opens the library sorted the same way; with none yet, the row is not shown.

import { jsx } from 'react/jsx-runtime';
import { memo, useMemo, useState } from 'react';
import { GameRail } from './GameRail.jsx';
import { useT } from '../i18n/index.js';
import { NO_FILTERS, newestGames } from '../state/catalog.js';
import { useNavActions } from '../state/nav.jsx';
import { useStoreActions, useStoreState } from '../state/store.jsx';
import { GameCard } from '../ui/GameCard.jsx';
import { ART_AHEAD, FIRST_ART } from './GameRail.jsx';
import { RowCard, useRowWindow, useSectionShown } from './near.js';

  var WIDTH = 152;
  var COUNT = 25;
  var AddedRail = (0, memo)(function AddedRail2() {
    const t2 = useT();
    // The site's newest games with a cover, drawn again whenever the catalog adds some.
    const { feedTick } = useStoreState();
    const ADDED = useMemo(() => newestGames(COUNT), [feedTick]);
    const { openGame, focusLater } = useNavActions();
    const { setFilters, setQuery, setSort } = useStoreActions();
    // Covers load only up to a few cards past the furthest one reached, as in the other rows.
    const [reach, setReach] = (0, useState)(FIRST_ART);
    const row = useRowWindow();
    useSectionShown(ADDED.length > 0);
    if (!ADDED.length) return null;
    const seeAll = () => {
      setFilters(NO_FILTERS);
      setQuery("");
      setSort("newest");
      focusLater("catalog:sort");
    };
    return /* @__PURE__ */ (0, jsx)(GameRail, { title: t2("browse.recentlyAdded"), onSeeAll: seeAll, seeAllKey: "added:all", children: ADDED.map((game, index) => {
      const key = `added:${game.id}`;
      return /* @__PURE__ */ (0, jsx)(RowCard, { far: row.far(index), children: /* @__PURE__ */ (0, jsx)(
        GameCard,
        {
          game,
          width: WIDTH,
          detailed: true,
          focusKey: key,
          rowEnd: index === ADDED.length - 1,
          deferArt: index >= reach,
          onFocus: () => {
            setReach((count) => Math.max(count, index + ART_AHEAD));
            row.reached(index);
          },
          onPress: () => openGame(game.id, key)
        }
      ) }, game.id);
    }) });
  });

export { AddedRail };
