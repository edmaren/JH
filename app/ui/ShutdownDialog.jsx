// The countdown before the console turns itself off once the downloads are done (state/auto-shutdown.js). It
// is up for the last minute, nothing is turned off while it is, and Circle or Cancel stops it. The console is
// turned off by power-off.elf, a program the loader runs: an app has no call for it.

import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.js';
import { t } from '../i18n/core.js';
import { createAutoShutdown } from '../state/auto-shutdown.js';
import { useAutoShutdown } from '../state/auto-shutdown-setting.js';
import { downloadQueue } from '../state/downloads.js';
import { useNavActions } from '../state/nav.jsx';
import { FocusRing } from './FocusRing.jsx';
import { colors } from './colors.js';
import { FocusScope, Notifications, Payloads, Platform, Text, View } from '@ps5-react/core';

  var TEXT = { fontFamily: "Inter-Regular", color: colors.fg };
  function snapshot() {
    try {
      return downloadQueue().snapshot();
    } catch {
      return [];
    }
  }
  function powerOff() {
    if (Platform.OS !== "ps5") {
      console.log("[shutdown] the preview does not turn anything off");
      return;
    }
    try {
      Payloads.send({ program: "power-off.elf" });
      console.log("[shutdown] power-off.elf sent");
    } catch (error) {
      console.log(`[shutdown] could not turn the console off: ${error.message}`);
      Notifications.show(t("shutdown.failed"), error.message);
    }
  }
  function Button({ focusKey, label, onPress, primary = false }) {
    return /* @__PURE__ */ (0, jsxs)(View, { focusKey, onPress, style: (state) => [{ position: "relative", flex: 1, height: 68, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: primary ? colors.accent : colors.surface2 }, state.focused ? { backgroundColor: primary ? colors.accent : colors.surface3 } : null], children: [
      /* @__PURE__ */ (0, jsx)(FocusRing, {}),
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, fontSize: 23, fontWeight: 600, color: primary ? "#0b0e14" : colors.fg }, children: label })
    ] });
  }
  function ShutdownDialog() {
    const t2 = useT();
    const enabled = useAutoShutdown();
    const schedule = (0, useRef)(null);
    schedule.current ??= createAutoShutdown();
    const [state, setState] = (0, useState)({ phase: "off", secondsLeft: 0 });
    const { focusLater } = useNavActions();
    (0, useEffect)(() => {
      const look = () => {
        const next = schedule.current.update({ enabled, jobs: snapshot(), seconds: Date.now() / 1e3 });
        if (next.phase === "fire") powerOff();
        setState((previous) => previous.phase === next.phase && previous.secondsLeft === next.secondsLeft ? previous : next);
      };
      look();
      const timer = setInterval(look, 1e3);
      return () => clearInterval(timer);
    }, [enabled]);
    const counting = state.phase === "countdown";
    (0, useEffect)(() => {
      if (!counting) return;
      Notifications.show(t("shutdown.notice", { seconds: state.secondsLeft }), "");
      focusLater("shutdown:cancel");
    }, [counting]);
    if (!counting) return null;
    const cancel = () => {
      schedule.current.cancel(snapshot());
      setState({ phase: "waiting", secondsLeft: 0 });
      return true;
    };
    return /* @__PURE__ */ (0, jsx)(FocusScope, { trap: true, autoFocus: true, onBack: cancel, onAction: () => true, children: /* @__PURE__ */ (0, jsx)(View, { style: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 60, alignItems: "center", justifyContent: "center", backgroundColor: "#000000b8" }, children: /* @__PURE__ */ (0, jsxs)(View, { style: { width: 920, gap: 24, borderRadius: 24, padding: 40, backgroundColor: colors.surface }, children: [
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, fontSize: 36, fontWeight: 600, letterSpacing: -1, lineHeight: 44 }, children: t2("shutdown.title") }),
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 840, fontSize: 24, color: colors.muted, lineHeight: 34 }, children: t2("shutdown.body", { seconds: state.secondsLeft }) }),
      /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", gap: 18 }, children: [
        /* @__PURE__ */ (0, jsx)(Button, { focusKey: "shutdown:cancel", label: t2("shutdown.cancel"), onPress: cancel, primary: true }),
        /* @__PURE__ */ (0, jsx)(Button, { focusKey: "shutdown:now", label: t2("shutdown.now"), onPress: () => {
          schedule.current.cancel(snapshot());
          setState({ phase: "waiting", secondsLeft: 0 });
          powerOff();
        } })
      ] })
    ] }) }) });
  }

export { ShutdownDialog };
