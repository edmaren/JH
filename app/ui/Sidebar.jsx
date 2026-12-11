// javierhelicon Store — icon rail sidebar (88px) with flyout labels, console-native.
// MODIFIED: settings opens as a full screen (SettingsScreen), not a SideSheet.

import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useT } from '../i18n/index.js';
import { getGame } from '../state/catalog.js';
import { useIsImmersive, useNavActions, useNavState } from '../state/nav.jsx';
import { useWishlist } from '../state/store.jsx';
import { DownloadToast } from './DownloadToast.jsx';
import { DownloadsBadge } from './DownloadsBadge.jsx';
import { FocusRing } from './FocusRing.jsx';
import { Logo } from './Logo.jsx';
import { NavItem } from './NavItem.jsx';
import { useSections } from './useSections.js';
import { colors } from './colors.js';
import { BAR_H, HAIRLINE } from './tokens.js';
import { FocusScope, Text, View } from '@ps5-react/core';

  var BADGE = /* @__PURE__ */ (0, jsx)(DownloadsBadge, {});
  function Sidebar({ children }) {
    const t2 = useT();
    const { rtl } = useLocale();
    const { section, on, preview, nextTab, go, keyOf, shown, leaveBrowse } = useSections();
    const wishlist = useWishlist();
    const favorites = wishlist.filter((id) => getGame(id)).length;
    const nav = useNavActions();
    const { top } = useNavState();
    const immersive = useIsImmersive();
    const down = top.name === "browse" ? "page" : "screen";
    const toastAction = (0, useRef)(null);
    // L1/R1 mark the tab the moment they are pressed and the screen follows once the presses stop, so
    // going across three tabs builds one screen, not three. Each press goes on from the last one.
    const [pending, setPending] = (0, useState)(null);
    const target = (0, useRef)(null);
    const timer = (0, useRef)(null);
    const latest = (0, useRef)(null);
    latest.current = go;
    (0, useEffect)(() => {
      if (timer.current) return;
      target.current = null;
      setPending(null);
    }, [shown, top.name]);
    (0, useEffect)(() => {
      if (!pending) return void 0;
      const id = setTimeout(() => {
        if (!timer.current) {
          target.current = null;
          setPending(null);
        }
      }, 900);
      return () => clearTimeout(id);
    }, [pending]);
    (0, useEffect)(() => () => clearTimeout(timer.current), []);
    const into = { nextFocusDown: down };
    const onAction = (action) => {
      if (action === "r2" && toastAction.current) {
        toastAction.current();
        return true;
      }
      if (action !== "l1" && action !== "r1") return false;
      const next = nextTab(action === "r1", target.current);
      target.current = next;
      setPending(next);
      // The focus goes there at once: its ring is the same box the arrows give a tab.
      nav.focusLater(keyOf(next));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        latest.current(next);
      }, 120);
      return true;
    };
    const onBack = () => {
      if (!nav.pop()) nav.focusLater("added:all");
      return true;
    };
    const hover = (name) => ({ onFocus: () => {
      leaveBrowse();
      preview(name);
    } });
    const leave = { onFocus: leaveBrowse };
    const inSettings = top.name === "settings";
    const active = pending ?? shown;
    const is = (name) => active === name;
    return /* @__PURE__ */ (0, jsxs)(FocusScope, { onAction, onBack, children: [
      children,
      /* @__PURE__ */ (0, jsx)(DownloadToast, { actionRef: toastAction }),
      /* @__PURE__ */ (0, jsx)(View, { style: [immersive ? { display: "none" } : null, { position: "absolute", top: 0, left: 0, right: 0, height: BAR_H, zIndex: 40, backgroundColor: "#0c0e13", borderBottomWidth: 1, borderColor: HAIRLINE }], children: /* @__PURE__ */ (0, jsx)(FocusScope, { focusKey: "sidebar", inert: immersive, children: /* @__PURE__ */ (0, jsxs)(View, { style: { width: 1920, height: BAR_H, flexDirection: "row", alignItems: "center", paddingHorizontal: 40, gap: 24 }, children: [
        /* @__PURE__ */ (0, jsx)(View, { focusKey: "nav:home", onPress: on.discover, ...into, onFocus: () => preview("discover"), style: { position: "relative" }, children: /* @__PURE__ */ (0, jsxs)(View, { style: { alignItems: "center", justifyContent: "center", width: 52, height: 52, borderRadius: 14, backgroundColor: colors.surface }, children: [
          /* @__PURE__ */ (0, jsx)(FocusRing, { round: "md" }),
          /* @__PURE__ */ (0, jsx)(Logo, { compact: true })
        ] }) }),
        /* @__PURE__ */ (0, jsxs)(View, { style: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 }, children: [
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: keyOf("search"), icon: "search", label: t2("nav.search"), current: is("search"), onPress: on.search, ...into, ...leave }),
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: keyOf("discover"), icon: "globe", label: t2("nav.discover"), current: is("discover"), onPress: on.discover, ...into, ...hover("discover") }),
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: keyOf("catalog"), icon: "list", label: t2("nav.browse"), current: is("catalog"), onPress: () => nav.home("catalog:sort"), ...into, ...hover("catalog") }),
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: keyOf("favorites"), icon: "heart", label: t2("nav.favorites"), current: is("favorites"), onPress: on.favorites, ...into, ...hover("favorites"), children: favorites ? /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 19, fontWeight: 600, color: colors.accent }, children: String(favorites) }) : null }),
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: keyOf("downloads"), icon: "download", label: t2("downloads.title"), current: is("downloads"), onPress: on.downloads, ...into, ...leave, children: BADGE }),
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: keyOf("files"), icon: "folder", label: t2("nav.files"), current: is("files"), onPress: on.files, ...into, ...leave }),
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: keyOf("compress"), icon: "layers", label: t2("nav.compress"), current: is("compress"), onPress: on.compress, ...into, ...leave }),
          /* @__PURE__ */ (0, jsx)(NavItem, { focusKey: "nav:settings", icon: "settings", label: t2("settings.title"), current: is("settings"), onPress: on.settings, ...into, ...leave })
        ] }),
      ] }) }) })
    ] });
  }

export { Sidebar };
