// The loading mark in front of a screen whose content is still being read from javierhelicon.com: the store
// front while the catalog has no game yet, and a game's page while its description, screenshots and
// sources arrive. Without it the screen would be empty and then fill all at once. When the site cannot
// be reached it says so, and the catalog tries again by itself.

import { jsx, jsxs } from 'react/jsx-runtime';
import { useT } from '../i18n/index.js';
import { catalogStatus } from '../state/catalog.js';
import { useStoreState } from '../state/store.jsx';
import { Spinner } from './Spinner.jsx';
import { colors } from './colors.js';
import { Text, View } from '@ps5-react/core';

  // A spinner with a line under it, over the screen it is drawn in; the box takes no focus.
  function LoadingMark({ text }) {
    return /* @__PURE__ */ (0, jsxs)(View, { style: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, alignItems: "center", justifyContent: "center", gap: 30, backgroundColor: "#0c0e13eb" }, children: [
      /* @__PURE__ */ (0, jsx)(Spinner, { size: 84 }),
      /* @__PURE__ */ (0, jsx)(Text, { style: { width: 900, fontFamily: "Inter-Regular", fontSize: 27, fontWeight: 600, color: colors.fg, textAlign: "center", lineHeight: 38 }, children: text })
    ] });
  }
  function CatalogLoading() {
    const t2 = useT();
    // The store's feed tick: the catalog announces every page it adds, and this draws again.
    useStoreState();
    if (catalogStatus() === "ready") return null;
    return /* @__PURE__ */ (0, jsx)(LoadingMark, { text: t2(catalogStatus() === "failed" ? "catalog.failed" : "catalog.loading") });
  }

export { CatalogLoading, LoadingMark };
