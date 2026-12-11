// ../pub-game-store/native/index.jsx
// reconstructed from the esbuild bundle in eboot.bin

import { jsx, jsxs } from 'react/jsx-runtime';
import { useEffect } from 'react';
import { AppRegistry, FileSystem, FocusScope, ReleaseImages, View } from '@ps5-react/core';
import { BrowsePage } from './browse/BrowsePage.jsx';
import { DownloadsScreen } from './downloads/DownloadsScreen.jsx';
import { FilesScreen } from './files/FilesScreen.jsx';
import { ForgeScreen } from './forge/ForgeScreen.jsx';
import { GameScreen } from './game/index.jsx';
import { LocaleProvider, useLocale } from './i18n/index.js';
import { SearchScreen } from './search/index.jsx';
import { NO_FILTERS, getGame, runCatalog, subscribe, warmCovers } from './state/catalog.js';
import { cancellation } from './state/download-sources.js';
import { backgroundHold, backgroundRelease } from './state/net-turn.js';
import { forgeEngine } from './state/forge-live.js';
import { NavProvider, useIsImmersive, useNavActions, useNavState } from './state/nav.jsx';
import { StoreFreeze, StoreProvider, useStoreActions, useStoreState } from './state/store.jsx';
import { Sidebar } from './ui/Sidebar.jsx';
import { BAR_H } from './ui/tokens.js';
import { SettingsScreen } from './ui/SettingsScreen.jsx';
  import { Legend } from './ui/Legend.jsx';
  import { Bgm } from './ui/Bgm.jsx';
  import { UpdateDialog } from './ui/UpdateDialog.jsx';
