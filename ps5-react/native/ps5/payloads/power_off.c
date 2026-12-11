// Copyright (C) 2026 half144 and PS5 React contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional attribution term: see LICENSE-ATTRIBUTION.
//
// Turns the console off. An app has no call for it, so, like relauncher.elf and pkg-installer.elf, the app
// sends this program to the payload loader (127.0.0.1:9021) and it does the one thing: ask the console's
// shell service for a shutdown. The app decides when (a countdown the player can cancel); this only does it.
// The reason code 2 is the one Orbit Store (GPL-3.0-or-later, github.com/saawant12/orbit-store-ps5,
// backend/power.c) passes to the same call; no other value was tried.
int sceShellCoreUtilRequestShutdown(int reason);

int main(void) {
  return sceShellCoreUtilRequestShutdown(2) < 0;
}
