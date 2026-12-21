// Shako build: product analytics are off. Upstream sends each event, with a hashed install id, to
// ingest.t3.codes, which keeps a copy and forwards it to PostHog. Here every method does nothing:
// the service makes no HTTP request, reads no file, and keeps no event. `record` answers false, the
// same answer upstream gives when telemetry is off, so callers (such as agent feedback) keep their
// local copy and mark it as not sent. Callers stay as upstream wrote them, so a merge of a new
// T3 Code release changes only this file.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import type { TelemetryOwner } from "./Identify.ts";

export class AnalyticsService extends Context.Service<
  AnalyticsService,
  {
    /** Whether the event was queued to send; always false in the Shako build. */
    readonly record: (
      event: string,
      properties?: Readonly<Record<string, unknown>>,
      options?: { readonly anonymous?: boolean },
    ) => Effect.Effect<boolean>;

    readonly flush: Effect.Effect<void>;

    /** Upstream records the owners of the install. The Shako build records nothing. */
    readonly recordOwners: (
      owners: ReadonlyArray<TelemetryOwner>,
      observedBy: "server" | "client",
    ) => Effect.Effect<void>;
  }
>()("t3/telemetry/AnalyticsService") {}

/** @public */
export const make = Effect.succeed(
  AnalyticsService.of({
    record: Effect.fn("AnalyticsService.record")(function* () {
      return false;
    }),
    flush: Effect.void,
    recordOwners: Effect.fn("AnalyticsService.recordOwners")(function* () {}),
  }),
);

export const layer = Layer.effect(AnalyticsService, make);
