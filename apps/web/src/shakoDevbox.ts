import {
  isHostCredentialRefusal,
  type SupervisorConnectionState,
} from "@t3tools/client-runtime/connection";
import { useSyncExternalStore } from "react";

// The devbox that the Shako workspace's Build view connected (github.com/fwanggg/shako, shako/docs/build.md). The
// workspace shows this app in a frame and sends the devbox's facts (shakoBridge.tsx). One devbox at a time.

export const inShakoFrame = typeof window !== "undefined" && window.parent !== window;

export interface ShakoUse {
  readonly pct: number;
  readonly used: number;
  readonly total: number;
}

export interface ShakoDevbox {
  readonly name: string;
  readonly tenant: string;
  readonly state: string;
  readonly ram: ShakoUse | null;
  readonly disk: ShakoUse | null;
}

let devbox: ShakoDevbox | null = null;
const listeners = new Set<() => void>();

export function setShakoDevbox(next: ShakoDevbox | null) {
  devbox = next;
  for (const listener of listeners) listener();
}

export function useShakoDevbox() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => devbox,
  );
}

/**
 * T3 Code on the devbox answered and refused this browser's sign-in: for example it expired (a paired sign-in lasts 30
 * days and does not renew) or someone revoked it. The bridge tells the workspace (shako:refused), which pairs the
 * devbox again as its Connect does.
 */
export function refusesSignIn(state: SupervisorConnectionState): boolean {
  return (
    state.phase === "blocked" &&
    state.lastFailure !== null &&
    isHostCredentialRefusal(state.lastFailure)
  );
}

export function askShakoToDisconnect() {
  window.parent.postMessage({ type: "shako:disconnect" }, window.location.origin);
}
