// Shako build: no telemetry identity. Upstream keeps a random install id in the state directory
// and reads the linked T3 Connect account, hashes them, and sends them to ingest.t3.codes to count
// the computers of one person. This file keeps only the types that other files import; nothing
// here reads or writes a file or a secret.
import * as Schema from "effect/Schema";

/**
 * Who an install belongs to, from strongest to weakest. `connect` is the T3
 * Connect account. `device` is a client device that connected.
 */
export const TelemetryOwnerSource = Schema.Literals(["connect", "device"]);
export type TelemetryOwnerSource = typeof TelemetryOwnerSource.Type;

export interface TelemetryOwner {
  readonly source: TelemetryOwnerSource;
  /** `hashTelemetryId` of the source's raw id. */
  readonly ownerId: string;
}