import { ShutdownDialog } from './ui/ShutdownDialog.jsx';
  import { CatalogLoading } from './ui/CatalogLoading.jsx';
  import { useInterfaceHaptics } from './ui/haptics.js';
  import { useInterfaceSounds } from './ui/sounds.js';
  import { useShowLibrary } from './ui/useSections.js';
  import { VERSION } from './version.js';
  import { BUILD } from './build.js';

  function Screen({ screen: screen2 }) {
    const { openGame, pop } = useNavActions();
    // The store's state, its feed tick among it: a feed merged while a game page or the search
    // screen is on top redraws it here — the page's rows and ZSTD mark, the search's cards.
    useStoreState();
    // "Browse games" on an empty Downloads opens the store front as Discover does, whatever section
    // (Favorites, Top rated) the store was left on.
    const showLibrary = useShowLibrary();
    const openCard = (game) => openGame(game.id, `card:${game.id}`);
    if (screen2.name === "game") return /* @__PURE__ */ (0, jsx)(GameScreen, { game: getGame(screen2.id), download: screen2.download, onBack: pop, onOpenGame: openCard });
    if (screen2.name === "downloads") return /* @__PURE__ */ (0, jsx)(DownloadsScreen, { onBack: pop, onBrowse: () => showLibrary(NO_FILTERS, "newest", "added:all", "discover"), onOpenGame: openGame });
    if (screen2.name === "files") return /* @__PURE__ */ (0, jsx)(FilesScreen, { onBack: pop });
    if (screen2.name === "compress") return /* @__PURE__ */ (0, jsx)(ForgeScreen, { onBack: pop });
    if (screen2.name === "settings") return /* @__PURE__ */ (0, jsx)(SettingsScreen, { onBack: pop });
    return /* @__PURE__ */ (0, jsx)(SearchScreen, { onBack: pop, onOpenGame: openCard });
  }
  function BrowseLayer({ shown }) {
    const { rtl } = useLocale();
    const side = { left: 0, right: 0 };
    // The store front stays mounted under every other screen; while hidden it lets its images go (the
    // decoded cache keeps them until another screen needs the room), so a game page or the Homebrew page
    // is not left fighting a full cache for its own.
    return /* @__PURE__ */ (0, jsx)(View, { style: [{ position: "absolute", top: BAR_H, bottom: 60, ...side }, shown ? null : { display: "none" }], children: /* @__PURE__ */ (0, jsx)(ReleaseImages, { when: !shown, children: /* @__PURE__ */ (0, jsx)(StoreFreeze, { frozen: !shown, children: /* @__PURE__ */ (0, jsx)(FocusScope, { focusKey: "page", autoFocus: true, inert: !shown, children: /* @__PURE__ */ (0, jsx)(BrowsePage, {}) }) }) }) });
  }
  // The loading mark over the store front, in the same box, while the catalog has no game to show.
  function LoadingLayer({ shown }) {
    const { rtl } = useLocale();
    const side = { left: 0, right: 0 };
    if (!shown) return null;
    return /* @__PURE__ */ (0, jsx)(View, { style: { position: "absolute", top: BAR_H, bottom: 60, ...side }, children: /* @__PURE__ */ (0, jsx)(CatalogLoading, {}) });
  }
  var WARM_DELAY_MS = 1e4;
  // The catalog reads javierhelicon.com as soon as the store is up (state/catalog.js runCatalog).
  var CATALOG_DELAY_MS = 500;
  // When its queue is empty it looks again a little later: a genre the player picks adds pages.
  var CATALOG_IDLE_MS = 2e3;
  // A background fetch fired again after a resolution cancelled it (state/net-turn.js).
  var TURN_RETRY_MS = 3e3;
  function App() {
    useInterfaceSounds();
    useInterfaceHaptics();
    const { bumpFeed } = useStoreActions();
    (0, useEffect)(() => {
      // The cover warm starts after the store has settled, so its background connections are not
      // competing with the first screens the player opens (state/catalog.js warmCovers).
      const id = setTimeout(warmCovers, WARM_DELAY_MS);
      // The catalog's steps take their turn (state/net-turn.js): fired late while a link resolution
      // runs, and cancelled to be fired again if one starts mid-request, so a download the player
      // begins never queues behind them.
      const background = (run, delay, repeat = 0) => {
        let timer = 0;
        const arm = (ms) => {
          timer = setTimeout(fire, ms);
        };
        const fire = async () => {
          const { signal, cancel } = cancellation();
          if (!backgroundHold(cancel)) return arm(TURN_RETRY_MS);
          try {
            await run(signal);
          } catch {
            // The fetch logs its own failure; only an abort fires it again.
          } finally {
            backgroundRelease(cancel);
          }
          if (signal.aborted) arm(TURN_RETRY_MS);
          else if (repeat) arm(repeat);
        };
        arm(delay);
        return () => clearTimeout(timer);
      };
      // The catalog steps (state/catalog.js): each one announces what it added, and the store's feed
      // tick redraws every list that reads it.
      const unsubscribe = subscribe(bumpFeed);
      const catalog = background((signal) => runCatalog(signal), CATALOG_DELAY_MS, CATALOG_IDLE_MS);
      return () => {
        clearTimeout(id);
        catalog();
        unsubscribe();
      };
    }, []);
    // The engine's jobs settle whether or not anyone is looking at the compression screen: the
    // poll gives back the original when the engine is done with it, keeps forge.json honest and
    // lets the console sleep again. The screen subscribes for its progress; this subscription is
    // what keeps that one loop running for as long as the store is open.
    (0, useEffect)(() => forgeEngine().subscribe(() => {}), []);
    const { stack, top } = useNavState();
    const onBrowse = top.name === "browse";
    const key = top.name === "game" ? `game:${top.id}` : top.name;
    const immersive = useIsImmersive();
    const { rtl } = useLocale();
    const side = { left: 0, right: 0 };
    return (
      // Arabic and Urdu mirror every row and right-align every paragraph from here.
      /* @__PURE__ */ (0, jsxs)(View, { style: [{ width: 1920, height: 1080, backgroundColor: "#0c0e13" }, { direction: rtl ? "rtl" : "ltr" }], children: [
        /* @__PURE__ */ (0, jsxs)(Sidebar, { children: [
          /* @__PURE__ */ (0, jsx)(BrowseLayer, { shown: onBrowse }),
          /* @__PURE__ */ (0, jsx)(LoadingLayer, { shown: onBrowse }),
          onBrowse ? null : (
            // No background of its own: the root's canvas shows through, so a screen change does not
            // fill the whole screen twice. `screen` lets the sidebar's Into return to where it was left.
            /* @__PURE__ */ (0, jsx)(View, { style: immersive ? { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } : top.name === "downloads" || top.name === "files" || top.name === "compress" || top.name === "settings" ? [{ position: "absolute", top: BAR_H, bottom: 0 }, side] : [{ position: "absolute", top: BAR_H, bottom: 60 }, side], children: /* @__PURE__ */ (0, jsx)(FocusScope, { focusKey: "screen", children: /* @__PURE__ */ (0, jsx)(Screen, { screen: top }) }) }, key)
          ),
          immersive ? null : /* @__PURE__ */ (0, jsx)(Legend, { screen: top.name, style: side }),
          /* @__PURE__ */ (0, jsx)(UpdateDialog, {}),
          /* @__PURE__ */ (0, jsx)(ShutdownDialog, {})
        ] })
      ] })
    );
  }
  // The console shows sce_sys/pic0.png during launch; the store mounts straight after.
  function Boot() {
    return /* @__PURE__ */ (0, jsxs)(View, { style: { width: 1920, height: 1080, backgroundColor: "#0c0e13" }, children: [
      // The music lives above the store and never unmounts (Bgm.jsx: unmounting closes the player).
      /* @__PURE__ */ (0, jsx)(Bgm, {}),
      /* @__PURE__ */ (0, jsx)(LocaleProvider, { children: /* @__PURE__ */ (0, jsx)(StoreProvider, { children: /* @__PURE__ */ (0, jsx)(NavProvider, { children: /* @__PURE__ */ (0, jsx)(App, {}) }) }) })
    ] });
  }
  // Which build wrote this session of app.log: a draft rebuilt with the same version is otherwise
  // indistinguishable from the one before it.
  console.log(`[fdlps] version ${VERSION} build ${BUILD.commit}${BUILD.built ? ` ${BUILD.built}` : ""}`);
  // The same files at another cluster size make an image of another size, so what app.log says about
  // the image is how a console test tells two drafts of one version apart. The free space is the
  // image's own slack, and the app reads its catalog files from this volume.
  try {
    const image = FileSystem.diskUsage(FileSystem.appDir);
    console.log(`[fdlps] image ${FileSystem.appDir}: ${(image.total / 1048576).toFixed(0)} MiB total, ` +
      `${((image.total - image.free) / 1048576).toFixed(0)} MiB in use, ${(image.free / 1048576).toFixed(0)} MiB free`);
  } catch (error) {
    console.log(`[fdlps] image ${FileSystem.appDir}: usage not read: ${error.message}`);
  }
  AppRegistry.registerComponent("overdrive", () => () => /* @__PURE__ */ (0, jsx)(Boot, {}));
