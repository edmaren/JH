// Repair a game folder: the check (state/game-folder.js) shows what it would change, the player confirms, and
// the repair applies exactly that plan. Nothing is touched before the confirmation.

import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { useEffect } from 'react';
import { useT } from '../i18n/index.js';
import { useNavActions } from '../state/nav.jsx';
import { FocusRing } from '../ui/FocusRing.jsx';
import { colors } from '../ui/colors.js';
import { FocusScope, Text, View } from '@ps5-react/core';

  var TEXT = { fontFamily: "Inter-Regular", color: colors.fg };
  var SHOWN = 6;
  var tail = (path, root) => path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;
  function Line({ children, tint = colors.muted }) {
    return /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 1020, fontSize: 21, color: tint, numberOfLines: 1, ellipsizeMode: "tail", lineHeight: 30 }, children });
  }
  function Button({ focusKey, label, onPress, primary = false }) {
    return /* @__PURE__ */ (0, jsxs)(View, { focusKey, onPress, style: (state) => [{ position: "relative", flex: 1, height: 68, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: primary ? colors.accent : colors.surface2 }, state.focused ? { backgroundColor: primary ? colors.accent : colors.surface3 } : null], children: [
      /* @__PURE__ */ (0, jsx)(FocusRing, {}),
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, fontSize: 23, fontWeight: 600, color: primary ? "#0b0e14" : colors.fg }, children: label })
    ] });
  }
  // state: { phase: "checking" | "ready" | "working" | "done" | "failed", plan?, result?, message? }
  function RepairDialog({ name, state, onRepair, onClose }) {
    const t2 = useT();
    const { focusLater } = useNavActions();
    useEffect(() => {
      focusLater(state.phase === "ready" ? "repair:go" : "repair:close");
    }, [state.phase]);
    const { plan, result } = state;
    const body = [];
    if (state.phase === "checking") body.push(/* @__PURE__ */ (0, jsx)(Line, { children: t2("repair.checking") }, "c"));
    if (state.phase === "failed") body.push(/* @__PURE__ */ (0, jsx)(Line, { tint: colors.warn, children: t2("repair.checkFailed", { message: state.message ?? "" }) }, "f"));
    if (plan && state.phase !== "done") {
      body.push(/* @__PURE__ */ (0, jsx)(Line, { tint: colors.fg, children: t2("repair.permissions", { count: plan.entries }) }, "p"));
      for (const rename of plan.renames.slice(0, SHOWN)) body.push(/* @__PURE__ */ (0, jsx)(Line, { children: t2("repair.rename", { from: tail(rename.from, plan.root), to: rename.to.slice(rename.to.lastIndexOf("/") + 1) }) }, `r${rename.from}`));
      for (const edit of plan.edits.slice(0, SHOWN)) body.push(/* @__PURE__ */ (0, jsx)(Line, { children: t2("repair.edit", { file: tail(edit.path, plan.root), count: edit.changes.length }) }, `e${edit.path}`));
      if (plan.edits.length > SHOWN) body.push(/* @__PURE__ */ (0, jsx)(Line, { children: t2("repair.more", { count: plan.edits.length - SHOWN }) }, "m"));
      if (plan.warnings.length) body.push(/* @__PURE__ */ (0, jsx)(Line, { tint: colors.warn, children: t2("repair.ambiguous", { count: plan.warnings.length }) }, "w"));
      if (plan.incomplete) body.push(/* @__PURE__ */ (0, jsx)(Line, { tint: colors.warn, children: t2("repair.incomplete") }, "i"));
    }
    if (state.phase === "working") body.push(/* @__PURE__ */ (0, jsx)(Line, { tint: colors.fg, children: t2("repair.working") }, "x"));
    if (state.phase === "done") {
      body.push(/* @__PURE__ */ (0, jsx)(Line, { tint: colors.fg, children: t2("repair.done", { opened: result.opened, renamed: result.renamed, edited: result.edited }) }, "d"));
      for (const failure of result.failed.slice(0, SHOWN)) body.push(/* @__PURE__ */ (0, jsx)(Line, { tint: colors.warn, children: t2("repair.failedItem", { path: tail(failure.path, plan?.root ?? ""), message: failure.message }) }, `x${failure.path}`));
    }
    return /* @__PURE__ */ (0, jsx)(FocusScope, { trap: true, autoFocus: true, onBack: () => {
      if (state.phase !== "working") onClose();
      return true;
    }, onAction: () => true, children: /* @__PURE__ */ (0, jsx)(View, { style: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, alignItems: "center", justifyContent: "center", backgroundColor: "#000000b8" }, children: /* @__PURE__ */ (0, jsxs)(View, { style: { width: 1120, gap: 22, borderRadius: 24, padding: 40, backgroundColor: colors.surface }, children: [
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, fontSize: 36, fontWeight: 600, letterSpacing: -1, lineHeight: 44 }, children: t2("repair.title") }),
      /* @__PURE__ */ (0, jsx)(Text, { style: { ...TEXT, width: 1020, fontSize: 21, color: colors.subtle, numberOfLines: 1, ellipsizeMode: "tail" }, children: name }),
      /* @__PURE__ */ (0, jsx)(View, { style: { gap: 8 }, children: body }),
      state.phase === "ready" ? /* @__PURE__ */ (0, jsx)(Line, { children: t2("repair.confirm") }) : null,
      /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", gap: 18 }, children: [
        state.phase === "ready" ? /* @__PURE__ */ (0, jsx)(Button, { focusKey: "repair:go", label: t2("repair.go"), onPress: onRepair, primary: true }) : null,
        /* @__PURE__ */ (0, jsx)(Button, { focusKey: "repair:close", label: t2(state.phase === "done" ? "repair.close" : "repair.cancel"), onPress: state.phase === "working" ? () => {} : onClose })
      ] })
    ] }) }) });
  }

export { RepairDialog };
