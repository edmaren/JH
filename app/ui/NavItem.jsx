// FuckDLPSTeam — a tab of the section bar across the top: icon and label, a ring on focus. The current
// section has a lit background and a line under it. The tabs share the bar's width equally (flex: 1).

import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { memo } from 'react';
import { FocusRing } from './FocusRing.jsx';
import { Icon } from './Icon.jsx';
import { colors } from './colors.js';
import { RADIUS_CARD } from './tokens.js';
import { Text, View, useIsFocused } from '@ps5-react/core';

  function NavItem2({ label, icon, current = false, children, ...rest2 }) {
    const focused = useIsFocused();
    const tint = current ? colors.accent : focused ? colors.fg : "#eeeeeea6";
    return /* @__PURE__ */ (0, jsxs)(View, { ...rest2, style: [{ position: "relative", flex: 1, height: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: RADIUS_CARD }, current ? { backgroundColor: colors.surface2 } : null], children: [
      /* @__PURE__ */ (0, jsx)(FocusRing, { round: "md" }),
      icon ? /* @__PURE__ */ (0, jsx)(Icon, { name: icon, size: 22, color: tint, fill: "none" }) : null,
      label ? /* @__PURE__ */ (0, jsx)(Text, { numberOfLines: 1, style: { fontFamily: "Inter-Regular", fontSize: 20, fontWeight: 600, color: tint }, children: label }) : null,
      children,
      current ? /* @__PURE__ */ (0, jsx)(View, { style: { position: "absolute", left: 24, right: 24, bottom: 0, height: 3, borderRadius: 2, backgroundColor: colors.accent } }) : null
    ] });
  }
  var NavItem = (0, memo)(NavItem2);

export { NavItem };
