import {
  AVAILABLE_CONNECTION_STATE,
  ConnectionTransientError,
  mapRemoteEnvironmentError,
  type SupervisorConnectionState,
} from "@t3tools/client-runtime/connection";
import { EnvironmentAuthInvalidError } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { refusesSignIn } from "./shakoDevbox";

// The supervisor's state after an attempt that failed with this answer of T3 Code on the devbox.
function blockedBy(answer: EnvironmentAuthInvalidError): SupervisorConnectionState {
  return {
    ...AVAILABLE_CONNECTION_STATE,
    phase: "blocked",
    lastFailure: mapRemoteEnvironmentError(answer, "direct"),
  };
}

describe("refusesSignIn", () => {
  it("is true when T3 Code on the devbox refuses the sign-in: expired, revoked or not named", () => {
    const refusals = [
      new EnvironmentAuthInvalidError({
        code: "auth_invalid",
        reason: "invalid_credential",
        credentialFailureReason: "session_expired",
        traceId: "trace-expired",
      }),
      new EnvironmentAuthInvalidError({
        code: "auth_invalid",
        reason: "invalid_credential",
        credentialFailureReason: "session_revoked",
        traceId: "trace-revoked",
      }),
      // T3 Code 0.1.10 names no cause.
      new EnvironmentAuthInvalidError({
        code: "auth_invalid",
        reason: "invalid_credential",
        traceId: "trace-unnamed",
      }),
    ];
    for (const answer of refusals) expect(refusesSignIn(blockedBy(answer))).toBe(true);
  });

  it("is false while connected, while retrying a network failure, and for a wrong clock", () => {
    expect(refusesSignIn({ ...AVAILABLE_CONNECTION_STATE, phase: "connected" })).toBe(false);
    expect(
      refusesSignIn({
        ...AVAILABLE_CONNECTION_STATE,
        phase: "backoff",
        lastFailure: new ConnectionTransientError({ reason: "network", detail: "offline" }),
      }),
    ).toBe(false);
    const clockSkew = new EnvironmentAuthInvalidError({
      code: "auth_invalid",
      reason: "invalid_credential",
      dpopFailureReason: "time_window",
      traceId: "trace-clock",
    });
    expect(refusesSignIn(blockedBy(clockSkew))).toBe(false);
  });
});
